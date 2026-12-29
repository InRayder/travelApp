<template>
  <!-- 手機的攻略頁：一列一個地方，往下拉露出後面的地圖。排好了沒直接看行程，不用自己改狀態 -->
  <div ref="root" class="relative h-full overflow-clip bg-[#FDFCF6] text-[#2E2C29]" data-test="phone-guides">
    <div v-if="mapOn" class="map absolute inset-x-0 top-0 bg-[#E9E9E4]" :style="{ height: mapHeight + 'px' }">
      <GuideMap ref="map" :items="pins" :selected="selected" @select="fromMap" />
    </div>

    <header class="absolute inset-x-0 top-0 z-20 h-[54px] flex items-center" :class="snap === 'full' && !dragging ? 'pl-4 pr-1.5 bg-[#FDFCF6]' : 'px-2.5 pt-2 gap-2 is-float'">
      <h1 class="shrink-0 text-[22px] font-black" :class="snap === 'full' && !dragging ? '' : 'sr-only'">攻略</h1>
      <button type="button" class="min-w-0 h-11 px-2 text-sm text-[#6A645A] flex items-center gap-1.5" :class="snap === 'full' && !dragging ? '' : 'hidden'" aria-label="切換行程" data-test="guides-trip" @click="tripsOpen = true"><span class="truncate">{{ store.title || '我的旅程' }}</span><font-awesome-icon icon="fa-solid fa-chevron-down" class="shrink-0 text-[10px]" /></button>
      <span class="flex-1"></span><ScopeMark kind="all" />
      <button type="button" class="hbtn w-11 h-11 shrink-0 text-lg" :aria-label="finding ? '關閉搜尋' : '搜尋攻略'" :aria-expanded="finding" data-test="guides-find" @click="toggleFind"><font-awesome-icon :icon="finding ? 'fa-solid fa-xmark' : 'fa-solid fa-magnifying-glass'" /></button>
      <button type="button" class="hbtn w-11 h-11 shrink-0 text-lg" :aria-label="snap === 'full' ? '看地圖' : '看清單'" data-test="guides-map" @click="setSnap(snap === 'full' ? 'half' : 'full')"><font-awesome-icon :icon="snap === 'full' ? 'fa-solid fa-map' : 'fa-solid fa-list'" /></button>
      <button v-if="store.canEditTrip" type="button" class="hbtn w-11 h-11 shrink-0 text-xl" aria-label="加一個地方" data-test="guides-add" @click="addOpen = true"><font-awesome-icon icon="fa-solid fa-plus" /></button>
    </header>

    <div class="sheet absolute inset-0 z-10 bg-[#FDFCF6] flex flex-col" :class="{ 'is-drag': dragging, 'is-round': snap !== 'full' || dragging }" :style="{ transform: `translateY(${offset}px)` }">
      <div ref="grab" class="shrink-0 px-4 touch-none">
        <div class="h-5 grid place-items-center" data-test="guides-grab" @click="cycle"><i class="w-11 h-[5px] rounded-full bg-[#CFC6AF]"></i></div>
        <div v-if="!finding" class="flex gap-1.5 pb-2" role="group" aria-label="排好了沒">
          <button v-for="t in TABS" :key="t.id" type="button" class="flex-1 h-11 rounded-2xl text-[15px] font-bold tabular-nums" :class="tab === t.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :aria-pressed="tab === t.id" :data-test="`tab-${t.id}`" @click="tab = t.id">{{ t.label }} {{ (t.id === 'todo' ? todo : placed).length }}</button>
        </div>
      </div>
      <div v-if="finding" class="shrink-0 px-4 pb-2"><input ref="input" v-model="q" type="search" class="w-full h-12 px-4 rounded-2xl border-2 border-[#2E2C29] bg-white text-[17px]" placeholder="地方、吃什麼、筆記" aria-label="搜尋攻略" data-test="guides-input" /></div>

      <!-- 地圖最大時：小卡左右滑，地圖跟著移 -->
      <div v-if="snap === 'peek'" ref="caro" class="shrink-0 flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory px-5 overscroll-x-contain" data-test="guides-caro" @scroll.passive="cards.onScroll">
        <div v-for="g in pins" :key="g.key" class="snap-center shrink-0 w-[calc(100%-26px)] h-[80px] px-2.5 rounded-2xl bg-white border-[1.5px] border-[#EAE3D0] flex items-center gap-3">
          <button type="button" class="flex-1 min-w-0 h-full flex items-center gap-3 text-left" @click="emit('open', g.key)">
            <GuideThumb :guide="g.guide" class="w-[58px] h-[58px] shrink-0 rounded-[14px] text-xl" />
            <span class="min-w-0"><b class="block truncate">{{ g.key }}</b><span class="block text-sm text-[#55504A] truncate">{{ g.stops.length ? placedText(g) : nearText(g.near, store.days) || keyLine(g.guide) }}</span></span>
          </button>
          <button v-if="canPut(g)" type="button" class="shrink-0 w-[52px] h-11 rounded-[14px] bg-[#E6B422] font-black" :aria-label="`把${g.key}排進行程`" @click="putting = g.key">排</button>
        </div>
        <p v-if="!pins.length" class="w-full h-[80px] grid place-items-center text-center text-[15px] text-[#6A645A]">這裡的地方都還沒有位置，放不上地圖</p>
      </div>

      <div v-show="snap !== 'peek'" id="main-scroll" ref="list" class="flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-contain px-4" :style="{ paddingBottom: `${offset + dock + 20}px` }">
        <template v-if="finding">
          <GuideRow v-for="g in found" :key="g.key" :item="g" :days="store.days" :canPut="canPut(g)" @open="emit('open', g.key)" @put="putting = g.key" />
          <p v-if="!found.length" class="py-10 text-center text-[#6A645A]">找不到，換個字試試</p>
        </template>

        <template v-else-if="tab === 'todo'">
          <button v-if="unvoted" type="button" class="w-full min-h-[52px] mb-1 px-4 rounded-2xl bg-[#FBE7A8] font-bold flex items-center gap-2.5 text-left" data-tour="votes" data-test="open-deck" @click="deckOpen = true"><font-awesome-icon icon="fa-solid fa-heart" class="text-[#B4533A]" /><span class="flex-1">{{ unvoted }} 個地方你還沒投票</span><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" /></button>
          <button v-if="snap !== 'full' && lost.length" type="button" class="w-full min-h-12 mb-1 px-4 rounded-2xl border-[1.5px] border-dashed border-[#CFC6AF] font-bold text-left" :disabled="searching" data-test="locate-all" @click="locate(lost.map(g => g.key))"><font-awesome-icon :icon="searching ? 'fa-solid fa-spinner' : 'fa-solid fa-location-crosshairs'" :spin="searching" class="mr-2" />{{ searching ? '正在找位置…' : `${lost.length} 個還沒有位置，幫我找` }}</button>
          <GuideRow v-for="(g, i) in todo" :key="g.key" :item="g" :days="store.days" :canPut="canPut(g)" :data-key="g.key" :data-tour="!unvoted && !i ? 'votes' : undefined" @open="emit('open', g.key)" @put="putting = g.key" />
          <button v-if="todo.length && ai && store.canEditTrip" type="button" class="w-full min-h-[58px] mt-4 px-4 py-2 rounded-2xl bg-[#F3ECDA] text-left flex items-center gap-3" data-test="open-pool-plan" @click="emit('plan', todo.map(g => g.key))"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-lg" /><span><b class="block">{{ poolVisible ? '請 AI 依票數排進行程' : '請 AI 把這些排進行程' }}</b><span class="block text-sm text-[#6A645A]">先看過再加，用 1 次</span></span></button>
          <div v-if="!todo.length" class="py-12 flex flex-col items-center gap-4 text-center" data-test="guides-empty">
            <p class="text-xl font-black">{{ placed.length ? '都排進行程了' : '把想去的地方先收在這' }}</p>
            <p class="text-[#6A645A]">{{ placed.length ? '看到想去的，再按右上角的＋加進來。' : '貼一個連結、打個名字都可以，之後再決定排哪天。' }}</p>
            <button v-if="store.canEditTrip" type="button" class="h-[52px] px-7 rounded-2xl bg-[#E6B422] font-black" @click="addOpen = true">加一個地方</button>
          </div>
        </template>

        <template v-else>
          <section v-for="s in groups" :key="s.id" class="mb-3">
            <h2 class="pt-2 text-[15px] font-black tabular-nums">{{ s.title }}<span class="ml-2 font-normal text-[#6A645A]">{{ s.list.length }} 個</span></h2>
            <GuideRow v-for="g in s.list" :key="g.key" :item="g" :days="store.days" :canPut="false" :data-key="g.key" @open="emit('open', g.key)" />
          </section>
          <p v-if="!placed.length" class="py-12 text-center text-[#6A645A]">還沒有排進行程的，到「還沒排」按「排」就會過來。</p>
        </template>
      </div>
    </div>

    <TodaySheet :isOpen="addOpen" title="加一個地方" data-test="guides-add-sheet" @close="addOpen = false">
      <button v-for="a in adds" :key="a.id" type="button" class="w-full min-h-[62px] mb-2 px-4 py-2 rounded-[18px] bg-[#F3ECDA] flex items-center gap-3 text-left" :data-test="a.id" @click="addOpen = false; a.act()"><font-awesome-icon :icon="a.icon" class="w-6 text-lg" /><span><b class="block text-[17px]">{{ a.label }}</b><span class="block text-sm text-[#55504A]">{{ a.sub }}</span></span></button>
    </TodaySheet>
    <PutSheet :guideKey="putting" @close="putting = ''" />
    <GuideDeck :isOpen="deckOpen" @close="deckOpen = false" />
    <TripSwitcherModal :isOpen="tripsOpen" @close="tripsOpen = false" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../../scope/ScopeMark.vue'
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAiAvailable } from '../../../composables/useAiAvailable'
import { useGuidePlan, type GuideItem } from '../../../composables/useGuidePlan'
import { useLayoutMode } from '../../../composables/useLayoutMode'
import { useCaro, useMapDrawer } from '../../../composables/useMapDrawer'
import { useOwnHeader } from '../../../composables/usePhone'
import { displayPrefs } from '../../../services/displayPrefs'
import { poolVisible, tallyOf } from '../../../services/ideaPool'
import { dateText } from '../../../utils/dayLabel'
import { track } from '../../../utils/gesture'
import { guideHit, keyLine, nearText } from '../../../utils/guidePlan'
import { formatTime } from '../../../utils/time'
import TodaySheet from '../../today/TodaySheet.vue'
import TripSwitcherModal from '../../TripSwitcherModal.vue'
import GuideDeck from './GuideDeck.vue'
import GuideRow from './GuideRow.vue'
import GuideThumb from './GuideThumb.vue'
import PutSheet from './PutSheet.vue'

const GuideMap = defineAsyncComponent(() => import('./GuideMap.vue'))

const props = defineProps<{ past: boolean }>()
const emit = defineEmits<{ open: [key: string]; import: []; add: []; 'open-past': []; plan: [keys: string[]] }>()
useOwnHeader(ref(true))
const { store, items, todo, placed, lost, finding: searching, locate } = useGuidePlan()
const ai = useAiAvailable()
const { height } = useLayoutMode()

const TABS = [{ id: 'todo', label: '還沒排' }, { id: 'done', label: '排好的' }] as const
const tab = ref<'todo' | 'done'>('todo')
const addOpen = ref(false), deckOpen = ref(false), tripsOpen = ref(false), putting = ref('')
const canPut = (g: GuideItem) => store.canEditTrip && !g.stops.length && g.guide.status !== 'visited'
const unvoted = computed(() => poolVisible.value && !store.isArchived ? todo.value.filter(g => !tallyOf(g.poolId).mine).length : 0)

const placedText = (g: GuideItem) => `${dateText(store.days[g.stops[0].day].dateStr)} ${formatTime(g.stops[0].event.time, displayPrefs.timeFormat)}`
const groups = computed(() => {
  const out: { id: string; title: string; list: GuideItem[] }[] = []
  for (const g of placed.value) {
    const day = g.stops[0]?.day, id = String(day ?? 'x'), title = day === undefined ? '去過了' : dateText(store.days[day].dateStr)
    const s = out.find(x => x.id === id)
    if (s) s.list.push(g)
    else out.push({ id, title, list: [g] })
  }
  return out
})

const adds = computed(() => [
  ...(ai.value ? [{ id: 'add-import', label: '貼連結或文字', sub: 'AI 整理成攻略，用 1 次', icon: 'fa-solid fa-wand-magic-sparkles', act: () => emit('import') }] : []),
  { id: 'add-type', label: '自己打', sub: '先寫名字就好，其他之後再補', icon: 'fa-solid fa-pen', act: () => emit('add') },
  ...(props.past ? [{ id: 'open-past-wishes', label: '從過去的行程帶入', sub: '以前想去但沒去成的地方', icon: 'fa-solid fa-clock-rotate-left', act: () => emit('open-past') }] : []),
])

// ---- 搜尋：兩頁一起找 ----
const finding = ref(false), q = ref(''), input = ref<HTMLInputElement | null>(null)
const found = computed(() => q.value.trim() ? items.value.filter(g => guideHit(g.key, g.guide, q.value)) : [...todo.value, ...placed.value])
async function toggleFind() {
  finding.value = !finding.value
  q.value = ''
  if (!finding.value) return
  setSnap('full')
  await nextTick()
  input.value?.focus({ preventScroll: true })
}

// ---- 地圖 ----
const root = ref<HTMLElement | null>(null), grab = ref<HTMLElement | null>(null), list = ref<HTMLElement | null>(null), caro = ref<HTMLElement | null>(null)
const map = ref<{ fitAll?: () => void } | null>(null)
const pins = computed(() => (tab.value === 'todo' ? todo.value : placed.value).filter(g => g.point))
const selected = ref('')
const indexOf = () => pins.value.findIndex(g => g.key === selected.value)
const cards = useCaro(caro, () => pins.value.length, indexOf, i => { selected.value = pins.value[i]?.key || '' })
const { snap, mapOn, dock, dragging, offset, mapHeight, measure, setSnap, dragStart, dragBy, drop, grip, cycle } = useMapDrawer(root, 168, to => {
  if (to === 'peek' && indexOf() < 0) selected.value = pins.value[0]?.key || ''
  void nextTick(cards.sync)
  if (to !== 'full') setTimeout(() => map.value?.fitAll?.(), 340)
})
function fromMap(key: string) {
  selected.value = key
  if (snap.value === 'peek') cards.scrollTo(indexOf(), 'smooth')
  else list.value?.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}
watch(tab, () => { selected.value = snap.value === 'peek' ? pins.value[0]?.key || '' : ''; if (list.value) list.value.scrollTop = 0; void nextTick(cards.sync) })
watch(() => store.id, () => { selected.value = putting.value = ''; tab.value = 'todo' })
watch(height, () => nextTick(measure))

const cleanups: (() => void)[] = []
onMounted(() => {
  cleanups.push(track(grab.value!, grip))
  // 清單捲到最上面再往下拉，地圖就出來
  let y0 = 0, x0 = 0, dy = 0, mode: '' | 'pull' | 'scroll' = ''
  cleanups.push(track(list.value!, {
    down(x, y, _t, touch) { mode = ''; x0 = x; y0 = y; dy = 0; return touch },
    move(x, y) {
      if (!mode) {
        if (Math.hypot(x - x0, y - y0) < 8) return false
        mode = !finding.value && y > y0 && Math.abs(y - y0) > Math.abs(x - x0) && list.value!.scrollTop <= 0 ? 'pull' : 'scroll'
        dragStart()
      }
      if (mode === 'pull') { dy = y - y0; dragBy(dy) }
      return mode === 'pull'
    },
    up() { if (mode === 'pull') drop(dy); mode = '' },
  }))
})
onBeforeUnmount(() => { cleanups.forEach(f => f()); cards.stop() })
</script>

<style scoped>
.sheet { transition: transform .3s cubic-bezier(.2, .9, .3, 1); }
.sheet.is-drag { transition: none; }
.sheet.is-round { border-radius: 24px 24px 0 0; box-shadow: 0 -6px 26px rgba(60, 45, 0, .2); }
.is-float { height: 58px; pointer-events: none; }
.is-float .hbtn { pointer-events: auto; width: 50px; height: 50px; border-radius: 16px; background: #fff; box-shadow: 0 3px 12px rgba(0, 0, 0, .16); }
.map { isolation: isolate; }
.map :deep(.leaflet-bottom) { margin-bottom: 24px; }
</style>
