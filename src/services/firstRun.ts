/** 第一次用：先在範例行程上試，排好自己的行程之後才問加到主畫面和登入。舊用戶沒有這個記號，什麼都不會出現 */
import { computed, nextTick, reactive } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { playDemo, secret, secretPeople, secretToday, setSecretOn, startSecretDay } from './secret'

/** 第一個畫面選了什麼 */
export type FirstChoice = 'today' | 'expense' | 'play' | 'look' | 'plan'
export const FIRST_PATH: Record<FirstChoice, string> = { today: '/today', expense: '/accounting?add=1', play: '/secret', look: '/?day=0', plan: '/plan' }

const KEY = 'easy_trip_first_v1'
export const firstRun = reactive({
  /** 範例行程是哪一趟；空的就是不在第一次的流程裡 */
  trip: '',
  /** 已經有自己的行程，又從範例回到第一個畫面試：這次在哪一趟範例上試（不存） */
  again: '',
  /** 什麼時候開始的：之後才建的行程才算自己新排的 */
  at: '',
  /** 今天頁假裝在旅途中（只在這次打開） */
  today: false,
  /** 試過哪幾個，第一個畫面打勾 */
  tried: [] as FirstChoice[],
  /** 從瀏覽紀錄的第幾頁進來的：按手機的返回鍵退到這裡，就回第一個畫面 */
  from: -1,
  /** 「行程排好了」開著 */
  ready: false,
})

/** 瀏覽紀錄的第幾頁（vue-router 記的） */
export const position = (): number => (window.history.state as { position?: number } | null)?.position ?? -1

export function loadFirstRun() {
  try { Object.assign(firstRun, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* 壞了就當沒有 */ }
}
export async function startFirstRun(go?: FirstChoice) {
  const list = useTripListStore()
  if (!onTrial.value) {
    if (list.trips.length === 1 && list.isPristineExample(list.activeTripId)) Object.assign(firstRun, { trip: list.activeTripId, at: new Date().toISOString(), tried: [] })
    else if (list.activeTrip?.example) firstRun.again = list.activeTripId
    else return
  }
  firstRun.today = go === 'today'
  firstRun.from = position()
  if (go && go !== 'plan' && !firstRun.tried.includes(go)) firstRun.tried.push(go)
  if (onTrial.value) localStorage.setItem(KEY, JSON.stringify({ trip: firstRun.trip, at: firstRun.at, tried: firstRun.tried }))
  if (go === 'play') await playExample()
}
export function endFirstRun() {
  Object.assign(firstRun, { trip: '', again: '', at: '', today: false, tried: [], from: -1, ready: false })
  playDemo.value = ''
  localStorage.removeItem(KEY)
}

/** 範例行程直接開一局「一個臥底」，不存 */
async function playExample() {
  if (secret.kind !== 'demo') {
    playDemo.value = useTripListStore().activeTripId
    await nextTick()
  }
  await setSecretOn(true)
  const day = secretToday(new Date())
  // 回來再按一次：接著玩剛剛那局
  if (day && !secret.days[day.date]) await startSecretDay(day.date, 'spy', secretPeople.value.map(p => p.uid))
}

/** 第一次用，還在看範例、還沒有自己的行程 */
export const onTrial = computed(() => {
  const list = useTripListStore()
  return !!firstRun.trip && list.activeTripId === firstRun.trip && list.trips.length === 1
})
/** 正在範例上試（第一次用，或之後從範例回第一個畫面再試） */
export const trying = computed(() => onTrial.value || (!!firstRun.again && useTripListStore().activeTripId === firstRun.again))
/** 瀏覽器自己的安裝提示先等一等，排好行程那一頁會問 */
export const holdInstall = computed(() => !!firstRun.trip && (onTrial.value || useTripListStore().trips.length > 1))

/** 排好第一趟自己的，回到行程就問一次。別人的不問 */
export function checkReady(path: string) {
  const list = useTripListStore(), store = useTripStore(), t = list.activeTrip
  if (!firstRun.trip || firstRun.ready || !t || t.id === firstRun.trip || t.id !== store.id || !['/', '/today'].includes(path)) return
  // 加入朋友的、拿離線版、從別台裝置拿回來的：已經有行程了，第一次的流程到這裡結束
  if (t.offline || t.createdAt < firstRun.at || (t.cloud && t.ownerId !== useAuthStore().user?.uid)) return endFirstRun()
  if (store.days.some(d => d.events.length)) firstRun.ready = true
}

/** 從貼上的文字找出邀請、朋友給的行程或頁面的連結；只拿代碼，一律在自己的 App 打開 */
export function friendLink(text: string): string {
  const m = text.match(/[?&](invite|copy|page)=([A-Za-z0-9_-]{6,64})(?![A-Za-z0-9_-])/)
  return m ? `/?${m[1]}=${m[2]}` : ''
}
