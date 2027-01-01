<template>
  <div :class="!wide ? 'flex flex-col gap-3' : portrait ? 'h-full grid grid-rows-[minmax(260px,.42fr)_minmax(0,.58fr)] gap-5' : 'h-full grid grid-cols-[minmax(380px,440px)_minmax(0,1fr)] gap-5'">
    <PlanMap v-if="wide && pins.length" :pins="pins" :lines="lines" :apei="f.openStop.value && pins.some(x => x.id === f.openStop.value) ? f.openStop.value : 'home'" label="這天的路線" class="rounded-[22px]" :class="portrait ? '' : 'order-2'" @select="toggle" />
    <div class="flex flex-col gap-3 min-w-0" :class="wide ? 'min-h-0 overflow-y-auto pr-1' : ''">
      <div role="group" aria-label="看哪一天" class="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 py-0.5 shrink-0">
        <button v-for="x in p.D" :key="x" type="button" class="flex-1 min-w-[68px] h-11 px-2 rounded-xl text-sm font-bold whitespace-nowrap" :class="[x === i ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]', p.badOf(x) && x !== i ? 'text-[#9A2C31]' : '']" :aria-pressed="x === i" :data-test="`plan-tab-${x}`" @click="f.day.value = x">{{ f.date(x) }}{{ p.badOf(x) ? ` (${p.badOf(x)})` : '' }}</button>
      </div>
      <p class="rounded-[14px] px-3.5 py-2.5 text-sm font-bold shrink-0" :class="p.badOf(i) ? 'bg-[#FBE8E8] text-[#8F2B30]' : 'bg-[#EAF1E1] text-[#3F4F2A]'" data-test="plan-lead">{{ lead }}</p>

      <div v-if="!p.plan[i].length && p.cap(i) < 60 && !i">
        <SuitcaseScene :left="0" :total="1" class="h-[220px] rounded-[22px] overflow-hidden bg-[#F6EBD0]" />
        <p class="pt-2 text-center text-sm text-[#5F5A50]">阿琵陪你先去飯店放行李</p>
      </div>

      <ol class="flex flex-col">
        <li v-for="r in rows" :key="r.id" class="grid grid-cols-[50px_minmax(0,1fr)] gap-x-2.5">
          <span></span>
          <span class="text-[13px] text-[#6E695F] pt-1 pb-1.5">{{ r.go }}</span>
          <span class="text-right text-base font-black tabular-nums pt-3">{{ clock(r.start) }}</span>
          <div class="rounded-2xl px-3.5 py-2.5 min-w-0 border" :class="r.bad ? 'bg-white !border-2 border-[#C2363B]' : r.tip ? 'bg-white !border-2 border-dashed border-[#C9A227]' : r.meal ? 'bg-[#F6F3EA] border-[#EEE8D8]' : f.openStop.value === r.id ? 'bg-white border-[#2E2C29]' : 'bg-white border-[#EEE8D8]'" :data-test="`plan-row-${r.id}`">
            <component :is="r.meal || r.tip ? 'div' : 'button'" :type="r.meal || r.tip ? undefined : 'button'" class="block w-full min-h-12 text-left" :aria-expanded="r.meal || r.tip ? undefined : f.openStop.value === r.id" @click="r.meal || r.tip ? undefined : toggle(r.id)">
              <span class="block text-base font-bold leading-snug">{{ r.name }}</span>
              <span class="block text-[13px]" :class="r.bad ? 'text-[#9A2C31] font-bold' : 'text-[#5F5A50]'">{{ r.note }}</span>
            </component>
            <div v-if="f.openStop.value === r.id && !r.meal && !r.tip" class="flex flex-col gap-2 pt-2.5">
              <div class="flex items-center gap-2">
                <span class="flex-1 text-sm">停留</span>
                <button type="button" :class="BTN_ROUND" :aria-label="`${r.name}少待 15 分`" :disabled="r.min <= 15" data-test="plan-less" @click="f.addStay(r.id, -15)">−</button>
                <span class="w-[62px] text-center text-sm font-bold">{{ spanText2(r.min) }}</span>
                <button type="button" :class="BTN_ROUND" :aria-label="`${r.name}多待 15 分`" data-test="plan-more" @click="f.addStay(r.id, 15)">+</button>
              </div>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" :class="BTN_SUB" class="disabled:opacity-40" :disabled="seq[0] === r.id" data-test="plan-up" @click="f.shift(i, r.id, -1)">往前</button>
                <button type="button" :class="BTN_SUB" class="disabled:opacity-40" :disabled="seq[seq.length - 1] === r.id" data-test="plan-down" @click="f.shift(i, r.id, 1)">往後</button>
                <button type="button" :class="BTN_SUB" data-test="plan-drop" @click="f.move(r.id, -1)">放備案</button>
              </div>
              <button v-if="p.stop(r.id).at !== undefined" type="button" :class="BTN_SUB" @click="f.freeTime(r.id)">約好 {{ clock(p.stop(r.id).at!) }}，改成不固定時間</button>
            </div>
            <button v-if="r.bad" type="button" class="mt-2 w-full min-h-11 px-3 rounded-xl bg-[#E6B422] text-sm font-bold" :data-test="`plan-fix-${r.id}`" @click="f.applyFix(i, r.id)">{{ p.fixOf(i, r.id).text }}</button>
            <button v-if="r.tip" type="button" class="mt-2 w-full min-h-11 px-3 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="plan-add-tip" @click="f.addTip(i, r.tip)">加進這天</button>
          </div>
        </li>
      </ol>
      <p v-if="p.plan[i].length" class="text-[13px] text-[#6E695F]">交通時間用距離估的，建好以後可以在行程裡查真的路線。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import SuitcaseScene from '../mascot/SuitcaseScene.vue'
import { DAY_START, clock, spanText } from '../../utils/stepPlan'
import { BTN_ROUND, BTN_SUB, dayColor, usePlanFlow } from './planFlow'
import type { MapLine, MapPin } from './PlanMap.vue'

const PlanMap = defineAsyncComponent(() => import('./PlanMap.vue'))
const f = usePlanFlow()
const p = computed(() => f.plan.value)
const i = computed(() => f.curDay.value)
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const seq = computed(() => p.value.seq(i.value))
const toggle = (id: string) => { if (id !== 'home') f.openStop.value = f.openStop.value === id ? null : id }
const spanText2 = (m: number) => (m % 60 && m > 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : spanText(m))

const lead = computed(() => {
  const n = p.value.badOf(i.value)
  if (n) return `有 ${n} 站要處理，照建議按一下就好`
  if (!p.value.plan[i.value].length) return p.value.cap(i.value) < 60 ? (i.value ? '這天要回家，不排景點' : '這天很晚才到，先休息') : '這天沒有排，當休息日也可以'
  return '時間都接得上。點一站可以改停留和順序'
})

/** 這一餐挑好的店 */
const shopOf = (meal: string) => {
  const m = f.meals.value.find(x => x.day === f.curDay.value && x.meal === meal)
  return (m && f.d.notes.food[m.key]?.name) || '店之後再挑'
}
interface Row { id: string; name: string; note: string; go: string; start: number; min: number; bad: string; meal?: string; tip?: string }
const MODE = { walk: '走路', public: '搭車', unknown: '還沒有位置，先抓' }
const rows = computed<Row[]>(() => {
  const l = p.value.lines[i.value]
  if (!p.value.plan[i.value].length) return []
  const out: Row[] = l.rows.map((r, k) => {
    const s = r.meal ? null : p.value.stop(r.id)
    return {
      id: r.id, name: r.name, start: r.start, min: r.min, bad: r.bad, meal: r.meal,
      go: r.travel ? `${!k && l.from < DAY_START ? `${clock(l.from)} 出門，` : ''}${MODE[r.travel.mode]}約 ${r.travel.min} 分` : '留時間吃飯',
      note: r.bad || (r.meal ? shopOf(r.meal) : `到 ${clock(r.start + r.min)}${s?.at !== undefined ? '，時間約好了' : ''}`),
    }
  })
  const tip = p.value.tipOf(i.value)
  if (tip) {
    const k = out.findIndex(r => r.id === 'dinner')
    out.splice(k < 0 ? out.length : k, 0, { id: 'tip', tip, name: `可以加「${f.nameOf(tip)}」`, start: l.end, min: 0, bad: '', go: `空了約 ${spanText(Math.round(l.gap / 30) * 30)}`, note: f.d.picks[tip] ? '你挑過，剛好放得下' : '加了也來得及' })
  }
  return out
})

const stops = computed(() => seq.value.map(id => p.value.stop(id)).filter(x => x.lat != null))
const pins = computed<MapPin[]>(() => [
  ...(f.home.value ? [{ ...f.home.value, id: 'home', text: f.homeName.value, color: '#5B3E99', home: true }] : []),
  ...stops.value.map(x => ({ lat: x.lat!, lng: x.lng!, id: x.id, text: x.name, n: String(seq.value.indexOf(x.id) + 1), color: dayColor(i.value), on: f.openStop.value === x.id, click: true })),
])
const lines = computed<MapLine[]>(() => [{ color: dayColor(i.value), points: [...(f.home.value && stops.value.length ? [f.home.value] : []), ...stops.value.map(x => ({ lat: x.lat!, lng: x.lng! }))] }])
</script>
