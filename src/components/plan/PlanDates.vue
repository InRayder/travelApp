<template>
  <div class="grid gap-5" :class="!wide ? '' : portrait ? '' : 'grid-cols-[minmax(0,.44fr)_minmax(0,.56fr)] h-full'">
    <div class="flex flex-col gap-3.5 min-w-0">
      <section :class="CARD" class="p-4 flex flex-col gap-2" data-test="plan-orders">
        <button type="button" :class="BTN_SUB" class="!h-12 w-full" data-test="plan-order-import" @click="openOrderImportFor({ take: f.addOrders, country: f.country.value })"><font-awesome-icon icon="fa-solid fa-file-import" />{{ d.orders.length ? '再匯入訂單' : '匯入訂單，自動填下面' }}</button>
        <p v-if="!d.orders.length" class="text-sm text-[#5F5A50]">訂好機票或飯店了？選確認信的 PDF、行事曆檔或截圖，日期、班機和住宿會自動填好。</p>
        <div v-for="o in d.orders" :key="o.id" class="flex items-center gap-2 min-h-11" data-test="plan-order">
          <span class="flex-1 min-w-0 text-[15px]"><strong class="block truncate">{{ orderName(o) }}</strong><span class="text-[13px] text-[#5F5A50]">{{ orderWhen(o) }}</span></span>
          <button type="button" class="w-11 h-11 shrink-0 rounded-xl text-[#5F5A50]" :aria-label="`拿掉 ${orderName(o)}`" @click="f.removeOrder(o.id)"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
        </div>
        <p v-if="d.orders.length" class="text-[13px] text-[#6E695F]">班號、確認碼會在建立行程時放進去。</p>
      </section>
      <div role="group" aria-label="去哪裡" class="flex gap-2">
        <button v-for="c in SPOT_CITIES" :key="c.id" type="button" class="flex-1" :class="chip(d.cityId === c.id)" :aria-pressed="d.cityId === c.id" :data-test="`plan-city-${c.id}`" @click="d.cityId = c.id">{{ c.name }}</button>
        <button type="button" class="flex-1" :class="chip(d.cityId === 'other')" :aria-pressed="d.cityId === 'other'" data-test="plan-city-other" @click="d.cityId = 'other'">其他</button>
      </div>
      <section v-if="d.cityId === 'other'" :class="CARD" class="p-4 flex flex-col gap-2.5">
        <div class="flex gap-2">
          <select :value="d.other.country" aria-label="國家" :class="INPUT" class="!w-[112px] shrink-0" @change="f.setOther('', ($event.target as HTMLSelectElement).value)">
            <option v-for="p in DESTINATION_PRESETS" :key="p.id" :value="p.id">{{ p.country }}</option>
          </select>
          <input :value="d.other.name" list="plan-cities" aria-label="城市" placeholder="城市，例如 京都" maxlength="30" :class="INPUT" data-test="plan-other-city" @change="f.setOther(($event.target as HTMLInputElement).value.trim())" />
          <datalist id="plan-cities"><option v-for="c in cities" :key="c" :value="c" /></datalist>
        </div>
        <p class="text-sm text-[#5F5A50]">{{ f.added.value.length ? `已經有 ${f.added.value.length} 個想去的地方，下一步可以再加。` : '這裡還沒有整理好的熱門景點，下一步用搜尋或貼清單加。' }}</p>
        <button v-if="d.other.name && !f.center.value" type="button" :class="BTN_SUB" data-test="plan-find-city" @click="f.search({ kind: 'city' })"><font-awesome-icon icon="fa-solid fa-magnifying-glass" />找出「{{ d.other.name }}」的位置</button>
      </section>

      <section :class="CARD" class="p-4 flex flex-col gap-3">
        <label class="flex items-center gap-3"><span class="flex-1 text-base font-bold">出發</span>
          <input v-model="date" type="date" class="!w-[170px]" :class="INPUT" data-test="plan-start-date" /></label>
        <div class="flex items-center gap-2.5 border-t border-[#F0EADB] pt-3">
          <div class="flex-1"><div class="text-lg font-bold" data-test="plan-days">{{ d.days }} 天</div><div class="text-sm text-[#5F5A50]">到 {{ f.date(d.days - 1) }} 星期{{ week(d.days - 1) }}</div></div>
          <button type="button" :class="BTN_ROUND" aria-label="少一天" :disabled="d.days <= 1" data-test="plan-day-less" @click="d.days--">−</button>
          <button type="button" :class="BTN_ROUND" aria-label="多一天" :disabled="d.days >= MAX_PLAN_DAYS" data-test="plan-day-more" @click="d.days++">+</button>
        </div>
      </section>
      <p v-if="overNewYear(d.startDate, d.days)" class="rounded-2xl bg-[#FAF0D2] text-[#5C4500] px-4 py-3 text-sm font-semibold" data-test="plan-new-year">碰到年底年初，很多博物館和店會休息，出發前逐一確認。</p>

      <section :class="CARD" class="px-4 py-1">
        <div v-for="(x, i) in flights" :key="x.key" class="flex items-center gap-2 py-2.5" :class="i ? 'border-t border-[#F0EADB]' : ''">
          <div class="flex-1 min-w-0"><div class="text-base font-bold">{{ x.name }}</div><div class="text-sm text-[#5F5A50]">{{ d[x.key] === null ? '還沒訂，先當整天可以玩' : x.note }}</div></div>
          <template v-if="d[x.key] !== null">
            <TimeInput :modelValue="stringifyTime(d[x.key]!)" :aria-label="`${x.name}${x.note}時間`" class="!w-[148px]" :class="INPUT" :data-test="`plan-${x.key}`" @update:modelValue="setTime(x.key, $event)" />
            <button type="button" :class="BTN_SUB" @click="d[x.key] = null">清掉</button>
          </template>
          <button v-else type="button" :class="BTN_SUB" :data-test="`plan-${x.key}-fill`" @click="d[x.key] = x.start">填時間</button>
        </div>
        <div class="border-t border-[#F0EADB] py-2.5 flex flex-col gap-2">
          <label class="text-base font-bold" for="plan-hotel">住宿</label>
          <div class="flex gap-2">
            <input id="plan-hotel" :value="d.hotel.name" placeholder="還沒訂可以先空著" maxlength="60" :class="INPUT" data-test="plan-hotel" @change="setHotel(($event.target as HTMLInputElement).value.trim())" />
            <button v-if="d.hotel.name" type="button" :class="BTN_SUB" class="h-12 shrink-0" data-test="plan-hotel-find" @click="f.search({ kind: 'hotel' })">{{ d.hotel.lat == null ? '找位置' : '換位置' }}</button>
          </div>
          <p class="text-sm text-[#5F5A50]">每天從{{ d.hotel.lat != null ? '這裡' : `「${f.homeName.value}」` }}出發{{ d.hotel.name && d.hotel.lat == null ? '，找到飯店位置會更準' : '' }}</p>
        </div>
      </section>
    </div>

    <div class="flex flex-col gap-4 min-w-0" :class="wide && !portrait ? 'min-h-0' : ''">
      <section :class="wide ? `${CARD} p-5` : ''">
        <h2 class="text-base md:text-lg font-bold mb-2">每天能玩多久</h2>
        <div v-if="wide" class="relative h-[22px] ml-[88px] mr-[84px] text-[13px] text-[#6E695F]" aria-hidden="true"><span v-for="t in AXIS" :key="t" class="absolute" :style="{ left: `${pos(t * 60)}%` }">{{ t }}:00</span></div>
        <div v-for="x in hours" :key="x.i" class="grid items-center" :class="wide ? 'grid-cols-[76px_1fr_72px] gap-3 py-1.5 border-t border-[#F0EADB]' : 'grid-cols-[52px_1fr_auto] gap-2.5 bg-[#F6F3EA] rounded-[14px] px-3.5 py-2.5 mb-2'" data-test="plan-hours">
          <div class="leading-tight"><span class="font-black">{{ f.date(x.i) }}</span><span v-if="wide" class="block text-[13px] text-[#6E695F]">星期{{ week(x.i) }}</span></div>
          <div v-if="wide" class="relative h-9 rounded-[10px] bg-[#F6F3EA]">
            <div class="absolute inset-y-0 rounded-[10px] flex items-center justify-center text-[13px] font-bold whitespace-nowrap" :class="x.off ? 'inset-x-0 text-[#5F5A50]' : 'text-white'" :style="x.off ? {} : { background: dayColor(x.i), left: `${pos(x.a)}%`, width: `${pos(x.b) - pos(x.a)}%` }">{{ x.text }}</div>
          </div>
          <span v-else class="text-sm">{{ x.text }}</span>
          <span class="text-sm font-bold text-right">{{ x.off ? '不排' : spanText(x.b - x.a) }}</span>
        </div>
      </section>
      <PlanMap v-if="wide && pins.length" :pins="pins" apei="home" label="出發的地方" class="rounded-[22px]" :class="portrait ? 'h-[250px]' : 'flex-1 min-h-[260px]'" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import TimeInput from '../common/TimeInput.vue'
import { CITIES } from '../../data/cities'
import { DESTINATION_PRESETS } from '../../data/destinations'
import { SPOT_CITIES } from '../../data/spots'
import { openOrderImportFor } from '../../composables/useOrderImport'
import type { OrderDraft } from '../../utils/orders'
import { clock, MAX_PLAN_DAYS, MIN_DAY, overNewYear, spanText, WEEK, weekdayOf } from '../../utils/stepPlan'
import { parseTime, stringifyTime } from '../../utils/time'
import { BTN_ROUND, BTN_SUB, CARD, chip, dayColor, INPUT, usePlanFlow } from './planFlow'
import type { MapPin } from './PlanMap.vue'

const PlanMap = defineAsyncComponent(() => import('./PlanMap.vue'))
const f = usePlanFlow()
const { d } = f
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const week = (i: number) => WEEK[weekdayOf(d.startDate, i)]
const cities = computed(() => CITIES.filter(c => c[1] === d.other.country).map(c => c[0]))
/** 日期欄清空時保留原本的，後面都要靠它算 */
const date = computed({ get: () => d.startDate, set: v => { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) d.startDate = v } })
const flights = [{ key: 'arr', name: '去程', note: '抵達', start: 690 }, { key: 'dep', name: '回程', note: '起飛', start: 900 }] as const
const setTime = (key: 'arr' | 'dep', v?: string) => { if (v) d[key] = parseTime(v) }
const setHotel = (name: string) => { if (name !== d.hotel.name) d.hotel = { name } }

const md = (iso: string) => iso.slice(5).split('-').map(Number).join('/')
const orderName = (o: OrderDraft) => o.kind === 'flight' ? [o.flightNo, [o.from, o.to].filter(Boolean).join(' → ')].filter(Boolean).join('　') : o.title
const orderWhen = (o: OrderDraft) => o.kind === 'stay' ? `${md(o.date)} 到 ${md(o.endDate)}` : `${md(o.date)} ${o.time}`.trim()

const AXIS = [8, 11, 14, 17, 20]
const pos = (m: number) => (m / 60 - 8) / 14 * 100
const hours = computed(() => f.plan.value.D.map(i => {
  const [a, b] = f.plan.value.win(i), off = b - a < MIN_DAY
  return { i, a, b, off, text: !off ? `${clock(a)} 到 ${clock(b)}` : i ? '直接去機場' : '先到飯店休息' }
}))
const pins = computed<MapPin[]>(() => (f.home.value ? [{ ...f.home.value, id: 'home', text: f.homeName.value, color: '#5B3E99', home: true }] : []))
</script>
