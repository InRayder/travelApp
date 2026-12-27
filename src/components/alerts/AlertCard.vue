<template>
  <!-- 今天和明天要去的地方有沒有氣象警報。查不到要說查不到，不能說沒有 -->
  <!-- strip（手機的今天頁）：有警報先收成一行，點開才看細節；沒有警報就排到最下面 -->
  <section v-if="stops.length && result" aria-label="氣象警報" :style="strip ? { order: view.groups.length || undo || result.failed ? 0 : 20 } : undefined" data-test="alert-card">
    <button v-if="strip && view.groups.length" type="button" class="w-full min-h-11 px-3.5 rounded-[14px] bg-[#A33D2B] text-white flex items-center gap-2.5 text-left text-[15px]" :class="open ? 'mb-2' : ''" :aria-expanded="open" data-test="alert-strip" @click="open = !open">
      <font-awesome-icon icon="fa-solid fa-triangle-exclamation" />
      <span class="flex-1 min-w-0 truncate"><b>{{ titleOf(view.groups[0]) }}</b>，影響 {{ hit }} 站</span>
      <font-awesome-icon :icon="open ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs" />
    </button>
    <button v-else-if="strip && result.failed" type="button" class="w-full min-h-11 px-3.5 rounded-[14px] bg-[#F3ECDA] flex items-center gap-2.5 text-left text-sm" :class="open ? 'mb-2' : ''" :aria-expanded="open" data-test="alert-strip" @click="open = !open">
      <span class="flex-1 min-w-0 truncate">現在查不到氣象警報，不代表沒有</span>
      <font-awesome-icon :icon="open ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs" />
    </button>
    <div v-if="view.groups.length && (!strip || open)" class="rounded-[22px] bg-[#FBE9E5] border border-[#E3A79A] px-4 py-3.5 text-[#3A1E18]" role="status">
      <div v-for="(g, i) in view.groups" :key="g.code" :class="i ? 'mt-4 pt-3.5 border-t border-[#EBC2B8]' : ''" data-test="alert-group">
        <h2 class="font-black text-[17px] flex items-start gap-2">
          <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mt-1 text-[#A33D2B]" />
          <span class="min-w-0 break-words">{{ g.name }}：{{ titleOf(g) }}</span>
        </h2>
        <p class="mt-0.5 text-[13px] text-[#6B453C]">{{ issued(g) }}</p>
        <p v-if="urgent(g)" class="mt-1 text-[15px] font-bold text-[#A33D2B]">這是很嚴重的等級，請馬上看當地的避難公告。</p>
        <h3 class="mt-2.5 text-sm font-bold">會受影響的 {{ g.stops.length }} 站</h3>
        <ul class="mt-1 rounded-2xl bg-white divide-y divide-[#F3E1DC]">
          <li v-for="s in g.stops" :key="`${s.day}-${s.event.id}`" class="px-3.5 py-2.5 flex items-baseline gap-2.5" data-test="alert-stop">
            <span class="shrink-0 text-sm font-bold tabular-nums">{{ s.night ? '今晚住' : `${s.day === today ? dayWord : nextWord} ${s.event.time}` }}</span>
            <span class="flex-1 min-w-0 font-bold break-words">{{ s.event.title }}</span>
            <span v-if="s.event.booking?.status === 'booked'" class="shrink-0 text-[13px] text-[#6E695F]">已訂</span>
          </li>
        </ul>
        <button v-if="store.canEditTrip && g.stops.some(canMove)" type="button" class="mt-2.5 min-h-12 w-full px-4 rounded-2xl bg-[#A33D2B] text-white text-[15px] font-bold" data-test="alert-move" @click="move(g.stops)">
          把 {{ g.stops.filter(canMove).length }} 站移到備案
        </button>
        <a :href="jmaPage(g.office)" target="_blank" rel="noopener" class="min-h-11 inline-flex items-center gap-1.5 text-sm font-bold text-[#8E2A1C]">看氣象廳原文（日文）<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-[11px]" /></a>
      </div>
      <p class="mt-1 text-xs leading-relaxed text-[#6B453C]">訂好的、航班、住宿和交通不會移。出處：日本氣象廳網站，由 Easy Trip 整理。避難和交通以當地公告為準。</p>
    </div>

    <div v-if="undo" class="mt-2 flex items-center gap-3 rounded-2xl bg-white border border-[#EDE6D3] px-3.5 py-2" role="status">
      <p class="flex-1 min-w-0 text-[13px] text-[#55504A]">已經移到備案。前後站的交通記得重新看一下。</p>
      <button type="button" class="shrink-0 h-11 px-2 text-sm font-bold text-[#8A6A00]" data-test="alert-undo" @click="back">復原</button>
    </div>

    <div v-if="lines.length && (!strip || open || !(view.groups.length || result.failed))" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-2.5 text-[13px] leading-relaxed text-[#55504A]" :class="view.groups.length || undo ? 'mt-2' : ''" data-test="alert-note">
      <p v-for="l in lines" :key="l">{{ l }}</p>
      <p class="flex flex-wrap items-center gap-x-4">
        <button v-if="result.failed" type="button" class="min-h-11 font-bold text-[#8A6A00]" :disabled="busy" data-test="alert-retry" @click="load">{{ busy ? '查詢中…' : '再查一次' }}</button>
        <a v-if="link" :href="link.url" target="_blank" rel="noopener" class="min-h-11 inline-flex items-center gap-1.5 font-bold text-[#8A6A00]">{{ link.label }}<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-[11px]" /></a>
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { jmaPage } from '../../../shared/jma.js'
import { fetchAlerts, type AlertResult } from '../../services/alerts'
import { useTripStore } from '../../stores/trip'
import type { Day, Event } from '../../stores/types'
import { alertStops, canMove, groupAlerts, hasPoint, moveToBackups, type AlertGroup, type AlertStop } from '../../utils/alertStops'
import { nowMinutes } from '../../utils/today'

/** today：今天是第幾天，-1 是明天才出發。preview：預覽某一天，用現在的警報看那天的地點 */
const props = defineProps<{ now: Date; today: number; preview?: boolean; strip?: boolean }>()
const open = ref(false)
const store = useTripStore()

const REFRESH_MS = 10 * 60_000
const OFFICIAL: Record<string, { url: string; label: string }> = {
  hk: { url: 'https://www.hko.gov.hk/', label: '香港天文台' },
  kr: { url: 'https://www.weather.go.kr/', label: '韓國氣象廳' },
  tw: { url: 'https://www.cwa.gov.tw/', label: '中央氣象署' },
}

const dayWord = computed(() => props.preview ? `Day ${props.today + 1}` : '今天')
const nextWord = computed(() => props.preview ? `Day ${props.today + 2}` : '明天')
const stops = computed(() => alertStops(store.days, store.startDate, props.today, props.preview ? -1 : nowMinutes(props.now)))
const points = computed(() => stops.value.filter(s => hasPoint(s.event)).map(s => ({ lat: s.event.lat!, lng: s.event.lng! })))

// --- 查警報：換了地點、超過 10 分鐘、回到畫面時重查 ---
const result = ref<AlertResult | null>(null)
const busy = ref(false)
let asked = ''
async function load() {
  const key = asked = JSON.stringify(points.value)
  busy.value = true
  const r = await fetchAlerts(points.value)
  if (key !== asked) return
  busy.value = false
  // 這次沒查到、上次有警報：留著上次的，比什麼都不顯示安全
  const old = result.value
  result.value = r.failed && !r.areas.length && old?.areas.length && oldKey === key ? { ...old, failed: true } : r
  oldKey = key
}
let oldKey = ''
watch(() => JSON.stringify(points.value), () => { void load() }, { immediate: true })
const stale = () => !!result.value && !busy.value && Date.now() - result.value.at > REFRESH_MS
watch(() => props.now, () => { if (stale() && document.visibilityState === 'visible') void load() })
const onShow = () => { if (document.visibilityState === 'visible' && stale()) void load() }
onMounted(() => document.addEventListener('visibilitychange', onShow))
onUnmounted(() => { asked = ''; document.removeEventListener('visibilitychange', onShow) })

const view = computed(() => result.value ? groupAlerts(stops.value, result.value) : { groups: [], advisories: [] })

/** 會受影響的有幾站（同一站可能在兩種警報裡） */
const hit = computed(() => new Set(view.value.groups.flatMap(g => g.stops.map(s => s.event))).size)

const titleOf = (g: AlertGroup) => g.alerts.map(a => a.name ? a.name + (a.seaOnly ? '（只有海上）' : '') : '有新公告，請看原文').filter((x, i, all) => all.indexOf(x) === i).join('、')
const urgent = (g: AlertGroup) => g.alerts.some(a => a.level >= 4)
/** 發布時間本來就是日本時間，直接拿字面的 */
const issued = (g: AlertGroup) => {
  const at = g.alerts.map(a => a.at).sort().pop() || '', m = /^\d{4}-(\d\d)-(\d\d)T(\d\d:\d\d)/.exec(at)
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]} 發布（日本時間）` : ''
}
const clock = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

const inJapan = computed(() => !!result.value?.areas.length)
const nowhere = computed(() => !!result.value && !result.value.failed && !inJapan.value && store.destination.id !== 'jp' && points.value.length > 0)
const lines = computed(() => {
  const r = result.value
  if (!r) return []
  const out: string[] = []
  // 「午餐」這種還沒挑店的本來就沒有位置，不用提
  const missing = stops.value.filter(s => !hasPoint(s.event) && s.event.dish !== 'none').length
  if (r.failed) out.push(view.value.groups.length ? `有些地方現在查不到，上面的可能不是最新的（${clock(r.at)} 查）。` : '現在查不到氣象警報，不代表沒有。')
  else if (inJapan.value && !view.value.groups.length) out.push(`${props.preview ? '用現在的警報看這兩天的地點' : '今天和明天要去的地方'}：沒有氣象警報（${clock(r.at)} 查）。`)
  else if (nowhere.value) out.push(`還沒支援${store.destination.country}的氣象警報。`)
  if (view.value.advisories.length) out.push(`比較輕的注意報：${view.value.advisories.map(a => `${a.name.replace('注意報', '')}（${a.areas.join('、')}）`).join('、')}`)
  if (missing && (inJapan.value || store.destination.id === 'jp')) out.push(`有 ${missing} 站沒有準確的地圖位置，查不到警報。`)
  return out
})
const link = computed(() => {
  if (nowhere.value) return OFFICIAL[store.destination.id] || null
  if (view.value.groups.length || !(inJapan.value || result.value?.failed)) return null
  return { url: jmaPage(result.value?.areas[0]?.office), label: '氣象廳（日文）' }
})

// --- 移到備案、復原 ---
const content = () => JSON.stringify([store.id, store.days.map(d => d.events), store.backups])
const last = ref<{ after: string; days: Day[]; backups: Event[] } | null>(null)
const undo = computed(() => last.value && last.value.after === content() ? last.value : null)
function move(list: AlertStop[]) {
  const next = moveToBackups(store.days, store.backups, list)
  const before = store.replaceStops(next.days, next.backups)
  if (before) last.value = { ...before, after: content() }
}
function back() {
  if (undo.value) store.replaceStops(undo.value.days, undo.value.backups)
  last.value = null
}
</script>
