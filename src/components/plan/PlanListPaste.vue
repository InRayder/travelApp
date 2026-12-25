<template>
  <div class="grid gap-4 md:gap-6 md:h-full" :class="wide && !portrait ? 'grid-cols-2' : ''">
    <div class="flex flex-col gap-3.5">
      <div role="group" aria-label="去哪裡" class="flex gap-2">
        <button v-for="c in SPOT_CITIES" :key="c.id" type="button" class="flex-1" :class="chip(d.cityId === c.id)" :aria-pressed="d.cityId === c.id" @click="pickCity(c.id)">{{ c.name }}</button>
        <button type="button" class="flex-1" :class="chip(d.cityId === 'other')" :aria-pressed="d.cityId === 'other'" @click="pickCity('other')">其他</button>
      </div>
      <p v-if="d.cityId === 'other'" class="text-sm text-[#5F5A50]">{{ d.other.name ? `去${d.other.name}` : '是哪個城市，下一步再填' }}</p>
      <label for="plan-list-text" class="text-sm text-[#5F5A50]">直接貼上備忘錄或聊天記錄，一行一站。寫日期就分天，時間、停留、金額會自己讀，沒寫的幫你排。</label>
      <textarea id="plan-list-text" v-model="d.listText" rows="9" class="w-full rounded-2xl border-2 border-[#2E2C29] bg-white px-3.5 py-3 text-base leading-[1.7]" :placeholder="SAMPLE" data-test="plan-list-text"></textarea>
      <button v-if="!d.listText.trim()" type="button" :class="BTN_SUB" @click="d.listText = SAMPLE">先用範例試試看</button>
    </div>
    <div class="flex flex-col gap-3 min-w-0">
      <h2 class="text-base font-bold" data-test="plan-list-count">{{ list.items.length ? `讀到 ${spots} 站${missing ? `，${missing} 站還沒有位置` : ''}` : '讀到的站會列在這裡' }}</h2>
      <section v-if="list.items.length" :class="CARD" class="px-4 py-1">
        <template v-for="(x, i) in rows" :key="i">
          <h3 v-if="x.head" class="pt-3 pb-1.5 text-[15px] font-bold" :class="i ? 'border-t border-[#F0EADB]' : ''">{{ x.head }}</h3>
          <div class="flex items-center gap-2.5 min-h-[62px] py-2" :class="i && !x.head ? 'border-t border-[#F0EADB]' : ''" data-test="plan-list-row">
            <span class="w-12 text-base font-black tabular-nums">{{ x.at !== undefined ? clock(x.at) : '' }}</span>
            <span class="flex-1 min-w-0"><span class="block text-base font-bold leading-snug">{{ x.name }}</span><span class="block text-[13px] text-[#5F5A50]">{{ x.note }}</span>
              <button v-if="x.lost" type="button" class="min-h-11 text-sm font-bold text-[#7A5B00] underline underline-offset-4" @click="f.search({ kind: 'list', name: x.name })">找不到位置，搜尋一下</button></span>
            <button type="button" class="shrink-0 min-w-14 h-11 px-2.5 rounded-xl text-[13px] font-bold" :class="KIND_CLASS[x.kind]" :aria-label="`${x.name}，類型是${kindLabel(x.kind)}，點一下換`" @click="nextKind(x.name, x.kind)">{{ kindLabel(x.kind) }}</button>
          </div>
        </template>
      </section>
      <p v-if="rows.some(x => x.kind === 'transport')" class="text-[13px] text-[#6E695F]">「交通」那幾行不會變成一站，交通時間會自動算。</p>
      <button type="button" :class="BTN_MAIN" :disabled="!spots" data-test="plan-list-add" @click="add">全部加進來</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { SPOT_CITIES } from '../../data/spots'
import { LIST_KINDS, parseList, type ListKind } from '../../utils/listPaste'
import { clock, spanText } from '../../utils/stepPlan'
import { dayIsoDate, localIsoDate } from '../../utils/today'
import { BTN_MAIN, BTN_SUB, CARD, chip, usePlanFlow } from './planFlow'

const SAMPLE = '3/13\n10:00 門司港 2小時\n- 燒咖哩午餐 1500\n- 唐戶市場 1小時\n3/14\n1. 太宰府天滿宮\n2. 九州國立博物館'
const KIND_CLASS: Record<ListKind, string> = { fun: 'bg-[#FAF0D2] text-[#6B4F00]', food: 'bg-[#FBE8E8] text-[#9A2C31]', shop: 'bg-[#EAF1E1] text-[#46572F]', transport: 'bg-[#E6EEF7] text-[#2F5580]', stay: 'bg-[#EEE9F8] text-[#5B3E99]' }
const f = usePlanFlow()
const { d } = f
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const kindLabel = (k: ListKind) => LIST_KINDS.find(x => x.id === k)!.label

const list = computed(() => {
  const p = parseList(d.listText, localIsoDate(new Date()))
  return { ...p, items: p.items.map(x => ({ ...x, kind: d.listKinds[x.name] || x.kind })) }
})
const nextKind = (name: string, k: ListKind) => { d.listKinds[name] = LIST_KINDS[(LIST_KINDS.findIndex(x => x.id === k) + 1) % LIST_KINDS.length].id }

/** 沒自己選過城市時，看清單裡哪個城市的景點最多 */
const touched = ref(false)
const pickCity = (id: string) => { touched.value = true; d.cityId = id }
watch(() => d.listText, () => {
  if (touched.value) return
  const n = (id: string) => list.value.items.filter(x => f.matchSpot(x.name, SPOT_CITIES.find(c => c.id === id))).length
  const best = [...SPOT_CITIES].sort((a, b) => n(b.id) - n(a.id))[0]
  if (n(best.id) > n(d.cityId)) d.cityId = best.id
})

const rows = computed(() => {
  let day: number | null | undefined
  return list.value.items.map(x => {
    const head = x.day !== day ? (x.day === null ? '還沒寫哪一天' : list.value.startDate ? md(dayIsoDate(list.value.startDate, x.day)) : `第 ${x.day + 1} 天`) : ''
    day = x.day
    const stop = x.kind !== 'transport' && x.kind !== 'stay'
    const lost = (x.kind === 'fun' || x.kind === 'shop' || x.kind === 'stay') && !d.listPlaces[x.name] && !f.matchSpot(x.name)
    return { ...x, head, lost, note: [stop ? (x.min ? spanText(x.min) : `約 ${spanText(f.matchSpot(x.name)?.min || 60)}`) : x.kind === 'stay' ? '當成住宿' : '不當成一站', x.cost ? `¥${x.cost.toLocaleString('en-US')}` : ''].filter(Boolean).join('，') }
  })
})
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}`
const spots = computed(() => rows.value.filter(x => x.kind !== 'transport' && x.kind !== 'stay').length)
const missing = computed(() => rows.value.filter(x => x.lost).length)
/** 清單寫了日期就直接看分天，沒寫就先填日期 */
const add = () => {
  f.applyList(list.value, d.listPlaces)
  const n = spots.value
  void f.go(list.value.startDate && d.cityId !== 'other' ? 'days' : 'dates')
  f.say(`${n} 站加好了，${list.value.startDate ? '看看每天的安排' : '接著填日期'}`)
}
</script>
