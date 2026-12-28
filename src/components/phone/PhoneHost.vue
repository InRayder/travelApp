<template>
  <!-- 手機的全域面板：阿琵的快速動作、找東西、怎麼去、下面的提示 -->
  <!-- 設定裡用不到快速動作，留著會蓋住設定的內容、「更多」和跳出來的視窗 -->
  <QuickActions v-if="bar && !settingsLayer" :actions="actions" @run="run" />

  <CustomSheet :isOpen="phone.sheet === 'custom'" @close="customDone" @more="() => { close(); store.setSettingsOpen(true, 'menu') }" />
  <FindSheet :isOpen="phone.sheet === 'find'" :purpose="phone.findFor" @close="close" @stop="found" @pick="t => { close(); openFound(t) }" />
  <HowSheet :isOpen="phone.sheet === 'how'" :event="stop?.event || null" :day="stop?.day ?? -1" @close="close" @edit="editTransport" />
  <WeatherSheet :isOpen="phone.sheet === 'weather'" :weather="weather" :now="trip.now.value" @close="close" />
  <StaySheet :isOpen="phone.sheet === 'stay'" :stay="stop?.event || trip.stay.value" @close="close" />
  <TodaySheet :isOpen="phone.sheet === 'train'" title="回住宿的末班車" @close="close">
    <LastTrainCard v-if="day >= 0" :dayIndex="day" :stay="trip.stay.value" :isoDate="iso" :place="store.destination.placeZh || store.destination.city || store.destination.country" :canEdit="store.canEditTrip" :aiAvailable="ai" />
  </TodaySheet>
  <DiaryModal v-if="day >= 0" :isOpen="phone.sheet === 'diary'" :dayIndex="day" :date="iso" @close="close" />
  <ReplanModal v-if="day >= 0" :isOpen="phone.sheet === 'replan'" :dayIndex="day" :nowMin="nowMinutes(trip.now.value)" :weather="weatherLine(weather)" :stay="trip.stay.value" @close="close" @applied="replanned" />
  <ExpenseModal :isOpen="phone.sheet === 'expense'" :initialData="draft" @close="close" @save="saveExpense" />
  <TripSwitcherModal :isOpen="tripsOpen" @close="tripsOpen = false" />

  <Transition name="toast">
    <div v-if="phone.toast" :key="phone.toast.id" class="toast" role="status" data-test="phone-toast">
      <span class="flex-1 min-w-0 py-2">{{ phone.toast.text }}</span>
      <button v-if="phone.toast.undo" type="button" class="shrink-0 h-11 px-3.5 text-[#F6D36A] font-black" data-test="phone-undo" @click="undo">復原</button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useDayWeather, weatherLine } from '../../composables/useDayWeather'
import { settingsLayer } from '../../composables/useZIndex'
import { openSheet, phone, phoneToast } from '../../composables/usePhone'
import { usePhoneActions } from '../../composables/usePhoneActions'
import { useFindOpen } from '../../composables/useFindOpen'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { menuPrefs } from '../../services/menu'
import { slotsNow } from '../../services/quick'
import { ticketsOf } from '../../services/tickets'
import { useTripStore } from '../../stores/trip'
import type { Event, Expense } from '../../stores/types'
import { QUICK_ACTIONS, quickChoices } from '../../utils/quickPrefs'
import { dayIsoDate, nowMinutes } from '../../utils/today'
import DiaryModal from '../DiaryModal.vue'
import ExpenseModal from '../ExpenseModal.vue'
import ReplanModal from '../ReplanModal.vue'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import LastTrainCard from '../today/LastTrainCard.vue'
import StaySheet from '../today/StaySheet.vue'
import TodaySheet from '../today/TodaySheet.vue'
import WeatherSheet from '../today/WeatherSheet.vue'
import CustomSheet from './CustomSheet.vue'
import FindSheet from './FindSheet.vue'
import HowSheet from './HowSheet.vue'
import QuickActions from './QuickActions.vue'

/** bar：這一頁有底部選單（手札、五步規劃沒有） */
defineProps<{ bar: boolean }>()
const store = useTripStore()
const router = useRouter()
const ai = useAiAvailable()
const { myTraveler } = useTravelerLinks()
const tripsOpen = ref(false)
const { trip, run, go, pickFor } = usePhoneActions(() => { tripsOpen.value = true })

const openFound = useFindOpen({ page: go, trips: () => { tripsOpen.value = true }, quick: id => run(QUICK_ACTIONS.find(a => a.id === id)!) })

const day = trip.today
const iso = computed(() => day.value >= 0 ? dayIsoDate(store.startDate, day.value) : '')
// 沒打開過就不用查；打開過的留著，再打開不用等
const wantWeather = computed(() => phone.sheet === 'weather' || phone.sheet === 'replan')
const weather = useDayWeather(computed(() => wantWeather.value ? trip.todayEvents.value : []), computed(() => wantWeather.value ? trip.stay.value : null), iso)

const actions = computed(() => {
  const all = quickChoices(menuPrefs.value, { ai: ai.value, tripId: store.id }).flatMap(g => g.list)
  return slotsNow(ai.value).map(id => all.find(a => a.id === id) || null)
})

const stop = computed(() => phone.stop)
const close = () => { phone.sheet = '' }
/** 改完馬上看得到新的樣子 */
const customDone = () => { close(); phone.fan = true }

const toStop = (d: number, e: Event, edit = '') => router.push({ path: '/', query: { day: String(d), ...(e.id ? { stop: e.id } : {}), ...(edit ? { edit } : {}) } })
function found(d: number, e: Event) {
  const purpose = phone.findFor
  close()
  // 只有交通票券的站，票在每一段交通旁邊
  if (purpose === 'ticket' && !ticketsOf(e.id).length) openSheet('how', { day: d, event: e })
  else if (purpose) pickFor(purpose, e)
  else void toStop(d, e)
}
function editTransport() {
  const s = stop.value
  close()
  if (s && store.guardEdit()) void toStop(s.day, s.event, 'transport')
}

// ---- 記一筆：先帶好站名、分類和預估的金額 ----
const draft = computed(() => {
  const s = stop.value
  if (phone.sheet !== 'expense' || !s) return null
  return {
    title: s.event.title, amount: s.event.cost || 0, category: s.event.category, currency: s.event.currency || store.settings.currency,
    payer: myTraveler.value || store.travelers[0], splitMethod: 'average', involved: [...store.travelers], customShares: {},
    date: store.days[s.day]?.dateStr.split(' ')[0] || '',
  } as unknown as Expense
})
function saveExpense(data: Expense) {
  const e = { ...data, id: data.id || crypto.randomUUID() }
  const ok = store.addExpenseRecord(e)
  close()
  if (!ok) return
  phoneToast(`記好了：${e.title || '一筆'} ${store.currencies[e.currency]?.symbol || ''}${Number(e.amount).toLocaleString()}`, () => store.removeExpenseById(e.id, -1))
}

function replanned(v: { dayIndex: number; snapshot: { events: Event[]; backups: Event[] } }) {
  phoneToast('今天剩下的重排好了', () => store.undoReplan(v.dayIndex, v.snapshot))
}
const undo = () => { phone.toast?.undo?.(); phone.toast = null }
</script>

<style scoped>
.toast {
  position: fixed; left: 14px; right: 14px; bottom: calc(max(10px, env(safe-area-inset-bottom)) + 142px); z-index: 20000;
  display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 4px 6px 4px 16px; border-radius: 16px;
  background: #2E2C29; color: #fff; font-size: 15px; font-weight: 700; box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
}
.toast-enter-active, .toast-leave-active { transition: opacity .2s, transform .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(14px); }
</style>
