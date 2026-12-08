<template>
  <!-- 「今天」：旅途中打開就知道下一步（下一站、幾點出門、怎麼去、今晚住哪、今天花多少） -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="today-view">
    <div class="max-w-[720px] mx-auto px-4 pt-5 pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">

      <!-- 標題 -->
      <header class="flex items-end gap-3">
        <div class="flex-1 min-w-0">
          <div class="text-xs text-[#6E695F] truncate">{{ store.title || '我的旅程' }}<template v-if="placeName">・{{ placeName }}</template></div>
          <h1 class="mt-0.5 text-2xl font-black" data-test="today-title">{{ heading }}</h1>
        </div>
        <div v-if="weather" class="shrink-0 flex items-center gap-2 px-3 h-10 rounded-full bg-white border border-[#EDE6D3]" data-test="today-weather">
          <font-awesome-icon :icon="weather.icon" class="text-[#E6B422]" />
          <span class="text-sm font-bold tabular-nums">{{ weather.min }}°–{{ weather.max }}°</span>
          <span v-if="weather.rain !== null" class="text-xs text-[#6E695F]"><font-awesome-icon icon="fa-solid fa-droplet" class="text-[10px] text-sky-500" /> {{ weather.rain }}%</span>
        </div>
      </header>

      <!-- 還沒出發／已經回國：倒數或回顧，並可預覽旅途中的樣子 -->
      <section v-if="!activeDay" class="rounded-[18px] bg-[#2E2C29] text-white px-5 py-5" data-test="today-phase">
        <template v-if="phase.phase === 'before'">
          <div class="text-[13px] text-[#E8D9A8]">距離出發</div>
          <div class="text-[40px] leading-tight font-black tabular-nums">D-{{ phase.daysUntil }}</div>
          <div class="text-[13px] text-[#D7D2C6]">{{ startLabel }} 出發・共 {{ store.days.length }} 天</div>
          <RouterLink v-if="todoCount > 0" to="/checklist" class="mt-3 inline-flex items-center gap-1.5 text-[13px] text-[#F3D06B]">
            <font-awesome-icon icon="fa-solid fa-list-check" />清單還有 {{ todoCount }} 件行前準備沒勾<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px]" />
          </RouterLink>
        </template>
        <template v-else-if="phase.phase === 'after'">
          <div class="text-[13px] text-[#E8D9A8]">旅程結束了</div>
          <div class="text-[28px] leading-tight font-black">回國第 {{ phase.daysSince }} 天</div>
          <div class="text-[13px] text-[#D7D2C6]">整趟花費 {{ money(tripSpend) }}</div>
        </template>
        <template v-else>
          <div class="text-[28px] leading-tight font-black">還沒有行程日期</div>
          <div class="text-[13px] text-[#D7D2C6]">到「設定 → 行程資訊」填出發日期，旅途中這裡會顯示每天的下一站。</div>
        </template>
        <div v-if="store.days.length" class="mt-4 pt-4 border-t border-white/10">
          <div class="text-xs text-[#BDB8AD] mb-2">預覽旅途中的「今天」</div>
          <div class="flex gap-2 overflow-x-auto no-scrollbar">
            <button
              v-for="i in store.days.length" :key="i" type="button"
              class="shrink-0 h-8 px-3 rounded-full text-[13px] font-bold"
              :class="previewIndex === i - 1 ? 'bg-[#E6B422] text-[#2E2C29]' : 'bg-white/10 text-white'"
              :data-test="`today-preview-${i - 1}`"
              @click="previewIndex = previewIndex === i - 1 ? null : i - 1"
            >Day {{ i }}</button>
          </div>
        </div>
      </section>

      <!-- 出發倒數：這個時間點該做的事（勾了會寫進清單的「行前準備」） -->
      <section v-if="!activeDay && countdownTasks.length" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-countdown-tasks">
        <div class="flex items-center text-xs text-[#6E695F] mb-1">
          <span class="flex-1">出發前該做的事</span>
          <span class="tabular-nums">{{ countdownDone }} / {{ countdownTasks.length }}</span>
        </div>
        <ul>
          <li v-for="t in countdownTasks" :key="t.id" class="flex items-center gap-3 py-2 border-b border-[#F4F0E4] last:border-0">
            <button type="button" role="checkbox" :aria-checked="isTaskDone(t.text)" :disabled="!store.canEditTrip"
              class="w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0"
              :class="isTaskDone(t.text) ? 'bg-[#2E2C29] border-[#2E2C29] text-white' : 'border-[#D8D2C2]'"
              :data-test="`countdown-task-${t.id}`"
              @click="store.setPreTripTask(t.text, !isTaskDone(t.text))">
              <font-awesome-icon v-if="isTaskDone(t.text)" icon="fa-solid fa-check" class="text-xs" />
            </button>
            <span class="flex-1 min-w-0 text-[15px]" :class="isTaskDone(t.text) ? 'line-through text-[#A39E92]' : ''">{{ t.text }}</span>
            <span v-if="t.from <= 1 && !isTaskDone(t.text)" class="text-[11px] font-bold text-red-500 shrink-0">今天</span>
            <a v-if="t.link" :href="t.link.url" target="_blank" rel="noopener" class="text-xs font-bold text-[#C99A12] shrink-0">{{ t.link.label }}</a>
          </li>
        </ul>
      </section>

      <template v-if="activeDay">
        <div v-if="previewIndex !== null && phase.phase !== 'during'" class="text-xs text-[#6E695F] -mt-2 flex items-center gap-2">
          預覽模式：用現在的時間看 Day {{ dayIndex + 1 }}
          <button type="button" class="font-bold text-[#C99A12]" data-test="today-preview-exit" @click="previewIndex = null">結束預覽</button>
        </div>

        <!-- 下一站 -->
        <section class="rounded-[18px] bg-[#2E2C29] text-white px-5 py-5" data-test="today-next">
          <template v-if="nowNext.next">
            <div class="flex items-center gap-2 text-[13px] text-[#E8D9A8]">
              <span>下一站・{{ nowNext.next.time }}</span>
              <span v-if="nowNext.current" class="truncate text-[#BDB8AD]">（現在：{{ nowNext.current.title }}）</span>
            </div>
            <div class="mt-1 text-[24px] leading-tight font-black">{{ nowNext.next.title }}</div>
            <div v-if="nowNext.next.location" class="text-[13px] text-[#D7D2C6] truncate"><font-awesome-icon icon="fa-solid fa-location-dot" class="text-[11px]" /> {{ nowNext.next.location }}</div>
            <div class="mt-3 text-[30px] leading-tight font-black text-[#F3D06B]" data-test="today-leave">{{ leaveText(nowNext.leaveInMinutes) }}</div>
            <div class="text-[13px] text-[#D7D2C6]">{{ departureTime(nowNext.next) }} 出發</div>

            <!-- 怎麼去 -->
            <ol v-if="nowNext.next.transports?.length" class="mt-3 flex flex-col gap-1.5" data-test="today-transports">
              <li v-for="(t, i) in nowNext.next.transports" :key="i" class="flex items-center gap-2.5 text-[13px]">
                <span class="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0"><font-awesome-icon :icon="getTransportIcon(t.type)" class="text-xs" /></span>
                <span class="font-bold truncate">{{ legTitle(t) }}</span>
                <span v-if="t.direction" class="text-[#BDB8AD] truncate">往 {{ t.direction }}</span>
                <span class="ml-auto tabular-nums text-[#D7D2C6] shrink-0">{{ t.dep }}<template v-if="legArrival(t)">→{{ legArrival(t) }}</template></span>
                <span v-if="t.platform" class="shrink-0 px-1.5 rounded bg-white/10 text-[11px]">{{ t.platform }} 號月台</span>
              </li>
            </ol>

            <div class="mt-4 flex gap-2">
              <a :href="directionsUrl(nowNext.next)" target="_blank" rel="noopener" class="flex-1 h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center justify-center gap-2" data-test="today-navigate">
                <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航
              </a>
              <RouterLink :to="{ path: '/', query: { day: String(dayIndex) } }" class="h-11 px-4 rounded-xl bg-white/10 font-bold flex items-center justify-center gap-2">
                <font-awesome-icon icon="fa-solid fa-suitcase-rolling" />整天行程
              </RouterLink>
            </div>
            <button v-if="aiAvailable && isFoodStop" type="button" class="mt-2 w-full h-10 rounded-xl bg-white/10 text-sm font-bold flex items-center justify-center gap-2" data-test="today-snap-menu" @click="openAiSnap('menu')">
              <font-awesome-icon icon="fa-solid fa-language" />看不懂菜單？拍下來翻譯
            </button>
            <div v-if="photoTip" class="mt-3 text-[12px] text-[#D7D2C6]" data-test="today-photo-tip"><font-awesome-icon icon="fa-solid fa-camera" class="text-[11px]" /> 拍照：{{ photoTip }}</div>
          </template>
          <template v-else-if="nowNext.current">
            <div class="text-[13px] text-[#E8D9A8]">現在</div>
            <div class="mt-1 text-[24px] leading-tight font-black">{{ nowNext.current.title }}</div>
            <div class="text-[13px] text-[#D7D2C6]">今天最後一站，慢慢玩</div>
          </template>
          <template v-else>
            <div class="text-[13px] text-[#E8D9A8]">{{ activeDay.events.length ? '今天的行程都走完了' : '今天沒有排行程' }}</div>
            <div class="mt-1 text-[22px] leading-tight font-black">{{ tomorrowFirst ? `明天 ${tomorrowFirst.time}：${tomorrowFirst.title}` : '好好休息' }}</div>
          </template>
        </section>

        <!-- 今晚住哪 -->
        <section v-if="stay" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4 flex items-start gap-3" data-test="today-stay">
          <span class="w-10 h-10 rounded-xl bg-purple-50 text-purple-500 flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-bed" /></span>
          <div class="flex-1 min-w-0">
            <div class="text-xs text-[#6E695F]">今晚住</div>
            <div class="font-bold truncate">{{ stay.title }}</div>
            <div class="text-xs text-[#6E695F] truncate">{{ stay.location }}<template v-if="stay.stayInfo?.checkIn">・{{ stay.stayInfo.checkIn }} 入住</template></div>
            <div v-if="stay.stayInfo?.notes" class="text-xs text-[#6E695F] mt-0.5">{{ stay.stayInfo.notes }}</div>
          </div>
          <a :href="directionsUrl(stay)" target="_blank" rel="noopener" class="w-10 h-10 rounded-full bg-[#F4F0E4] flex items-center justify-center shrink-0" aria-label="導航到住宿">
            <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />
          </a>
        </section>

        <!-- 今天花了多少 -->
        <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4 flex items-center gap-3" data-test="today-spend">
          <span class="w-10 h-10 rounded-xl bg-amber-50 text-[#C99A12] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-wallet" /></span>
          <RouterLink to="/accounting" class="flex-1 min-w-0">
            <div class="text-xs text-[#6E695F]">今天花了・{{ spend.count }} 筆</div>
            <div class="text-xl font-black tabular-nums">{{ money(spend.total) }}</div>
          </RouterLink>
          <button v-if="store.canEditExpenses && aiAvailable" type="button" class="h-10 w-10 rounded-xl bg-[#F4F0E4] flex items-center justify-center shrink-0" aria-label="拍收據記帳" data-test="today-snap-receipt" @click="openAiSnap('receipt')">
            <font-awesome-icon icon="fa-solid fa-camera" />
          </button>
          <button v-if="store.canEditExpenses" type="button" class="h-10 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center gap-1.5 shrink-0" data-test="today-add-expense" @click="expenseOpen = true">
            <font-awesome-icon icon="fa-solid fa-plus" />記一筆
          </button>
        </section>

        <!-- 今天的行程 -->
        <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-timeline">
          <div class="text-xs text-[#6E695F] mb-1">今天的行程</div>
          <ol>
            <li v-for="e in sortedEvents" :key="e.id || e.title + e.time" class="flex items-center gap-3 py-2 border-b border-[#F4F0E4] last:border-0" :class="statusOf(e) === 'done' ? 'opacity-45' : ''">
              <span class="w-12 text-sm tabular-nums font-bold shrink-0" :class="statusOf(e) === 'next' ? 'text-[#C99A12]' : ''">{{ e.time }}</span>
              <span class="w-2 h-2 rounded-full shrink-0" :class="statusOf(e) === 'now' ? 'bg-emerald-500' : statusOf(e) === 'next' ? 'bg-[#E6B422]' : 'bg-[#D8D2C2]'"></span>
              <span class="flex-1 min-w-0 truncate text-[15px]" :class="statusOf(e) === 'done' ? 'line-through' : ''">{{ e.title }}</span>
              <span v-if="statusOf(e) === 'now'" class="text-[11px] font-bold text-emerald-600 shrink-0">進行中</span>
            </li>
          </ol>
          <div v-if="!sortedEvents.length" class="py-3 text-sm text-[#6E695F]">今天沒有排行程</div>
        </section>
      </template>
    </div>

    <ExpenseModal :isOpen="expenseOpen" :initialData="null" @close="expenseOpen = false" @save="saveExpense" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import type { Event, Expense, Transport } from '../stores/types'
import ExpenseModal from '../components/ExpenseModal.vue'
import {
  dayIsoDate, departureTime, directionsUrl, findNowNext, leaveText, nowMinutes, spendOn, tonightStay, tripPhase
} from '../utils/today'
import { getTransportIcon, getTransportTitle, legArrival } from '../utils/transportDisplay'
import { getDayLight, lightHint } from '../utils/sunTimes'
import { fetchDayWeather, type DayWeather } from '../services/weather'
import { expensesInCurrency } from '../utils/settlementUtil'
import { openAiSnap } from '../composables/useAiSnap'
import { tasksFor } from '../data/countdownTasks'
import { useAiAvailable } from '../composables/useAiAvailable'

const store = useTripStore()
const aiAvailable = useAiAvailable()

// 每 30 秒更新一次現在時間（倒數會跟著變）
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 30_000) })
onUnmounted(() => clearInterval(timer))

const phase = computed(() => tripPhase(store.startDate, store.days.length, now.value))
const previewIndex = ref<number | null>(null)
const dayIndex = computed(() => phase.value.phase === 'during' ? phase.value.dayIndex : (previewIndex.value ?? -1))
const activeDay = computed(() => store.days[dayIndex.value] || null)
const isoDate = computed(() => dayIndex.value >= 0 ? dayIsoDate(store.startDate, dayIndex.value) : '')

const placeName = computed(() => store.destination.city || store.destination.country)
const startLabel = computed(() => store.days[0]?.dateStr || store.startDate)
const heading = computed(() => activeDay.value ? `Day ${dayIndex.value + 1}・${activeDay.value.dateStr}` : '今天')

const sortedEvents = computed(() => [...(activeDay.value?.events || [])].sort((a, b) => a.time.localeCompare(b.time)))
const nowNext = computed(() => findNowNext(activeDay.value?.events || [], nowMinutes(now.value)))
const statusOf = (e: Event) => {
  if (e === nowNext.value.current) return 'now'
  if (e === nowNext.value.next) return 'next'
  const nextIdx = nowNext.value.next ? sortedEvents.value.indexOf(nowNext.value.next) : sortedEvents.value.length
  return sortedEvents.value.indexOf(e) < nextIdx ? 'done' : 'later'
}
const tomorrowFirst = computed(() => {
  const d = store.days[dayIndex.value + 1]
  return d ? [...d.events].sort((a, b) => a.time.localeCompare(b.time))[0] || null : null
})

const stay = computed(() => isoDate.value ? tonightStay(store.days, isoDate.value) : null)

const base = computed(() => store.settings.currency || 'JPY')
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
const spend = computed(() => {
  const key = activeDay.value?.dateStr.split(' ')[0] || ''
  return spendOn(store.expenses, key, base.value, store.currencies)
})
const tripSpend = computed(() =>
  expensesInCurrency(store.expenses, base.value, store.currencies).reduce((s, e) => s + (Number(e.amount) || 0), 0))
const countdownTasks = computed(() => phase.value.phase === 'before' ? tasksFor(phase.value.daysUntil, store.destination.id) : [])
const preTripItems = computed(() => store.checklists.find(c => c.id === 'pre-trip')?.items || [])
const isTaskDone = (text: string) => preTripItems.value.some(i => i.text === text && i.checked)
const countdownDone = computed(() => countdownTasks.value.filter(t => isTaskDone(t.text)).length)
const todoCount = computed(() => (store.checklists.find(c => c.id === 'pre-trip')?.items || []).filter(i => !i.checked).length)

// 天氣：用今天第一個有座標的地點（沒有就用今晚住宿）
const weatherSpot = computed(() => {
  const e = sortedEvents.value.find(ev => ev.lat && ev.lng) || stay.value
  return e?.lat && e?.lng ? { lat: e.lat, lng: e.lng } : null
})
const weather = ref<DayWeather | null>(null)
watch([weatherSpot, isoDate], async ([spot, date]) => {
  weather.value = null
  if (!spot || !date) return
  const result = await fetchDayWeather(spot.lat, spot.lng, date)
  if (weatherSpot.value === spot && isoDate.value === date) weather.value = result
}, { immediate: true })

// 拍照點子：下一站是景點時，依日出日落給一句光線建議
const photoTip = computed(() => {
  const e = nowNext.value.next
  if (!e || e.category !== 'fun' || !e.lat || !e.lng || !isoDate.value) return ''
  const [y, m, d] = isoDate.value.split('-').map(Number)
  return lightHint(e.time, getDayLight(new Date(y, m - 1, d), e.lat, e.lng)).text
})

// 下一站或現在是吃飯的地方：提供拍菜單翻譯
const isFoodStop = computed(() => [nowNext.value.next, nowNext.value.current].some(e => e?.category === 'food'))

// 交通段標題：有路線名稱就用路線名稱（例如「特急 由布院之森 1 號」），比車次號好懂
const legTitle = (t: Transport) => (['public', 'express', 'ferry'].includes(t.type) && t.line) ? t.line : getTransportTitle(t)

const expenseOpen = ref(false)
const saveExpense = (data: Expense) => {
  store.addExpenseRecord(data)
  expenseOpen.value = false
}
</script>
