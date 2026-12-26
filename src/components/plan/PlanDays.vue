<template>
  <div :class="wide ? `h-full grid gap-3.5 ${portrait ? 'grid-rows-[auto_minmax(0,1fr)_244px]' : 'grid-rows-[auto_minmax(0,1fr)_clamp(180px,27vh,250px)]'}` : 'flex flex-col gap-3'">
    <div class="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
      <div role="group" aria-label="步調" class="flex gap-1 p-1 rounded-2xl bg-[#F3ECDA] md:w-[300px] md:shrink-0">
        <button v-for="(n, i) in PACES" :key="n" type="button" :class="seg(d.pace === i)" :aria-pressed="d.pace === i" :data-test="`plan-pace-${i}`" @click="f.setPace(i as Pace, n)">{{ n }}</button>
      </div>
      <span class="text-sm text-[#5F5A50]">{{ wide ? '點一站選日期，也可以按住拖到別天' : '點一站，選要換到哪天' }}</span>
      <button v-if="canFill" type="button" :class="BTN_SUB" class="md:ml-auto shrink-0 whitespace-nowrap" data-test="plan-fill-open" @click="fillOpen = true"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />{{ d.fill?.length ? '看 AI 推薦的站' : '剩下的請 AI 補' }}</button>
      <button v-if="Object.keys(d.moved).length" type="button" :class="[BTN_SUB, canFill ? '' : 'md:ml-auto']" class="shrink-0 whitespace-nowrap" data-test="plan-redo" @click="f.redo()"><font-awesome-icon icon="fa-solid fa-rotate" />重新自動分</button>
    </div>

    <div :class="wide ? (portrait ? 'grid grid-cols-2 auto-rows-[minmax(210px,1fr)] gap-3 min-h-0 overflow-y-auto' : 'grid grid-flow-col auto-cols-[minmax(230px,1fr)] gap-3 min-h-0 overflow-x-auto') : 'contents'">
      <section v-for="i in p.D" :key="i" :class="CARD" class="p-3.5 flex flex-col gap-2 min-h-0 min-w-0" :aria-label="`${f.date(i)} 星期${week(i)}`" :data-test="`plan-day-${i}`">
        <div class="flex items-start gap-2">
          <span class="mt-1.5 w-3 h-3 rounded-full shrink-0" :style="{ background: dayColor(i) }"></span>
          <div class="flex-1 min-w-0">
            <h2 class="text-[17px] font-bold leading-snug">{{ f.date(i) }} <span class="text-sm font-semibold text-[#6E695F]">星期{{ week(i) }}</span></h2>
            <div class="text-[15px] font-bold leading-snug">{{ areas(i) }}</div>
            <div class="text-[13px]" :class="why(i).bad ? 'text-[#9A2C31] font-bold' : 'text-[#5F5A50]'">{{ why(i).text }}</div>
          </div>
          <button v-if="p.plan[i].length && d.days > 1" type="button" :class="BTN_SUB" class="shrink-0" :aria-label="`${f.date(i)} 整天換到別天`" :data-test="`plan-swap-${i}`" @click="sel = sel === i ? null : i">換天</button>
        </div>
        <div v-if="wide" class="h-1.5 rounded-full bg-[#EDE6D3] overflow-hidden shrink-0"><div class="h-full rounded-full" :style="{ width: `${load(i)}%`, background: over(i) ? '#B23A3A' : dayColor(i) }"></div></div>
        <div :ref="el => listEl(i, el)" :data-day="i" class="flex gap-2" :class="wide ? 'flex-col flex-1 min-h-[52px] overflow-y-auto' : 'flex-wrap'">
          <StopCard v-for="id in p.seq(i)" :key="id" :id="id" />
        </div>
        <template v-if="p.cap(i) < 60 && !p.plan[i].length">
          <SuitcaseScene v-if="!i" :left="0" :total="1" class="h-[130px] rounded-2xl overflow-hidden bg-[#F6EBD0]" />
        </template>
        <button v-else-if="tips[i]" type="button" class="w-full min-h-11 px-3 py-1.5 rounded-xl border border-dashed border-[#A8871F] bg-white text-[#5C4500] text-sm font-semibold shrink-0" :data-test="`plan-tip-${i}`" @click="f.addTip(i, tips[i]!)">還有空，加上「{{ f.nameOf(tips[i]!) }}」</button>
      </section>
    </div>

    <div :class="wide ? 'grid gap-4 min-h-0 grid-cols-[minmax(0,1fr)_minmax(320px,.42fr)]' : 'contents'">
      <PlanMap v-if="wide && pins.length" :pins="pins" :lines="lines" label="每天去的地方" class="rounded-[20px]" />
      <section class="rounded-[20px] bg-[#F3ECDA] p-3.5 min-h-0 flex flex-col" :class="wide ? 'overflow-y-auto' : ''" aria-label="備案" data-test="plan-out">
        <template v-if="p.loose.length">
          <h2 class="text-base font-bold">還沒有位置</h2>
          <p class="text-sm text-[#5F5A50] mb-2">點一下選要放哪天，或回上一步搜尋位置。</p>
          <div class="flex flex-wrap gap-2 mb-3"><StopCard v-for="id in p.loose" :key="id" :id="id" /></div>
        </template>
        <h2 class="text-base font-bold">先放備案</h2>
        <p class="text-sm text-[#5F5A50] mb-2">{{ !p.out.length ? '都放得下。想先留著的站可以放來這裡。' : p.out.some(id => d.picks[id] === 2) ? '裡面有「一定要」的，點一下選要放哪天。' : '時間不夠，先留著。點一下可以自己放進某天。' }}</p>
        <div :ref="el => listEl(-1, el)" data-day="-1" class="gap-2 flex-1 content-start" :class="wide ? 'grid grid-cols-2 min-h-[52px]' : 'flex flex-wrap'"><StopCard v-for="id in p.out" :key="id" :id="id" /></div>
      </section>
    </div>

    <Teleport to="body"><PlanFill :isOpen="fillOpen" @close="fillOpen = false" /></Teleport>
    <Teleport to="body">
      <div v-if="sel !== null" role="dialog" :aria-label="moveTitle" class="fixed z-50 left-3 right-3 md:left-1/2 md:right-auto md:w-[480px] md:-translate-x-1/2 bottom-[calc(104px+env(safe-area-inset-bottom))] rounded-[20px] bg-[#2E2C29] text-white p-3.5 shadow-xl" data-test="plan-move">
        <div class="flex items-center mb-1.5 font-bold text-[15px]"><span class="flex-1">{{ moveTitle }}</span>
          <button type="button" class="w-11 h-11 -mr-1.5" aria-label="關閉" @click="sel = null"><font-awesome-icon icon="fa-solid fa-xmark" /></button></div>
        <div class="flex flex-wrap gap-1.5">
          <button v-for="t in targets" :key="t.day" type="button" class="flex-1 min-w-[64px] h-11 px-1.5 rounded-xl text-sm font-bold" :class="t.no ? 'text-[#B8B0A0]' : 'bg-[#4A4741]'" :disabled="t.no" :data-test="`plan-to-${t.day}`" @click="choose(t.day)">{{ t.name }}</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, h, onBeforeUnmount, ref, watch, type ComponentPublicInstance } from 'vue'
import Sortable from 'sortablejs'
import SuitcaseScene from '../mascot/SuitcaseScene.vue'
import { spanText, WEEK, weekdayOf, type Pace } from '../../utils/stepPlan'
import PlanFill from './PlanFill.vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { freeDays } from '../../services/planFill'
import { BTN_SUB, CARD, dayColor, PACES, seg, usePlanFlow } from './planFlow'
import type { MapLine, MapPin } from './PlanMap.vue'

const PlanMap = defineAsyncComponent(() => import('./PlanMap.vue'))
const f = usePlanFlow()
const { d } = f
const p = computed(() => f.plan.value)
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const week = (i: number) => WEEK[weekdayOf(d.startDate, i)]
const aiAvailable = useAiAvailable(), fillOpen = ref(false)
const canFill = computed(() => aiAvailable.value && (!!d.fill?.length || freeDays(p.value).length > 0))

/** 選到的站（id）或整天（第幾天） */
const sel = ref<string | number | null>(null)

const over = (i: number) => p.value.cost(p.value.plan[i]) > p.value.cap(i) * 1.03 && !p.value.plan[i].some(id => p.value.stop(id).allDay)
const load = (i: number) => (p.value.cap(i) ? Math.min(100, Math.round(100 * p.value.cost(p.value.plan[i]) / p.value.cap(i))) : 0)
const areas = (i: number) => {
  if (!p.value.plan[i].length) return p.value.cap(i) < 60 ? (i ? '回家' : '先去飯店') : '還空著'
  return [...new Set(p.value.seq(i).map(id => p.value.stop(id).area))].map(a => (a ? f.areaName(a) : '')).filter(Boolean).join('、')
}
const why = (i: number) => {
  const ids = p.value.plan[i], closed = ids.find(id => p.value.shut(id, i)), c = p.value.cost(ids)
  if (closed) return { text: `${f.nameOf(closed)}這天公休`, bad: true }
  if (over(i)) return { text: '排太滿，建議移走一站', bad: true }
  if (p.value.cap(i) < 60) return { text: i ? '這天要回家' : '這天很晚才到，先放行李' }
  return { text: c ? `含交通約 ${spanText(c)}` : '可以再挑幾個，或當休息日' }
}
/** 每天建議不一樣的站 */
const tips = computed(() => {
  const used: string[] = []
  return p.value.D.map(i => {
    const id = !over(i) && p.value.cap(i) - p.value.cost(p.value.plan[i]) > 120 ? p.value.tipOf(i, used) : null
    if (id) used.push(id)
    return id
  })
})

const StopCard = defineComponent({
  props: { id: { type: String, required: true } },
  setup: x => () => {
    const s = p.value.stop(x.id), must = d.picks[x.id] === 2, on = sel.value === x.id
    return h('button', {
      type: 'button', 'data-id': x.id, 'data-test': `plan-card-${x.id}`, 'aria-pressed': on, 'aria-label': `${s.name}，點一下換天`,
      class: `text-left rounded-[14px] border-2 bg-[#F6F3EA] flex items-center gap-2 ${on ? 'border-[#2E2C29]' : 'border-transparent'} ${wide.value ? 'w-full min-h-[52px] px-3 py-1.5 cursor-grab shrink-0' : 'min-h-11 px-3.5 text-sm font-semibold'}`,
      onClick: () => { sel.value = on ? null : x.id },
    }, [
      h('span', { class: 'flex-1 min-w-0' }, [h('span', { class: wide.value ? 'block text-[15px] font-bold leading-snug' : '' }, s.name), wide.value ? h('span', { class: 'block text-[13px] text-[#5F5A50]' }, `約 ${spanText(p.value.stayOf(x.id))}`) : null]),
      must ? h('span', { class: 'shrink-0 text-xs font-bold bg-[#2E2C29] text-white rounded-lg px-1.5 py-0.5' }, '一定要') : null,
    ])
  },
})

const moveTitle = computed(() => (typeof sel.value === 'number' ? `${f.date(sel.value)} 整天和哪天對調` : sel.value ? `${f.nameOf(sel.value)} 換到哪天` : ''))
const targets = computed(() => {
  const s = sel.value
  if (s === null) return []
  const days = p.value.D.filter(i => (typeof s === 'number' ? i !== s : !p.value.plan[i].includes(s)))
    .map(i => { const no = typeof s === 'string' && p.value.shut(s, i); return { day: i, name: `${f.date(i)}${no ? ' 公休' : ''}`, no } })
  return typeof s === 'string' && !p.value.out.includes(s) ? [...days, { day: -1, name: '備案', no: false }] : days
})
const choose = (day: number) => {
  const s = sel.value
  sel.value = null
  if (typeof s === 'number') f.swapDays(s, day)
  else if (s) f.move(s, day)
}
watch(() => p.value.P.length, () => { sel.value = null })

// ---- 拖曳（寬螢幕）：放開後把畫面還原，資料改了再由 Vue 重畫 ----
const lists = new Map<number, { el: Element; s: Sortable }>()
const drop = (day: number) => { lists.get(day)?.s.destroy(); lists.delete(day) }
const listEl = (day: number, el: Element | ComponentPublicInstance | null) => {
  if (!(el instanceof HTMLElement) || !wide.value) return drop(day)
  if (lists.get(day)?.el === el) return
  drop(day)
  let next: Node | null = null
  lists.set(day, { el, s: Sortable.create(el, {
    group: 'plan-days', animation: 150, delay: 180, delayOnTouchOnly: true, touchStartThreshold: 6, ghostClass: 'opacity-40',
    onStart: e => { next = e.item.nextSibling; sel.value = null },
    onEnd: e => {
      const from = Number(e.from.dataset.day), to = Number(e.to.dataset.day), id = e.item.dataset.id!, by = (e.newIndex ?? 0) - (e.oldIndex ?? 0)
      e.from.insertBefore(e.item, next)
      if (from !== to) f.move(id, to)
      else if (from >= 0 && by) f.shift(from, id, by)
    },
  }) })
}
onBeforeUnmount(() => { [...lists.keys()].forEach(drop) })

const pins = computed<MapPin[]>(() => {
  const home: MapPin[] = f.home.value ? [{ ...f.home.value, id: 'home', text: f.homeName.value, color: '#5B3E99', home: true }] : []
  return [...home, ...p.value.D.flatMap(i => dayAreas(i).map(a => ({ ...a.at, id: `${i}-${a.id}`, text: `${f.date(i)} ${f.areaName(a.id)}`, color: dayColor(i) })))]
})
const dayAreas = (i: number) => {
  const ids = p.value.seq(i).filter(id => p.value.stop(id).lat != null)
  return [...new Set(ids.map(id => p.value.stop(id).area))].map(a => {
    const l = ids.map(p.value.stop).filter(x => x.area === a)
    return { id: a, at: { lat: l.reduce((n, x) => n + x.lat!, 0) / l.length, lng: l.reduce((n, x) => n + x.lng!, 0) / l.length } }
  })
}
const lines = computed<MapLine[]>(() => p.value.D.map(i => ({ color: dayColor(i), points: [...(f.home.value ? [f.home.value] : []), ...dayAreas(i).map(a => a.at)] })))
</script>
