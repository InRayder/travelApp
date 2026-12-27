/**
 * 集合：分頭逛街時約地點和時間。一趟同時只有一個，誰都能約、改、取消。
 *   trips/{tripId}/meet/_main   { v, id, place, at, tz, by, off, lat?, lng? }
 *   trips/{tripId}/meet/{uid}   { v, meet, s: 'here' | 'late', min }  只有本人能寫；meet 對不上現在這次的就不算
 * 不追蹤位置，到了要自己按。範例行程只在畫面上試，不會存也不會通知。
 */
import { computed, reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { EXAMPLE_POOL_NAMES } from '../data/examplePool'
import { isActive, readMeet, readReply, type Meet, type MeetReply } from '../utils/meet'
import { syncState } from './cloudSync'
import { getFirebase } from './firebase'
import { voterName } from './ideaPool'
import { notifyMeet } from './pushReminders'

const ME = 'me'
export const meet = reactive({
  tripId: '',
  uid: '',
  /** 範例行程 */
  demo: false,
  /** 雲端讀得到；規則還沒更新時是 false */
  ready: false,
  main: null as Meet | null,
  replies: {} as Record<string, MeetReply>,
  /** 我剛約的這次，誰沒收到通知（空的是都收到了） */
  missed: null as string[] | null,
})
/** 約集合的視窗（掛在 App.vue）；day 是今天第幾天，拿來列附近的站 */
export const meetSheet = reactive({ open: false, day: -1 })
export function openMeet(day: number) { Object.assign(meetSheet, { open: true, day }) }

export const canMeet = computed(() => !useTripStore().isArchived
  && (meet.demo || (meet.ready && syncState.tripId === meet.tripId && syncState.members.length > 1)))
export const activeMeet = (now: Date) => isActive(meet.main, +now) ? meet.main : null

export const meetName = (uid: string) => uid === meet.uid ? '你' : EXAMPLE_POOL_NAMES[uid] || voterName(uid)
/** 大家的狀況，自己排第一 */
export const meetPeople = computed(() => {
  const ids = meet.demo ? [ME, ...Object.keys(EXAMPLE_POOL_NAMES)] : syncState.members.map(m => m.uid)
  return ids.sort((a, b) => Number(b === meet.uid) - Number(a === meet.uid)).map(uid => {
    const r = meet.replies[uid]
    return { uid, name: meetName(uid), reply: r && r.meet === meet.main?.id ? r : null }
  })
})
export const allHere = computed(() => meetPeople.value.length > 0 && meetPeople.value.every(p => p.reply?.s === 'here'))

let stop: (() => void) | undefined
let demoTimer: ReturnType<typeof setTimeout> | undefined

/** App.vue 呼叫一次。onNew：開著 App 時旅伴約了、改了 */
export function startMeet(onNew: (m: Meet) => void) {
  const list = useTripListStore(), auth = useAuthStore()
  watch(() => [list.activeTripId, !!list.activeTrip?.cloud, auth.user?.uid || ''] as const, async ([tripId, cloud, uid]) => {
    stop?.()
    stop = undefined
    clearTimeout(demoTimer)
    const demo = !!tripId && !cloud && list.isPristineExample(tripId)
    Object.assign(meet, { tripId, uid: demo ? ME : uid, demo, ready: false, main: null, replies: {}, missed: null })
    meetSheet.open = false
    if (!tripId || !cloud || !uid) return
    let on = true, off = () => {}, first = true
    stop = () => { on = false; off() }
    try {
      const { db } = await getFirebase()
      const { collection, onSnapshot } = await import('firebase/firestore')
      if (!on) return
      off = onSnapshot(collection(db, 'trips', tripId, 'meet'), snap => {
        const was = meet.main?.id, replies: Record<string, MeetReply> = {}
        let main: Meet | null = null
        snap.docs.forEach(d => {
          if (d.id === '_main') main = readMeet(d.data())
          else { const r = readReply(d.data()); if (r) replies[d.id] = r }
        })
        Object.assign(meet, { main, replies, ready: true })
        const now = main as Meet | null
        if (!first && now && now.id !== was && now.by !== uid && isActive(now, Date.now())) onNew(now)
        first = false
      }, e => {
        // 規則還沒更新時讀不到，就當沒有這個功能
        console.warn('[meet] 讀取失敗', e)
        Object.assign(meet, { main: null, replies: {}, ready: false })
      })
    } catch (e) { console.warn('[meet]', e) }
  }, { immediate: true })
}

const why = (e: unknown) => new Error(String((e as { code?: string })?.code || '').includes('permission-denied')
  ? '存不進去，你可能已經不在這趟行程，或管理者還沒更新資料庫規則' : '沒有送出去，看一下網路再試一次')

async function write(id: string, data: Record<string, unknown>) {
  // 沒有網路時 Firestore 會一直等，不會說失敗
  if (navigator.onLine === false) throw new Error('沒有網路，連上後再試一次')
  try {
    const { db } = await getFirebase()
    const { doc, setDoc } = await import('firebase/firestore')
    await setDoc(doc(db, 'trips', meet.tripId, 'meet', id), data)
  } catch (e) {
    console.warn('[meet] 寫入失敗', e)
    throw why(e)
  }
}

/** 約好或改時間地點。每次都換一個 id，之前的「到了」「會晚到」就不算 */
export async function setMeet(p: { place: string; at: number; lat?: number; lng?: number }): Promise<void> {
  if (!useTripStore().guardArchived()) return
  const next: Meet = {
    id: crypto.randomUUID(), place: p.place.trim().slice(0, 60), at: p.at, by: meet.uid, off: false,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei',
    ...(p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : {}),
  }
  meet.missed = null
  if (meet.demo) {
    Object.assign(meet, { main: next, replies: {} })
    clearTimeout(demoTimer)
    demoTimer = setTimeout(() => {
      const [a, b] = Object.keys(EXAMPLE_POOL_NAMES)
      if (meet.main?.id === next.id) meet.replies = { ...meet.replies, [a]: { meet: next.id, s: 'here', min: 0 }, [b]: { meet: next.id, s: 'late', min: 10 } }
    }, 3000)
    return
  }
  const trip = meet.tripId
  await write('_main', { v: 1, ...next })
  // 通知慢慢送，不擋畫面
  void notifyMeet(trip, 'meet').then(missed => { if (meet.tripId === trip && meet.main?.id === next.id) meet.missed = missed ?? syncState.members.filter(m => m.uid !== meet.uid).map(m => m.uid) })
}

export async function replyMeet(s: MeetReply['s'], min = 0): Promise<void> {
  const m = meet.main
  if (!m || !useTripStore().guardArchived()) return
  const r: MeetReply = { meet: m.id, s, min }
  if (meet.demo) { meet.replies = { ...meet.replies, [ME]: r }; return }
  const trip = meet.tripId
  await write(meet.uid, { v: 1, ...r })
  if (s === 'late') void notifyMeet(trip, 'meetlate')
}

/** 取消，或都到了收起來。只有大家還在路上時才通知 */
export async function endMeet(): Promise<void> {
  const m = meet.main
  if (!m || !useTripStore().guardArchived()) return
  if (meet.demo) { meet.main = null; return }
  const tell = m.at > Date.now() && !allHere.value, trip = meet.tripId
  await write('_main', { v: 1, ...m, by: meet.uid, off: true })
  if (tell) void notifyMeet(trip, 'meet')
}
