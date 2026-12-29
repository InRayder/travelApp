<template>
  <!-- 旅程回顧的「計畫和實際」：記過「到了」或補記過才有數字 -->
  <section class="rounded-[18px] rc-card px-4 py-4" data-test="recap-actual">
    <div class="flex items-center gap-2.5"><h2 class="text-lg font-black">計畫和實際</h2><ScopeMark kind="me" /></div>
    <template v-if="sum.visited + sum.skipped + sum.extra">
      <p class="text-[13px] rc-muted">{{ actual.uid && !actual.localOnly ? '只有你自己看得到' : '只存在這台裝置，旅伴看不到' }}{{ isExample ? '。這是範例的示範紀錄' : '' }}</p>
      <div class="mt-3 flex flex-wrap gap-x-6 gap-y-3" data-test="actual-numbers">
        <div v-for="n in numbers" :key="n.label">
          <div class="text-[12px] rc-muted">{{ n.label }}</div>
          <div class="text-[22px] leading-tight font-black tabular-nums">{{ n.value }}<span v-if="n.unit" class="ml-0.5 text-[13px] font-bold">{{ n.unit }}</span></div>
        </div>
      </div>
      <ul v-if="sum.tips.length" class="mt-3 rounded-xl rc-track px-3.5 py-2.5 flex flex-col gap-1 text-[14px]" data-test="actual-tips">
        <li v-for="t in sum.tips" :key="t">{{ t }}</li>
      </ul>

      <div class="mt-4 flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="看哪一天">
        <button v-for="d in days" :key="d.index" type="button" class="shrink-0 h-11 px-3.5 rounded-full text-[13px] font-bold" :class="d.index === pick ? 'rc-dark' : 'rc-track'" :aria-pressed="d.index === pick"
          :data-test="`actual-day-${d.index}`" @click="picked = d.index">{{ d.dateStr.split(' ')[0] || `Day ${d.index + 1}` }}</button>
      </div>
      <template v-if="day">
        <!-- 一天的長條：上面是計畫，下面是實際。細節都在下面的清單，讀螢幕的人不用聽這張圖 -->
        <div v-if="lane" class="mt-3" aria-hidden="true" data-test="actual-lanes">
          <div v-for="l in lane.rows" :key="l.name" class="flex items-center gap-2 h-6">
            <span class="w-8 shrink-0 text-[12px] rc-muted">{{ l.name }}</span>
            <div class="relative flex-1 h-3 border-b rc-line">
              <span v-for="b in l.bars" :key="b.id" class="absolute top-0 h-3 rounded-[4px]" :style="{ left: b.x + '%', width: `max(6px, calc(${b.w}% - 2px))`, background: b.color }" :title="b.tip"></span>
            </div>
          </div>
          <div class="ml-10 relative h-4 text-[11px] rc-muted tabular-nums"><span v-for="h in lane.hours" :key="h.h" class="absolute" :class="h.x < 4 ? '' : h.x > 96 ? '-translate-x-full' : '-translate-x-1/2'" :style="{ left: h.x + '%' }">{{ h.h }}:00</span></div>
          <div v-if="lane.late" class="mt-1 ml-10 text-[12px] rc-muted flex items-center gap-1.5"><span class="w-3 h-3 rounded-[4px]" :style="{ background: LATE }"></span>晚超過 {{ ON_TIME }} 分鐘才到</div>
        </div>
        <ul class="mt-2">
          <li v-for="r in day.rows" :key="r.id" class="flex items-baseline gap-3 py-2 border-b rc-line last:border-0 text-sm">
            <span class="w-11 shrink-0 tabular-nums rc-muted">{{ r.plan || '沒排' }}</span>
            <span class="flex-1 min-w-0" :class="r.status === 'skipped' ? 'line-through rc-muted' : ''">{{ r.title }}</span>
            <span class="shrink-0 text-right tabular-nums">
              <template v-if="r.status === 'visited'">{{ r.arrive ? `${r.arrive} 到` : '去了' }}<span v-if="r.late !== null" class="block text-[12px] font-bold" :class="r.late > ON_TIME ? 'rc-bad' : 'rc-good'">{{ lateText(r.late) }}</span></template>
              <span v-else class="rc-muted">{{ r.status === 'skipped' ? '沒去' : '沒記' }}</span>
            </span>
          </li>
        </ul>
      </template>
    </template>
    <p v-else class="mt-1 text-sm rc-muted">補記哪幾站去了、幾點到，就看得到每天和計畫差多少。下次出發前，旅途中在「今天」頁按「到了」會更省事。</p>
    <button type="button" class="mt-3 h-11 px-4 rounded-xl rc-track font-bold text-sm" data-test="actual-edit" @click="open = true"><font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5 text-xs" />{{ day?.recorded ? '改這天的紀錄' : `補記 ${day?.dateStr.split(' ')[0] || '這天'}` }}</button>
    <ActualDaySheet :isOpen="open" :day="store.days[pick] || null" :date="day?.date || ''" :stops="actual.stops" @close="open = false" @set="set" />
  </section>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { computed, ref, watch } from 'vue'
import ActualDaySheet from './ActualDaySheet.vue'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { actual, setStop } from '../../services/actual'
import { compareTrip, lateText, minutesLate, ON_TIME, summarize, type ActualStop, type CompareRow } from '../../utils/actual'
import { parseTime } from '../../utils/time'

defineProps<{ isExample: boolean }>()
const store = useTripStore()
const PLAN = '#CBBF9F', REAL = '#1F78A8', LATE = '#C2452F'

const days = computed(() => compareTrip(store.days, store.startDate, actual.tripId === store.id ? actual.stops : {}))
const sum = computed(() => summarize(days.value))
const picked = ref<number | null>(null), open = ref(false)
watch(() => store.id, () => { picked.value = null })
/** 沒選過就看第一個有紀錄的日子 */
const pick = computed(() => picked.value ?? Math.max(0, days.value.findIndex(d => d.recorded)))
const day = computed(() => days.value[pick.value])

const signed = (n: number) => (n > 0 ? `多 ${n}` : n < 0 ? `少 ${-n}` : '一樣')
const numbers = computed(() => {
  const s = sum.value, unit = (n: number) => (n ? '分' : '')
  return [
    { label: '去了', value: `${s.visited} / ${s.planned}`, unit: '站' },
    s.extra ? { label: '臨時多去', value: String(s.extra), unit: '個地方' } : null,
    s.onTimePct !== null ? { label: `準時（晚 ${ON_TIME} 分內）`, value: `${s.onTimePct}%`, unit: '' } : null,
    s.first !== null ? { label: '每天第一站', value: lateText(s.first).replace(' 分', ''), unit: unit(s.first) } : null,
    s.stay !== null ? { label: '每站停留', value: signed(s.stay), unit: unit(s.stay) } : null,
    s.travel !== null ? { label: '每段交通', value: signed(s.travel), unit: unit(s.travel) } : null,
  ].filter((n): n is { label: string; value: string; unit: string } => !!n)
})

const lane = computed(() => {
  const rows = day.value?.rows || []
  if (!rows.some(r => r.arrive)) return null
  // 從第一個時間往後量，跨過半夜也不會跑到最前面
  const times = rows.flatMap(r => [r.plan, r.arrive]).filter(Boolean).map(parseTime), from = Math.floor(Math.min(...times) / 60) * 60
  const at = (t: string) => (parseTime(t) - from + 1440) % 1440
  const span = (a: string, b: string) => (b ? Math.max(0, minutesLate(a, b)) : 0)
  const end = Math.max(...rows.flatMap(r => [r.plan && at(r.plan) + span(r.plan, r.planEnd), r.arrive && at(r.arrive) + span(r.arrive, r.leave)].map(Number)))
  const total = Math.max(120, Math.ceil(end / 60) * 60), pct = (m: number) => m / total * 100
  const bar = (r: CompareRow, a: string, b: string, color: string) => ({ id: r.id, x: pct(at(a)), w: pct(span(a, b)), color, tip: `${r.title} ${a}${b ? `–${b}` : ''}` })
  const step = total > 600 ? 3 : 2, late = (r: CompareRow) => (r.late ?? 0) > ON_TIME
  return {
    late: rows.some(late),
    rows: [
      { name: '計畫', bars: rows.filter(r => r.plan).map(r => bar(r, r.plan, r.planEnd, PLAN)) },
      { name: '實際', bars: rows.filter(r => r.arrive).map(r => bar(r, r.arrive, r.leave, late(r) ? LATE : REAL)) },
    ],
    hours: Array.from({ length: Math.floor(total / 60 / step) + 1 }, (_, i) => ({ h: (from / 60 + i * step) % 24, x: pct(i * step * 60) })),
  }
})

function set(id: string, stop: Omit<ActualStop, 'at'> | null) {
  if (!setStop(id, stop)) useNotificationStore().add('這台裝置的空間不夠，紀錄沒有存起來', 'error')
}
</script>

<style scoped>
/* 顏色沿用回顧頁 .recap 上的變數 */
.rc-card { background: var(--rc-card); border: 1px solid var(--rc-line); }
.rc-dark { background: var(--rc-dark); color: #fff; }
.rc-muted { color: var(--rc-muted); }
.rc-good { color: var(--rc-good); }
.rc-bad { color: var(--rc-bad); }
.rc-line { border-color: var(--rc-line); }
.rc-track { background: var(--rc-track); }
</style>
