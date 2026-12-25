<template>
  <div :class="!wide ? 'flex flex-col gap-3.5' : portrait ? 'h-full grid grid-rows-[236px_auto_minmax(0,1fr)] gap-4' : 'h-full grid grid-cols-[minmax(0,1fr)_minmax(320px,400px)] gap-5'">
    <div v-if="wide" class="min-h-0" :class="portrait ? 'grid grid-cols-[.56fr_.44fr] gap-4' : 'order-2 flex flex-col gap-4'">
      <PlanMap v-if="pins.length" :pins="pins" label="每一帶的位置" class="rounded-[22px] flex-1 min-h-0" />
      <section :class="CARD" class="p-4 self-center w-full" data-test="plan-meter">
        <div class="text-lg font-black">{{ p.P.length }} 個地方，約 {{ spanText(p.need) }}</div>
        <div class="text-sm" :class="full ? 'text-[#9A2C31] font-semibold' : 'text-[#5F5A50]'">{{ room }}</div>
        <div class="my-2.5 h-2.5 rounded-full bg-[#EDE6D3] overflow-hidden" role="img" aria-label="已經用掉的時間"><div class="h-full rounded-full" :class="full ? 'bg-[#B23A3A]' : 'bg-[#5F7548]'" :style="{ width: `${used}%` }"></div></div>
        <div class="text-sm">{{ musts.length ? `一定要去：${musts.join('、')}` : '點兩下可以標成「一定要」' }}</div>
      </section>
    </div>

    <div :class="wide && !portrait ? 'order-1 min-h-0 grid grid-rows-[auto_minmax(0,1fr)] gap-3.5' : 'contents'">
      <div class="flex flex-col gap-3 md:flex-row md:items-center">
        <div class="flex flex-wrap gap-2 md:shrink-0">
          <button type="button" :class="BTN_SUB" class="flex-1 md:flex-none !h-12 !px-2.5 md:!px-4 whitespace-nowrap" data-test="plan-search" @click="f.search({ kind: 'stop' })"><font-awesome-icon icon="fa-solid fa-magnifying-glass" />搜尋地點</button>
          <button v-if="wishCount" type="button" class="flex-1 md:flex-none !min-h-12" :class="chip(onlyWish)" :aria-pressed="onlyWish" data-test="plan-wish" @click="onlyWish = !onlyWish">上次沒去成 {{ wishCount }}</button>
          <button type="button" :class="BTN_SUB" class="flex-1 md:flex-none !h-12 !px-2.5 md:!px-4 whitespace-nowrap" @click="f.go('list')">貼清單</button>
          <button type="button" :class="BTN_SUB" class="flex-1 md:flex-none !h-12 !px-2.5 md:!px-4 whitespace-nowrap" data-test="plan-pick-import" @click="f.openImport()">Google 地圖清單</button>
        </div>
        <p class="text-sm text-[#5F5A50]">點一下是「想去」，再點一下是「一定要」，第三下取消。</p>
      </div>

      <div v-if="!wide" class="sticky -top-1.5 z-10 -mx-5 px-5 py-2 bg-[#FDFCF6]" data-test="plan-meter">
        <div class="flex items-baseline justify-between text-sm"><b>{{ p.P.length }} 個，約 {{ spanText(p.need) }}</b><span :class="full ? 'text-[#9A2C31] font-semibold' : 'text-[#5F5A50]'">{{ room }}</span></div>
        <div class="mt-1 h-2 rounded-full bg-[#EDE6D3] overflow-hidden"><div class="h-full rounded-full" :class="full ? 'bg-[#B23A3A]' : 'bg-[#5F7548]'" :style="{ width: `${used}%` }"></div></div>
      </div>

      <div :class="wide ? 'min-h-0 overflow-y-auto pr-1' : ''">
        <p v-if="!groups.length" class="py-8 text-center text-[#5F5A50]" data-test="plan-pick-empty">{{ f.cityName.value }}還沒有整理好的景點，用上面的「搜尋地點」、「貼清單」或「Google 地圖清單」加進來。</p>
        <div :class="wide ? (portrait || f.layout.width.value < 1300 ? 'columns-2 gap-4' : 'columns-3 gap-4') : 'flex flex-col gap-4'">
          <section v-for="g in groups" :key="g.id" class="break-inside-avoid md:pb-4">
            <div class="flex items-baseline gap-2 mb-2"><h2 class="text-[17px] font-bold">{{ g.name }}</h2><span class="text-[13px] text-[#6E695F]">{{ g.note }}</span></div>
            <div class="flex flex-col gap-2">
              <div v-for="x in g.items" :key="x.id" class="flex items-center rounded-2xl bg-white border-2" :class="d.picks[x.id] ? 'border-[#E6B422]' : 'border-[#EEE8D8]'">
                <button type="button" class="flex-1 min-w-0 min-h-[60px] flex items-center gap-2.5 text-left px-3.5 py-2" :aria-label="`${x.name}，${WANT[d.picks[x.id] || 0]}`" :data-test="`plan-spot-${x.id}`" @click="f.cyclePick(x.id)">
                  <span class="flex-1 min-w-0"><span class="block text-base font-bold leading-snug">{{ x.name }}</span><span class="block text-[13px] text-[#5F5A50]">{{ describe(x) }}</span></span>
                  <span class="shrink-0 text-[13px] font-bold px-2.5 py-1.5 rounded-[10px]" :class="TAG[d.picks[x.id] || 0]">{{ TEXT[d.picks[x.id] || 0] }}</span>
                </button>
                <button v-if="mine(x.id)" type="button" class="w-11 h-11 shrink-0 text-[#8C8575]" :aria-label="`刪掉${x.name}`" @click="f.removeStop(x.id)"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { distanceKm } from '../../services/tripCheck'
import { spanText, travelOf, WEEK, type PlanStop } from '../../utils/stepPlan'
import { BTN_SUB, CARD, chip, usePlanFlow } from './planFlow'
import type { MapPin } from './PlanMap.vue'

const PlanMap = defineAsyncComponent(() => import('./PlanMap.vue'))
const f = usePlanFlow()
const { d } = f
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const p = computed(() => f.plan.value)
const onlyWish = ref(false)

const WANT = ['還沒選', '想去', '一定要'], TEXT = ['加入', '想去', '一定要']
const TAG = ['bg-[#F3ECDA] text-[#5F5A50]', 'bg-[#FAF0D2] text-[#5C4500]', 'bg-[#2E2C29] text-white']
const full = computed(() => p.value.need > p.value.have)
const used = computed(() => Math.min(100, Math.round(100 * p.value.need / Math.max(1, p.value.have))))
const room = computed(() => full.value ? `比能玩的 ${spanText(Math.round(p.value.have))}多，會先留「一定要」` : `還放得下約 ${spanText(Math.round((p.value.have - p.value.need) / 6) * 6)}`)
const musts = computed(() => p.value.P.filter(id => d.picks[id] === 2).map(f.nameOf))

const rows = computed<PlanStop[]>(() => [...f.all.value, ...f.wishOnly.value])
const isWish = (id: string) => f.wishIds.value.has(id)
const wishCount = computed(() => rows.value.filter(x => isWish(x.id)).length)
const mine = (id: string) => f.added.value.some(x => x.id === id && !x.wish)
const describe = (x: PlanStop) => [
  x.allDay ? '要一整天' : `約 ${spanText(f.d.stay[x.id] || x.min)}`,
  x.closed?.length ? `星期${x.closed.map(c => WEEK[c]).join('、')}公休` : '',
  isWish(x.id) ? '上次沒去成' : '', x.lat == null ? '還沒有位置' : '', x.note || '',
].filter(Boolean).join('，')

const groups = computed(() => {
  const list = onlyWish.value ? rows.value.filter(x => isWish(x.id)) : rows.value
  const known = f.city.value?.areas.map(a => a.id) || []
  return [...new Set([...known, ...list.map(x => x.area)])].map(id => {
    const items = list.filter(x => x.area === id), all = rows.value.filter(x => x.area === id && x.lat != null)
    const at = all.length ? { lat: all.reduce((n, x) => n + x.lat!, 0) / all.length, lng: all.reduce((n, x) => n + x.lng!, 0) / all.length } : null
    const km = at && f.home.value ? distanceKm(f.home.value, at)! : 0
    const t = at ? travelOf(f.home.value, at) : null
    return { id, name: f.areaName(id), items, at, note: !t || !f.home.value ? '' : km < 1.3 ? '走路就到' : `車程約 ${t.min} 分` }
  }).filter(g => g.items.length)
})
const pins = computed<MapPin[]>(() => [
  ...(f.home.value ? [{ ...f.home.value, id: 'home', text: f.homeName.value, color: '#5B3E99', home: true }] : []),
  ...groups.value.filter(g => g.at).map(g => { const n = g.items.filter(x => d.picks[x.id]).length; return { ...g.at!, id: g.id, text: n ? `${g.name} ${n}` : g.name, color: n ? '#8A5F0A' : '#9A948A', on: false } }),
])
</script>
