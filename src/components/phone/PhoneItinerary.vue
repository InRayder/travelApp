<template>
  <!-- 手機的行程頁：一站一行的時間軸，往下拉露出後面的地圖。日期列在最下面，拇指按得到 -->
  <div ref="root" class="relative h-full overflow-clip bg-[#FDFCF6] text-[#2E2C29]" data-test="phone-itinerary">
    <div v-if="mapOn" class="map absolute inset-x-0 top-0 bg-[#E9E9E4]" :style="{ height: mapHeight + 'px' }">
      <TripMap ref="map" :events="events" :selectedIndex="selectedIndex" :fitPadding="[74, 36, 44, 36]" @select="fromMap" />
    </div>

    <header class="absolute inset-x-0 top-0 z-20 h-[54px] flex items-center" :class="snap === 'full' && !dragging ? 'pl-4 pr-1.5 bg-[#FDFCF6]' : 'px-2.5 pt-2 gap-2 is-float'">
      <button type="button" class="hbtn flex-1 min-w-0 h-11 flex items-center gap-2 text-left text-[19px] font-black" aria-label="切換行程" data-tour="trip" data-test="phone-trip" @click="tripsOpen = true">
        <span class="truncate">{{ store.title || '我的旅程' }}</span><font-awesome-icon icon="fa-solid fa-chevron-down" class="shrink-0 text-xs text-[#6A645A]" />
      </button>
      <button type="button" class="hbtn w-11 h-11 shrink-0 text-lg" aria-label="找東西" data-test="phone-find" @click="openFind()"><font-awesome-icon icon="fa-solid fa-magnifying-glass" /></button>
      <button type="button" class="hbtn w-11 h-11 shrink-0 text-lg" :aria-label="snap === 'full' ? '看地圖' : '看時間軸'" data-test="phone-map" @click="setSnap(snap === 'full' ? 'half' : 'full')"><font-awesome-icon :icon="snap === 'full' ? 'fa-solid fa-map' : 'fa-solid fa-list'" /></button>
    </header>

    <div class="sheet absolute inset-0 z-10 bg-[#FDFCF6] flex flex-col" :class="{ 'is-drag': dragging, 'is-round': snap !== 'full' || dragging }" :style="{ transform: `translateY(${offset}px)` }">
      <div ref="grab" class="shrink-0 px-4 touch-none">
        <div class="h-5 grid place-items-center" data-test="phone-grab" @click="setSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half')"><i class="w-11 h-[5px] rounded-full bg-[#CFC6AF]"></i></div>
        <button type="button" class="w-full min-h-11 flex items-center gap-2 text-sm text-[#6A645A] whitespace-nowrap text-left" data-tour="check" data-test="day-more" :aria-label="`${dayTitle}的預訂、體檢和備案`" @click="menuOpen = true">
          <b class="text-[15px] text-[#2E2C29] tabular-nums">{{ dateText(day?.dateStr || '') }}</b>
          <span class="min-w-0 flex"><span v-if="area" class="truncate">{{ area.split('、')[0] }}</span><span class="shrink-0">{{ area ? '・' : '' }}{{ events.length }} 站</span></span>
          <span v-if="todoToday" class="shrink-0 px-2 py-0.5 rounded-full bg-[#FFE9AE] text-[#5E4500] text-[13px] font-bold">待訂 {{ todoToday }}</span>
          <span class="ml-auto shrink-0 tabular-nums">預估 {{ cost.day }}</span>
          <span class="relative shrink-0 w-6 text-center text-lg text-[#2E2C29]"><font-awesome-icon icon="fa-solid fa-ellipsis" /><i v-if="checkCount" class="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-[#B4533A]"></i></span>
        </button>
      </div>

      <!-- 地圖最大時：一站一張小卡，左右滑，地圖跟著移 -->
      <div v-if="snap === 'peek'" ref="caro" class="shrink-0 flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory px-5 pt-0.5 overscroll-x-contain" data-test="phone-caro" @scroll.passive="onCaro">
        <button v-for="(e, i) in events" :key="e.id || i" type="button" class="snap-center shrink-0 w-[calc(100%-26px)] h-[66px] px-3 rounded-2xl bg-white border-[1.5px] border-[#EAE3D0] flex items-center gap-3 text-left" @click="openSheet('how', { day: currentDayIndex, event: e })">
          <span class="w-8 h-8 shrink-0 rounded-[11px] grid place-items-center text-sm" :style="{ background: catTint(e.category) }"><font-awesome-icon :icon="categoryIcon(e.category)" /></span>
          <span class="flex-1 min-w-0"><b class="block truncate">{{ i + 1 }}. {{ e.title }}</b><span class="block text-sm text-[#6A645A] truncate">{{ [time(e.time), e.location, trip.recOf(e) && '到了'].filter(Boolean).join('・') }}</span></span>
          <font-awesome-icon icon="fa-solid fa-chevron-up" class="text-xs" />
        </button>
      </div>

      <div v-show="snap !== 'peek'" id="main-scroll" ref="list" class="flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-contain px-3" :class="sorting ? 'is-sorting' : ''" :style="{ paddingBottom: `${offset + dock + 20}px` }" @contextmenu="e => sorting && e.preventDefault()">
        <div v-if="checkoutHotel" class="mb-1.5 px-3 py-2 rounded-2xl bg-[#EEE8F8] text-sm flex items-center gap-2.5" data-test="phone-checkout">
          <font-awesome-icon icon="fa-solid fa-suitcase-rolling" class="text-[#6E52B0]" />
          <span class="flex-1 min-w-0"><b class="tabular-nums">{{ time(checkoutHotel.stayInfo?.checkOut || '11:00') }}</b> 前退房：{{ checkoutHotel.title }}<span v-if="checkoutHotel.stayInfo?.notes" class="block text-[13px] text-[#6A645A]">{{ checkoutHotel.stayInfo.notes }}</span></span>
        </div>
        <OrderBar :dayIndex="currentDayIndex" class="mb-1.5" />
        <button v-if="lead" type="button" class="w-full min-h-11 px-2.5 flex items-center gap-2 text-sm font-bold text-[#6A645A]" :aria-expanded="unfold" data-test="done-fold" @click="unfold = !unfold">
          <font-awesome-icon icon="fa-solid fa-check" />走完 {{ lead }} 站{{ unfold ? '' : '，點開來看' }}<font-awesome-icon :icon="unfold ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="ml-auto text-xs" />
        </button>
        <template v-for="(e, i) in events" :key="e.id || i">
          <PhoneStop v-if="unfold || i >= lead" :item="e" :index="i" :open="openId === keyOf(e, i)" :legOpen="legsOpen.has(keyOf(e, i))" :next="isToday && e === trip.live.value.next" :rec="trip.recOf(e)"
            :conflict="conflictIds.includes(e.id || '')" :canMark="!!e.id && trip.canMark(currentDayIndex)" :leftLabel="left.label" :leftIcon="left.icon"
            @toggle="toggle(e, i)" @toggle-leg="toggleLeg(e, i)" @arrive="arrive(e)" @how="openSheet('how', { day: currentDayIndex, event: e })" @insert="emit('insert', i)" @kinds="emit('kinds')"
            @edit="t => emit('edit', e, i, t)" @open-expense="emit('open-expense', e)" @open-guide="emit('open-guide', e)" @open-discount="emit('open-discount', e)" />
        </template>
        <button v-if="events.length && store.canEditTrip" type="button" class="mt-3 w-full h-12 rounded-2xl border-[1.5px] border-dashed border-[#CFC6AF] font-bold text-[#6A645A]" data-tour="add" data-test="phone-add" @click="emit('add')">＋ 新增一站</button>

        <div v-if="!events.length" class="flex flex-col items-center">
          <EmptyDayScene :key="currentDayIndex" class="mb-3" />
          <template v-if="store.canEditTrip">
            <button type="button" class="h-12 px-6 rounded-full bg-[#E6B422] font-bold flex items-center gap-2" data-tour="add" @click="emit('add')"><font-awesome-icon icon="fa-solid fa-plus" />新增第一個行程</button>
            <button v-if="ai" type="button" class="mt-2.5 h-12 px-6 rounded-full bg-[#2E2C29] text-white font-bold flex items-center gap-2" data-test="ai-fill-days" @click="emit('ai-fill')"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#F3D06B]" />用 AI 生成行程</button>
            <button v-else type="button" class="mt-1 h-11 text-sm underline text-[#6A645A]" @click="store.setSettingsOpen(true, 'system')">設定 AI 功能來自動生成行程</button>
          </template>
        </div>
      </div>
    </div>

    <DayStrip v-if="days.length > 1" :days="days" :current="currentDayIndex" :label="quickPrefs.label" :today="trip.today.value" @select="i => emit('select-day', i)" />

    <DayMenuSheet :isOpen="menuOpen" :title="dayTitle" :dayIndex="currentDayIndex" :checkCount="checkCount || 0" :bookingCount="bookingCount || 0" :backups="backups" :cost="cost" @close="menuOpen = false"
      @check="emit('check')" @bookings="emit('bookings')" @delete-day="emit('delete-day', currentDayIndex)" @add-backup="emit('add-backup')" @edit-backup="(b, i) => emit('edit-backup', b, i)" @promote-backup="i => emit('promote-backup', i)" @delete-backup="i => emit('delete-backup', i)" />
    <TripSwitcherModal :isOpen="tripsOpen" @close="tripsOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { buzz, openFind, openSheet, phoneToast, useOwnHeader } from '../../composables/usePhone'
import { usePhoneActions } from '../../composables/usePhoneActions'
import { quickPrefs } from '../../services/quick'
import { useTripStore } from '../../stores/trip'
import type { Day, Event } from '../../stores/types'
import { dateText, dayArea } from '../../utils/dayLabel'
import { swallowClick, track } from '../../utils/gesture'
import { kindOf } from '../../utils/placeKind'
import { QUICK_ACTIONS } from '../../utils/quickPrefs'
import { recorded } from '../../utils/actual'
import EmptyDayScene from '../mascot/EmptyDayScene.vue'
import OrderBar from '../order/OrderBar.vue'
import { useTabletItinerary, type CostSummary } from '../tablet/useTabletItinerary'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import DayMenuSheet from './DayMenuSheet.vue'
import DayStrip from './DayStrip.vue'
import PhoneStop from './PhoneStop.vue'
import { catTint } from './tint'

const TripMap = defineAsyncComponent(() => import('../tablet/TripMap.vue'))

const props = defineProps<{
  days: Day[]
  currentDayIndex: number
  selectedIndex: number
  conflictIds: string[]
  backups: Event[]
  cost: CostSummary
  checkoutHotel: Event | null
  checkCount?: number
  bookingCount?: number
  /** 從別的地方跳過來：打開這一站並捲到看得到（n 每次都不同，同一站也能再跳一次） */
  focus?: { id: string; n: number } | null
}>()
const emit = defineEmits<{
  'select-day': [index: number]; 'select-event': [index: number]; add: []; 'ai-fill': []; check: []; bookings: []; kinds: []
  edit: [item: Event, index: number, scrollToTransport?: boolean]
  'open-guide': [item: Event]; 'open-expense': [item: Event]; 'open-discount': [item: Event]
  reorder: [oldIndex: number, newIndex: number]; insert: [afterIndex: number]; 'delete-day': [index: number]
  'add-backup': []; 'edit-backup': [item: Event, index: number]; 'promote-backup': [index: number]; 'delete-backup': [index: number]
}>()

const store = useTripStore()
const ai = useAiAvailable()
const { height } = useLayoutMode()
const { time, categoryIcon } = useTabletItinerary()
const tripsOpen = ref(false)
const menuOpen = ref(false)
const { trip, onStop, arrive: markArrived } = usePhoneActions(() => { tripsOpen.value = true })
useOwnHeader(ref(true))

const day = computed(() => props.days[props.currentDayIndex])
const events = computed(() => day.value?.events || [])
const isToday = computed(() => trip.today.value === props.currentDayIndex)
const area = computed(() => dayArea(day.value))
const dayTitle = computed(() => `${dateText(day.value?.dateStr || '')}${area.value ? `，${area.value}` : ''}`)
const todoToday = computed(() => events.value.filter(e => e.booking?.status === 'todo').length)
const left = computed(() => QUICK_ACTIONS.find(a => a.id === quickPrefs.value.left)!)

// ---- 展開哪一站 ----
const keyOf = (e: Event, i: number) => e.id || `n${i}`
/** null：還沒點過，自動展開下一站 */
const picked = ref<string | null>(null)
const legsOpen = reactive(new Set<string>())
const unfold = ref(false)
const openId = computed(() => {
  if (picked.value !== null) return picked.value
  // 導覽要圈地點類型，先打開一站給它看
  const auto = store.tour ? events.value.find(e => kindOf(e)) : isToday.value ? trip.live.value.next : null
  return auto ? keyOf(auto, events.value.indexOf(auto)) : ''
})
const toggle = (e: Event, i: number) => { picked.value = openId.value === keyOf(e, i) ? '' : keyOf(e, i); emit('select-event', i) }
const toggleLeg = (e: Event, i: number) => { const k = keyOf(e, i); if (!legsOpen.delete(k)) legsOpen.add(k) }
/** 旅途中，今天前面已經走完的收成一行；人還在的那一站留著，票券、拍菜單還用得到 */
const lead = computed(() => {
  if (!isToday.value) return 0
  let n = 0
  while (n < events.value.length && events.value[n] !== trip.live.value.current && recorded(trip.recOf(events.value[n]) || undefined)) n++
  return n < events.value.length ? n : 0
})
function reveal(id: string, block: ScrollLogicalPosition = 'center') {
  picked.value = id
  unfold.value = true
  void nextTick(() => list.value?.querySelector(`[data-stop="${CSS.escape(id)}"]`)?.scrollIntoView?.({ block, behavior: 'smooth' }))
}
watch(() => [props.currentDayIndex, store.id], () => { picked.value = null; unfold.value = false; legsOpen.clear(); if (list.value) list.value.scrollTop = 0; void nextTick(syncCaro) })
watch(() => props.focus, f => { if (f) { if (snap.value === 'peek') setSnap('half'); void nextTick(() => reveal(f.id)) } }, { immediate: true })

function arrive(e: Event) {
  if (!trip.canMark(props.currentDayIndex)) return phoneToast('旅途中才能按「到了」')
  if (trip.recOf(e)) phoneToast('改回還沒到', trip.unmark(e).undo)
  else markArrived(e, props.currentDayIndex)
  picked.value = null
}

// ---- 地圖抽屜：full 只有時間軸，half 上面四成是地圖，peek 幾乎全是地圖 ----
type Snap = 'full' | 'half' | 'peek'
const ORDER: Snap[] = ['full', 'half', 'peek']
const TOP = 54
const root = ref<HTMLElement | null>(null), grab = ref<HTMLElement | null>(null), list = ref<HTMLElement | null>(null), caro = ref<HTMLElement | null>(null)
const map = ref<{ fitAll?: () => void } | null>(null)
const snap = ref<Snap>('full')
const mapOn = ref(false)
const full = ref(700)
/** 日期列和導覽列一共占多高 */
const dock = ref(150)
const offs = computed(() => ({ full: TOP, half: Math.round(full.value * .42), peek: full.value - dock.value - 142 }))
const dragging = ref(false)
const dragY = ref(0)
const offset = computed(() => dragging.value ? dragY.value : offs.value[snap.value])
const mapHeight = computed(() => offs.value[snap.value === 'peek' ? 'peek' : 'half'] + 24)

function measure() {
  if (!root.value) return
  const r = root.value.getBoundingClientRect(), strip = document.querySelector('[data-test="day-strip"]')?.getBoundingClientRect()
  if (r.height) full.value = r.height
  dock.value = strip?.height ? Math.max(100, r.bottom - strip.top) : 104
}
function setSnap(to: Snap) {
  if (to === snap.value) return
  if (to !== 'full') mapOn.value = true
  snap.value = to
  void nextTick(syncCaro)
  if (to !== 'full') setTimeout(() => map.value?.fitAll?.(), 340)
}
let from = 0
const dragStart = () => { from = offs.value[snap.value] }
const dragBy = (dy: number) => {
  if (!dragging.value) { dragging.value = true; mapOn.value = true }
  dragY.value = Math.max(TOP, Math.min(offs.value.peek, from + dy))
}
function drop(dy: number) {
  const o = offs.value, at = ORDER.indexOf(snap.value)
  let to = ORDER.reduce((a, b) => Math.abs(o[b] - dragY.value) < Math.abs(o[a] - dragY.value) ? b : a)
  if (to === snap.value && Math.abs(dy) > 45) to = ORDER[Math.max(0, Math.min(2, at + Math.sign(dy)))]
  dragging.value = false
  swallowClick()
  if (to !== snap.value) { setSnap(to); buzz() }
}

// ---- 地圖和卡片互相帶 ----
function fromMap(i: number) {
  emit('select-event', i)
  if (snap.value === 'peek') scrollCaro(i, 'smooth')
  else reveal(keyOf(events.value[i], i), 'nearest')
}
const step = () => { const [a, b] = Array.from(caro.value?.children || []) as HTMLElement[]; return a && b ? b.offsetLeft - a.offsetLeft : 1 }
const scrollCaro = (i: number, behavior: ScrollBehavior) => caro.value?.scrollTo?.({ left: step() * i, behavior })
const syncCaro = () => scrollCaro(props.selectedIndex, 'auto')
let caroTimer: ReturnType<typeof setTimeout> | undefined
const onCaro = () => {
  clearTimeout(caroTimer)
  caroTimer = setTimeout(() => {
    if (!caro.value) return
    const i = Math.max(0, Math.min(events.value.length - 1, Math.round(caro.value.scrollLeft / step())))
    if (i !== props.selectedIndex) { emit('select-event', i); buzz(6) }
  }, 90)
}

// ---- 手勢：左右滑一站、按住拖曳、在最上面往下拉 ----
const ARM = 78, MAX = 130, EDGE = 22
const sorting = ref(false)
type Mode = '' | 'swipe' | 'pull' | 'scroll' | 'sort'
let mode: Mode = '', x0 = 0, y0 = 0, dx = 0, dy = 0, top0 = 0, byTouch = false, press: ReturnType<typeof setTimeout> | undefined
let row: HTMLElement | null = null, stop: HTMLElement | null = null
let boxes: { el: HTMLElement; i: number; top: number; h: number }[] = []
let at = 0, target = 0, lastY = 0, raf = 0

function lift() {
  if (!stop || !list.value || !store.canEditTrip) return
  mode = 'sort'
  sorting.value = true
  boxes = [...list.value.querySelectorAll<HTMLElement>('[data-i]')].map(el => ({ el, i: Number(el.dataset.i), top: el.offsetTop, h: el.offsetHeight }))
  at = target = boxes.findIndex(b => b.el === stop)
  stop.classList.add('is-lift')
  lastY = y0
  buzz(25)
  raf = requestAnimationFrame(autoScroll)
}
function layout() {
  const me = boxes[at], shift = lastY - y0 + (list.value!.scrollTop - top0), mid = me.top + shift + me.h / 2
  let to = at
  boxes.forEach((b, n) => { if (n < at && mid < b.top + b.h / 2) to = Math.min(to, n); if (n > at && mid > b.top + b.h / 2) to = n })
  if (to !== target) { target = to; buzz(8) }
  boxes.forEach((b, n) => {
    const move = n === at ? shift : n > at && n <= target ? -me.h : n < at && n >= target ? me.h : 0
    b.el.style.transition = n === at ? 'none' : 'transform .18s'
    b.el.style.transform = move ? `translateY(${move}px)` : ''
  })
}
/** 拖到上下邊緣時清單自己捲 */
function autoScroll() {
  if (mode !== 'sort' || !list.value) return
  const r = list.value.getBoundingClientRect(), bottom = Math.min(r.bottom, window.innerHeight - dock.value)
  const s = lastY > bottom - 60 ? 7 : lastY < r.top + 40 ? -7 : 0
  if (s) { const b4 = list.value.scrollTop; list.value.scrollTop += s; if (list.value.scrollTop !== b4) layout() }
  raf = requestAnimationFrame(autoScroll)
}
function endSort(cancelled: boolean) {
  cancelAnimationFrame(raf)
  sorting.value = false
  stop?.classList.remove('is-lift')
  boxes.forEach(b => { b.el.style.transition = b.el.style.transform = '' })
  const a = boxes[at]?.i, b = boxes[target]?.i
  if (cancelled || a === undefined || b === undefined || a === b) return
  const before = JSON.parse(JSON.stringify({ days: store.days, backups: store.backups })) as { days: Day[]; backups: Event[] }
  const hasLegs = events.value.some(e => e.transports?.length)
  picked.value = ''
  emit('reorder', a, b)
  phoneToast(hasLegs ? '順序換好了。時間跟著往下排，交通要再看一下' : '順序換好了，時間跟著往下排', () => store.replaceStops(before.days, before.backups))
}

const eventOf = (el: HTMLElement | null) => events.value[Number(el?.dataset.i)]
const cleanups: (() => void)[] = []
onMounted(() => {
  measure()
  let gy = 0, gdy = 0
  cleanups.push(track(grab.value!, {
    down: (_x, y) => { gy = y; gdy = 0; dragStart() },
    move: (_x, y) => { if (!dragging.value && Math.abs(y - gy) < 6) return false; gdy = y - gy; dragBy(gdy); return true },
    up: () => { if (dragging.value) drop(gdy) },
  }))
  cleanups.push(track(list.value!, {
    down(x, y, t, touch) {
      mode = ''; dx = dy = 0; x0 = x; y0 = y; byTouch = touch; top0 = list.value!.scrollTop
      stop = t.closest('[data-i]'); row = t.closest('[data-row]')
      clearTimeout(press)
      if (t.closest('[data-grip]')) press = setTimeout(lift, 380)
    },
    move(x, y) {
      const ax = x - x0, ay = y - y0
      if (!mode) {
        if (Math.hypot(ax, ay) < 8) return false
        clearTimeout(press)
        const r = list.value!.getBoundingClientRect(), edge = byTouch && (x0 - r.left < EDGE || r.right - x0 < EDGE)
        // 靠邊緣的留給手機的「返回」手勢
        if (Math.abs(ax) > Math.abs(ay) * 1.2) mode = row && !edge ? 'swipe' : 'scroll'
        else { mode = ay > 0 && list.value!.scrollTop <= 0 ? 'pull' : 'scroll'; dragStart() }
        if (mode === 'swipe') row!.classList.add('is-drag')
      }
      if (mode === 'swipe') {
        dx = Math.max(-MAX, Math.min(MAX, ax))
        row!.querySelector<HTMLElement>('.card')!.style.transform = `translateX(${dx}px)`
        row!.classList.toggle('is-right', dx > 0)
        row!.classList.toggle('is-left', dx < 0)
        const armed = Math.abs(dx) > ARM
        if (armed !== row!.classList.contains('is-armed')) { row!.classList.toggle('is-armed', armed); buzz(8) }
        return true
      }
      if (mode === 'pull') { dy = ay; dragBy(ay); return true }
      if (mode === 'sort') { lastY = y; layout(); return true }
      if (!byTouch) list.value!.scrollTop = top0 - ay
      return false
    },
    up(cancelled) {
      clearTimeout(press)
      if (mode) swallowClick()
      if (mode === 'pull') drop(dy)
      if (mode === 'sort') endSort(cancelled)
      if (mode === 'swipe') {
        const r = row!, e = eventOf(stop), go = !cancelled && Math.abs(dx) > ARM, right = dx > 0
        r.classList.remove('is-drag', 'is-armed')
        r.querySelector<HTMLElement>('.card')!.style.transform = ''
        setTimeout(() => {
          r.classList.remove('is-left', 'is-right')
          if (!go || !e) return
          if (right) arrive(e)
          else onStop(quickPrefs.value.left, e, props.currentDayIndex)
        }, 180)
      }
      mode = ''
    },
  }))
})
watch([height, () => props.days.length], () => nextTick(measure))
watch(tripsOpen, () => nextTick(measure))
onBeforeUnmount(() => { cleanups.forEach(f => f()); clearTimeout(press); clearTimeout(caroTimer); cancelAnimationFrame(raf) })
</script>

<style scoped>
.sheet { transition: transform .3s cubic-bezier(.2, .9, .3, 1); }
.sheet.is-drag { transition: none; }
.sheet.is-round { border-radius: 24px 24px 0 0; box-shadow: 0 -6px 26px rgba(60, 45, 0, .2); }
.is-float { height: 58px; pointer-events: none; }
.is-float .hbtn { pointer-events: auto; height: 50px; border-radius: 16px; background: #fff; box-shadow: 0 3px 12px rgba(0, 0, 0, .16); }
.is-float .hbtn:first-child { padding: 0 14px; font-size: 17px; }
.is-float .hbtn:not(:first-child) { width: 50px; }
/* 抽屜的圓角蓋住地圖下緣，出處和縮放鈕往上讓 */
.map { isolation: isolate; }
.map :deep(.leaflet-bottom) { margin-bottom: 24px; }
.is-sorting :deep(.leg) { opacity: .25; }
</style>
