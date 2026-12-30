/** 第一次用：先在範例行程上試，排好自己的行程之後才問加到主畫面和登入。舊用戶沒有這個記號，什麼都不會出現 */
import { computed, reactive } from 'vue'
import { EXAMPLE_TRIP } from '../data/exampleTrip'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { secretPeople, secretToday, setSecretOn, startSecretDay } from './secret'

/** 第一個畫面選了什麼 */
export type FirstChoice = 'today' | 'expense' | 'play' | 'plan'
export const FIRST_PATH: Record<FirstChoice, string> = { today: '/today', expense: '/accounting?add=1', play: '/secret', plan: '/plan' }

const KEY = 'easy_trip_first_v1'
export const firstRun = reactive({
  /** 範例行程是哪一趟；空的就是不在第一次的流程裡 */
  trip: '',
  /** 什麼時候開始的：之後才建的行程才算自己新排的 */
  at: '',
  /** 今天頁假裝在旅途中（只在這次打開） */
  today: false,
  /** 「行程排好了」開著 */
  ready: false,
})

export function loadFirstRun() {
  try { Object.assign(firstRun, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* 壞了就當沒有 */ }
}
export async function startFirstRun(go?: FirstChoice) {
  const list = useTripListStore()
  if (!list.isPristineExample(list.activeTripId)) return
  Object.assign(firstRun, { trip: list.activeTripId, at: new Date().toISOString(), today: go === 'today' })
  localStorage.setItem(KEY, JSON.stringify({ trip: firstRun.trip, at: firstRun.at }))
  if (go === 'play') await playExample()
}
export function endFirstRun() {
  Object.assign(firstRun, { trip: '', at: '', today: false, ready: false })
  localStorage.removeItem(KEY)
}

/** 範例行程直接開一局「一個臥底」，不存 */
async function playExample() {
  await setSecretOn(true)
  const day = secretToday(new Date())
  if (day) await startSecretDay(day.date, 'spy', secretPeople.value.map(p => p.uid))
}

/** 還在看範例：上面放「這是範例行程，換成我的」。改了名稱或日期，就是要拿來當自己的，不再提 */
export const onTrial = computed(() => {
  const list = useTripListStore(), store = useTripStore()
  return !!firstRun.trip && list.activeTripId === firstRun.trip && list.trips.length === 1
    && store.title === EXAMPLE_TRIP.title && store.startDate === EXAMPLE_TRIP.startDate
})
/** 瀏覽器自己的安裝提示先等一等，排好行程那一頁會問 */
export const holdInstall = computed(() => !!firstRun.trip && (onTrial.value || useTripListStore().trips.length > 1))

/** 排好第一趟自己的，回到行程就問一次。旅伴的、離線版、別台裝置排的都不算 */
export function checkReady(path: string) {
  const list = useTripListStore(), store = useTripStore(), t = list.activeTrip
  if (!firstRun.trip || firstRun.ready || !t || t.id === firstRun.trip || t.id !== store.id || !['/', '/today'].includes(path)) return
  if (t.offline || t.createdAt < firstRun.at || (t.cloud && t.ownerId !== useAuthStore().user?.uid)) return
  if (store.days.some(d => d.events.length)) firstRun.ready = true
}
