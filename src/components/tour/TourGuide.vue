<template>
  <!-- 進 App 後的實際導覽：在真的畫面上圈出按鈕，阿琵一步一步說。點圈起來的地方或「下一步」往下，不會真的按到下面的按鈕 -->
  <div ref="root" class="fixed inset-0 select-none" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="App 導覽" tabindex="-1" data-test="tour" @keydown="onKey" @click="onClick" @touchmove.prevent @wheel.prevent>
    <svg class="absolute inset-0 w-full h-full" aria-hidden="true">
      <path :d="shade" fill="#1F1D1A" fill-opacity=".62" fill-rule="evenodd" />
      <rect v-for="(b, i) in boxes" :key="i" class="tour-ring" :x="b.x" :y="b.y" :width="b.w" :height="b.h" :rx="radius(b)" fill="none" stroke="#E6B422" stroke-width="3" />
    </svg>

    <section ref="card" class="tour-card absolute rounded-3xl bg-[#FFFDF6] text-[#2E2C29] shadow-2xl px-5 pt-5 pb-4" :class="{ 'tour-hide': busy }" :style="{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${cardWidth}px` }" data-test="tour-card">
      <svg class="absolute right-3 -top-[52px] w-[74px] h-[70px] pointer-events-none" viewBox="0 0 220 210" aria-hidden="true" v-html="mode === 'end' ? AP_CHEER : AP_FOUND"></svg>
      <!-- 三段，想看哪段直接按 -->
      <div v-if="mode === 'step'" class="-mt-2 mb-1 -ml-2 mr-14 flex" role="group" aria-label="看哪一段">
        <button v-for="p in TOUR_PARTS" :key="p.id" type="button" class="h-11 px-1 flex items-center" :aria-current="p.id === part.id ? 'step' : undefined" :data-test="`tour-part-${p.id}`" @click.stop="jump(p.id)">
          <span class="h-7 px-2.5 rounded-full text-[13px] font-bold flex items-center whitespace-nowrap" :class="p.id === part.id ? 'bg-[#F6E3A6] text-[#5A4300]' : 'text-[#6E695F]'">{{ p.label }}<span v-if="p.id === part.id" class="ml-1.5 tabular-nums" data-test="tour-count">{{ part.now }}/{{ part.all }}</span></span>
        </button>
      </div>
      <div aria-live="polite">
        <h2 class="mt-0.5 pr-16 text-xl leading-snug font-black" data-test="tour-title">{{ words.title }}</h2>
        <p class="mt-1.5 text-[15px] leading-relaxed text-[#55504A]">{{ words.text }}</p>
      </div>
      <div class="mt-4 flex items-center gap-2">
        <button type="button" class="h-11 px-2 text-sm font-bold text-[#6E695F]" data-test="tour-skip" @click.stop="emit('close', false)">{{ mode === 'step' ? '跳過' : mode === 'ask' ? '自己逛' : '先逛逛' }}</button>
        <span class="flex-1"></span>
        <button v-if="mode === 'step' && canBack" type="button" class="h-11 px-4 rounded-full border border-[#DCD4BF] text-sm font-bold" data-test="tour-back" @click.stop="move(-1)">上一步</button>
        <button ref="main" type="button" class="h-11 px-5 rounded-full bg-[#2E2C29] text-white text-[15px] font-bold" data-test="tour-next" @click.stop="next">{{ mode === 'step' ? '下一步' : mode === 'ask' ? '帶我走一圈' : '開我的行程' }}</button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { kindOf } from '../../utils/placeKind'
import { AP_CHEER, AP_FOUND } from '../mascot/apei'
import { TOUR_PARTS, TOUR_STEPS, type TourPart } from './steps'
import { placeCard, type Box } from './place'
import '../mascot/mascot.css'

/** ask：剛看完開場影片，先問要不要走一圈；從說明頁重看就直接開始 */
const props = defineProps<{ ask?: boolean }>()
/** openTrips：結束後打開「我的行程」 */
const emit = defineEmits<{ close: [openTrips: boolean] }>()

const router = useRouter()
const route = useRoute()
const store = useTripStore()
const tripList = useTripListStore()
const { mode: layout, isPhone, width, height } = useLayoutMode()
const { zIndex } = useDynamicZIndex(ref(true))

const root = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const main = ref<HTMLElement | null>(null)
const mode = ref<'ask' | 'step' | 'end'>(props.ask ? 'ask' : 'step')
const at = ref(0)
const busy = ref(false)
const boxes = ref<Box[]>([])
const cardHeight = ref(200)
const seen: number[] = []
const canBack = ref(false)
let raf = 0
let run = 0

const onExample = tripList.isPristineExample(tripList.activeTripId)
const words = computed(() => {
  if (mode.value === 'ask') return { title: '要我帶你走一圈嗎？', text: '分三段：排行程、出門用、收集，兩分鐘看完。只想看哪段可以直接跳，之後想看在「使用說明」最上面。' }
  if (mode.value === 'end') return { title: '走完了，換你出發', text: onExample ? '現在看的是範例行程，可以隨便點。準備好了，就開一趟自己的。' : '忘了怎麼用，「使用說明」裡每個功能都有寫。' }
  const s = TOUR_STEPS[at.value]
  if (layout.value === 'tablet-landscape' && s.wide) return { title: s.wide.title || s.title, text: s.wide.text }
  return { title: s.title, text: !isPhone.value && s.tablet || s.text }
})

/** 現在是哪一段、那段的第幾步 */
const part = computed(() => {
  const id = TOUR_STEPS[at.value].part, list = TOUR_STEPS.filter(s => s.part === id)
  return { id, label: TOUR_PARTS.find(p => p.id === id)!.label, now: list.indexOf(TOUR_STEPS[at.value]) + 1, all: list.length }
})

const cardWidth = computed(() => Math.min(340, width.value - 24))
const pos = computed(() => {
  // 阿琵站在卡片上面，也要算進高度
  const p = placeCard(boxes.value, { w: cardWidth.value, h: cardHeight.value + 52, head: 52 }, { w: width.value, h: height.value })
  return { x: p.x, y: p.y + 52 }
})
const radius = (b: Box) => Math.min(20, b.h / 2, b.w / 2)
const shade = computed(() => `M0 0H${width.value}V${height.value}H0Z` + boxes.value.map(b => {
  const r = radius(b)
  return `M${b.x + r} ${b.y}h${b.w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${b.h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - b.w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - b.h}a${r} ${r} 0 0 1 ${r} ${-r}z`
}).join(''))

/** 看得到（有大小）的第一個 */
const find = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) || null

let targets: HTMLElement[] = []
/** 每一格重新量：頁首縮放、圖片載入、轉方向時圈圈都跟得上 */
function track() {
  const next = targets.map(el => {
    const r = el.getBoundingClientRect(), pad = 6
    const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad)
    return { x, y, w: Math.min(width.value - 4, r.right + pad) - x, h: Math.min(height.value - 4, r.bottom + pad) - y }
  }).filter(b => b.w > 0 && b.h > 0)
  if (JSON.stringify(next) !== JSON.stringify(boxes.value)) boxes.value = next
  const h = card.value?.offsetHeight
  if (h && h !== cardHeight.value) cardHeight.value = h
  raf = requestAnimationFrame(track)
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/** 切到第 i 步：換頁、等畫面出來、捲到看得到。回傳 false＝這一步沒有東西可以圈 */
async function show(i: number, mine: number) {
  const s = TOUR_STEPS[i]
  const kindDay = s.kindDay && !(route.path === s.route && find(s.at[0])) ? store.days.findIndex(d => d.events.some(e => kindOf(e))) : -1
  const moved = route.path !== s.route || (!!s.tab && route.query.tab !== s.tab) || kindDay > 0
  if (moved) await router.push(s.tab ? { path: s.route, query: { tab: s.tab } } : kindDay > 0 ? { path: s.route, query: { day: String(kindDay) } } : s.route).catch(() => {})
  let el: HTMLElement | null = null, tapped = !s.tap
  // 換頁要等畫面出來（最多約 2 秒，還在下載就等滿），同一頁沒有就是沒有
  for (let n = 0; n < 30; n++) {
    if (!tapped) { const t = find(s.tap!); if (t) { t.click(); tapped = true; await nextTick() } }
    const loading = !!document.querySelector('[data-test="route-loading"], [data-tour-wait]')
    if (tapped && !loading && (el = find(s.at[0]))) break
    if (n >= (moved ? 12 : 3) && !loading) break
    await wait(60)
    if (mine !== run) return true
  }
  if (!el) return false
  el.scrollIntoView?.({ block: s.end ? 'end' : 'center', inline: 'nearest' })
  await nextTick()
  if (mine !== run) return true
  targets = s.at.map(find).filter((x): x is HTMLElement => !!x)
  document.documentElement.dataset.tourStep = s.id
  return true
}

async function goTo(i: number, dir: 1 | -1) {
  const mine = ++run
  busy.value = true
  targets = []
  while (i >= 0 && i < TOUR_STEPS.length && !(await show(i, mine))) i += dir
  if (mine !== run) return
  if (i >= TOUR_STEPS.length) finish()
  else if (i >= 0) {
    mode.value = 'step'
    at.value = i
    if (dir > 0) seen.push(i)
    canBack.value = seen.length > 1
  }
  busy.value = false
  await nextTick()
  main.value?.focus({ preventScroll: true })
}

function finish() {
  mode.value = 'end'
  // 走完回到行程，不停在手札裡
  if (route.path !== '/') void router.push('/').catch(() => {})
  targets = []
  delete document.documentElement.dataset.tourStep
}
/** 往回走照走過的順序，不會停在被跳過的步驟 */
function move(dir: 1 | -1) {
  if (busy.value) return
  if (dir > 0) return void goTo(at.value + 1, 1)
  if (seen.length < 2) return
  seen.pop()
  void goTo(seen[seen.length - 1], -1)
}
function jump(id: TourPart) {
  if (!busy.value && id !== part.value.id) void goTo(TOUR_STEPS.findIndex(s => s.part === id), 1)
}
function next() {
  if (busy.value) return
  if (mode.value === 'ask') void goTo(0, 1)
  else if (mode.value === 'end') emit('close', true)
  else move(1)
}
function onClick(e: MouseEvent) {
  if (mode.value !== 'step') return
  if (boxes.value.some(b => e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h)) next()
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close', false)
  else if (e.key === 'ArrowRight' && mode.value === 'step') next()
  else if (e.key === 'ArrowLeft' && mode.value === 'step') move(-1)
  else if (e.key === 'Tab') {
    // 鍵盤只在說明卡裡面走
    const list = [...(card.value?.querySelectorAll('button') || [])]
    const n = list.indexOf(document.activeElement as HTMLButtonElement)
    e.preventDefault()
    list[(n + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
  }
}

onMounted(() => {
  track()
  if (props.ask) main.value?.focus({ preventScroll: true })
  else void goTo(0, 1)
})
onBeforeUnmount(() => {
  run++
  cancelAnimationFrame(raf)
  delete document.documentElement.dataset.tourStep
})
</script>

<style>
.tour-card { transition: opacity .18s; }
.tour-hide { opacity: 0; pointer-events: none; }
.tour-ring { animation: tour-ring 1.6s ease-in-out infinite; }
@keyframes tour-ring { 50% { stroke-width: 6; stroke-opacity: .55; } }
/* 手機的「＋」平常碰到時間軸才出現，介紹它的時候先亮出來 */
[data-tour-step="add"] .timeline-insert-btn[data-tour="add"] { opacity: 1; scale: 1; }
@media (prefers-reduced-motion: reduce) { .tour-ring { animation: none; } .tour-card { transition: none; } }
</style>
