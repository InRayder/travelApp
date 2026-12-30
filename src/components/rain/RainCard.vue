<template>
  <!-- 這幾天戶外的站會遇到雨：告訴他哪幾站，能換的一按就換 -->
  <section v-if="shown.length || undo" class="rounded-[22px] bg-[#E8F0F6] border border-[#C9DAE6] px-4 py-3.5 text-[#20303A]" data-test="rain-card">
    <h2 class="font-black">{{ rainy.length ? '這幾天戶外的行程可能遇到雨' : '戶外的行程都避開雨了' }}</h2>
    <div v-for="d in shown" :key="d.day" class="mt-2.5" :data-test="`rain-day-${d.day}`">
      <h3 class="text-sm font-bold text-[#23567F]">{{ dayText(d.day) }}<template v-if="d.snow">，可能下雪</template></h3>
      <ul class="mt-1 rounded-2xl bg-white divide-y divide-[#E3EBF0]">
        <li v-for="s in d.stops" :key="s.event.id || s.event.title" class="px-3.5 py-2.5">
          <div class="flex items-baseline gap-2.5">
            <span class="text-sm font-bold tabular-nums">{{ s.event.time }}</span>
            <span class="flex-1 min-w-0 font-bold break-words">{{ s.event.title }}</span>
            <span class="shrink-0 text-[13px] text-[#23567F] tabular-nums">降雨 {{ s.rain }}%</span>
          </div>
          <template v-if="s.swap">
            <p class="mt-1 text-[13px] text-[#55504A]">可以跟 {{ whereText(s.swap) }}的「{{ s.swap.event.title }}」對調{{ s.swap.day === null ? '' : '，那時候比較不會下雨' }}</p>
            <button v-if="store.canEditTrip" type="button" class="mt-2 h-11 px-4 rounded-xl bg-[#23567F] text-white text-sm font-bold" data-test="rain-swap" @click="swap(d.day, s)">對調</button>
          </template>
          <p v-else class="mt-1 text-[13px] text-[#55504A]">{{ s.booked ? '這站已經訂好了，記得帶傘' : '附近沒有適合對調的室內行程，記得帶傘' }}</p>
        </li>
      </ul>
    </div>
    <button v-if="rainy.length > shown.length" type="button" class="mt-2 min-h-11 text-sm font-bold text-[#23567F]" data-test="rain-more" @click="all = true">再看 {{ rainy.length - shown.length }} 天</button>
    <div v-if="undo" class="mt-2.5 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2" role="status">
      <p class="flex-1 min-w-0 text-[13px] text-[#55504A]">對調好了。這兩站的交通已經清掉，重新查一次，也看一下營業時間。</p>
      <button type="button" class="shrink-0 h-11 px-2 text-sm font-bold text-[#23567F]" data-test="rain-undo" @click="back">復原</button>
    </div>
    <p v-if="rainy.length" class="mt-2 text-xs text-[#5B6B76]">預報會變，出門前再看一次。資料來自 <a href="https://open-meteo.com/" target="_blank" rel="noopener" class="underline underline-offset-2">Open-Meteo</a>。</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { Day, Event } from '../../stores/types'
import { fetchDayWeather, type DayWeather } from '../../services/weather'
import { RAIN_DAYS, rainyDays, swapStops, type RainStop, type RainSwap } from '../../utils/rain'
import { dayIsoDate, nowMinutes, tripPhase } from '../../utils/today'

const props = defineProps<{ now: Date }>()
const store = useTripStore()

/** 今天是第幾天；還沒出發是負的 */
const today = computed(() => {
  const p = tripPhase(store.startDate, store.days.length, props.now)
  return p.phase === 'before' ? -p.daysUntil : p.phase === 'during' ? p.dayIndex : null
})
/** 要查哪幾天、在哪裡；沒有地圖位置的那天查不到 */
const wanted = computed(() => today.value === null ? [] : store.days.flatMap((d, day) => {
  const spot = d.events.find(e => e.lat && e.lng)
  return day >= today.value! && day <= today.value! + RAIN_DAYS && spot ? [{ day, date: dayIsoDate(store.startDate, day), lat: spot.lat!, lng: spot.lng! }] : []
}))
const weather = ref<(DayWeather | null)[]>([])
watch(() => JSON.stringify(wanted.value), async key => {
  const list = wanted.value
  const got = await Promise.all(list.map(w => fetchDayWeather(w.lat, w.lng, w.date)))
  if (key !== JSON.stringify(wanted.value)) return
  const out: (DayWeather | null)[] = store.days.map(() => null)
  list.forEach((w, i) => { out[w.day] = got[i] })
  weather.value = out
}, { immediate: true })

const rainy = computed(() => rainyDays(store.days, store.backups, weather.value, today.value ?? 0, nowMinutes(props.now)))
const all = ref(false)
const shown = computed(() => all.value ? rainy.value : rainy.value.slice(0, 2))

const dayText = (day: number) => {
  const n = day - (today.value ?? 0)
  const name = n === 0 ? '今天' : n === 1 ? '明天' : store.days[day]?.dateStr || ''
  return `Day ${day + 1}${name ? `，${name}` : ''}`
}
const whereText = (s: RainSwap) => s.day === null ? '備案' : `Day ${s.day + 1} ${s.event.time} `

const content = () => JSON.stringify([store.id, store.days.map(d => d.events), store.backups])
const last = ref<{ after: string; days: Day[]; backups: Event[] } | null>(null)
// 對調之後行程又有人改過，復原會蓋掉新改的，所以就不給復原了
const undo = computed(() => last.value && last.value.after === content() ? last.value : null)
function swap(day: number, s: RainStop) {
  const next = s.swap && swapStops(store.days, store.backups, { day, id: s.event.id! }, { day: s.swap.day, id: s.swap.event.id! })
  const before = next && store.replaceStops(next.days, next.backups)
  if (before) last.value = { ...before, after: content() }
}
function back() {
  if (undo.value) store.replaceStops(undo.value.days, undo.value.backups)
  last.value = null
}
</script>
