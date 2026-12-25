<template>
  <div class="grid gap-4 md:gap-6 md:h-full" :class="wide && !portrait ? 'grid-cols-[minmax(0,440px)_minmax(0,1fr)]' : ''">
    <form v-if="!picked" class="flex flex-col gap-3.5" @submit.prevent="run">
      <div>
        <label for="plan-q" class="block text-sm font-semibold mb-2">{{ { stop: '店名或景點名', hotel: '飯店名稱或地址', city: '城市名稱', list: '店名或景點名' }[target.kind] }}</label>
        <div class="flex gap-2">
          <input id="plan-q" v-model="q" :class="INPUT" class="!h-[52px] !rounded-2xl !border-2 !border-[#2E2C29]" enterkeyhint="search" maxlength="300" data-test="plan-q" />
          <button type="submit" :class="BTN_MAIN" class="!w-[92px] shrink-0" :disabled="!q.trim() || busy" data-test="plan-q-go"><font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-magnifying-glass'" :spin="busy" />搜尋</button>
        </div>
        <p class="mt-2 text-[13px] font-semibold text-[#5F5A50]" data-test="plan-source">搜尋來源：<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" class="underline">OpenStreetMap</a>，不是 Google 地圖，小店可能找不到。</p>
        <p class="mt-1 text-[13px] text-[#6E695F]">日文或英文名稱比較好找。也可以貼 Google 地圖的完整網址，或「33.59, 130.42」這種座標。</p>
      </div>
      <div v-if="results.length" class="flex flex-col gap-2.5" data-test="plan-results">
        <button v-for="(r, i) in results" :key="i" type="button" :class="CARD" class="w-full p-3.5 flex items-center gap-3 text-left" @click="choose(r)">
          <span class="w-11 h-11 shrink-0 rounded-[14px] bg-[#FAF0D2] text-[#7A5B00] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-location-dot" /></span>
          <span class="flex-1 min-w-0"><span class="block text-base font-bold leading-snug">{{ r.name }}</span><span class="block text-[13px] text-[#6E695F] line-clamp-2">{{ r.address }}</span></span>
          <span class="shrink-0 text-[12px] font-semibold text-[#6E695F]">{{ r.own ? 'App 裡已有' : 'OpenStreetMap' }}</span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[#8C8575]" />
        </button>
      </div>
      <section v-if="message" :class="CARD" class="p-4" role="status" data-test="plan-none">
        <h2 class="text-[17px] font-bold mb-1">{{ message.title }}</h2>
        <p class="text-sm text-[#5F5A50]">{{ message.text }}</p>
        <button v-if="target.kind === 'stop' && message.add" type="button" :class="BTN_SUB" class="mt-3 w-full" data-test="plan-add-anyway" @click="choose({ name: q.trim().slice(0, 60), address: '' })">先加「{{ q.trim().slice(0, 20) }}」，位置之後再補</button>
      </section>
    </form>

    <div v-else class="flex flex-col gap-3.5" data-test="plan-picked">
      <section :class="CARD" class="p-4 flex flex-col gap-3">
        <label class="block"><span class="block text-[13px] text-[#6E695F] mb-1">名稱</span><input v-model="picked.name" maxlength="60" :class="INPUT" /></label>
        <p v-if="picked.address" class="text-[15px]">{{ picked.address }}</p>
        <p class="text-sm font-semibold" :class="picked.lat != null ? 'text-[#46572F]' : 'text-[#7A5B00]'"><font-awesome-icon :icon="picked.lat != null ? 'fa-solid fa-check' : 'fa-solid fa-circle-info'" class="mr-1.5" />{{ picked.lat != null ? '位置定好了，地圖和交通都能用' : '還沒有位置，分天時要自己選放哪天' }}</p>
      </section>
      <template v-if="target.kind === 'stop'">
        <div role="group" aria-label="類型" class="flex gap-2"><button v-for="k in KINDS" :key="k.id" type="button" class="flex-1" :class="chip(kind === k.id)" :aria-pressed="kind === k.id" @click="kind = k.id">{{ k.name }}</button></div>
        <section :class="CARD" class="p-3.5 flex items-center gap-2"><span class="flex-1 font-bold">停留</span>
          <button type="button" :class="BTN_ROUND" aria-label="少 15 分" :disabled="min <= 15" @click="min -= 15">−</button><span class="w-[72px] text-center font-bold">{{ spanText(min) }}</span><button type="button" :class="BTN_ROUND" aria-label="多 15 分" @click="min += 15">+</button></section>
      </template>
      <button type="button" :class="BTN_MAIN" :disabled="!picked.name.trim()" data-test="plan-picked-ok" @click="save">{{ target.kind === 'stop' ? '加進想去的地方' : '就是這裡' }}</button>
      <button type="button" :class="BTN_SUB" class="!h-12" @click="picked = null">不是這裡，重新搜尋</button>
    </div>
    <PlanMap v-if="pins.length" :pins="pins" label="地點的位置" class="rounded-[20px] h-[220px] md:h-auto md:min-h-[260px]" @select="choose(results[Number($event)])" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { pointFromText, searchPlaces } from '../../services/placeSearch'
import { normName } from '../../utils/experience'
import { guessListKind } from '../../utils/listPaste'
import { spanText, type PlanStop } from '../../utils/stepPlan'
import { BTN_MAIN, BTN_ROUND, BTN_SUB, CARD, chip, INPUT, usePlanFlow } from './planFlow'
import type { MapPin } from './PlanMap.vue'

interface Hit { /** App 裡本來就有的，不是搜尋來的 */ own?: boolean; id?: string; name: string; address: string; lat?: number; lng?: number }
const PlanMap = defineAsyncComponent(() => import('./PlanMap.vue'))
const KINDS = [{ id: 'fun', name: '景點' }, { id: 'food', name: '吃' }, { id: 'shop', name: '逛街' }] as const
const f = usePlanFlow()
const { d } = f
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const target = f.searchFor.value
const q = ref(target.kind === 'list' ? target.name : target.kind === 'hotel' ? d.hotel.name : target.kind === 'city' ? d.other.name : '')
const busy = ref(false), results = ref<Hit[]>([]), picked = ref<Hit | null>(null)
const message = ref<{ title: string; text: string; add?: boolean } | null>(null)
const kind = ref<PlanStop['category']>('fun'), min = ref(60)
let ctl: AbortController | null = null
onBeforeUnmount(() => ctl?.abort())

async function run() {
  const text = q.value.trim()
  if (!text || busy.value) return
  results.value = []
  message.value = null
  const at = pointFromText(text)
  if (at) return choose({ name: placeName(text), address: '', ...at })
  if (/^https?:/i.test(text)) {
    message.value = { title: '這個連結讀不到位置', text: '分享用的短連結沒有寫座標。用瀏覽器打開它，等地圖出來後，複製上面的完整網址再貼一次。' }
    return
  }
  // App 裡就有的先列，不用上網
  const key = normName(text)
  const own: Hit[] = target.kind === 'stop' && key ? [...f.all.value, ...f.wishOnly.value].filter(x => [x.name, x.local].some(n => n && normName(n).includes(key)))
    .slice(0, 4).map(x => ({ own: true, id: x.id, name: x.name, address: x.local || f.areaName(x.area), lat: x.lat, lng: x.lng })) : []
  results.value = own
  busy.value = true
  ctl = new AbortController()
  try {
    const found = await searchPlaces(text, { country: f.country.value, near: target.kind === 'city' ? null : f.center.value, signal: ctl.signal })
    results.value = [...own, ...found]
    if (!results.value.length) message.value = { title: '找不到這個地點', text: '小店或新開的店可能查不到。換成日文名稱試試，或把 Google 地圖的完整網址貼過來。', add: true }
  } catch (e) {
    if (ctl?.signal.aborted) return
    console.warn('[plan] 搜尋地點失敗', e)
    message.value = { title: '現在搜尋不到', text: navigator.onLine === false ? '沒有網路，連上後再試一次。' : '搜尋服務沒有回應，等一下再試。', add: true }
  } finally {
    busy.value = false
  }
}
/** Google 地圖網址裡的店名 */
const placeName = (url: string) => {
  const m = /\/place\/([^/@]+)/.exec(url)
  try { return m ? decodeURIComponent(m[1]).replace(/\+/g, ' ').slice(0, 60) : target.kind === 'stop' ? '' : q.value === url ? '' : q.value } catch { return '' }
}
const choose = (r?: Hit) => {
  if (!r) return
  picked.value = { ...r, name: r.name || (target.kind === 'list' ? target.name : '') }
  const k = guessListKind(r.name)
  kind.value = k === 'food' || k === 'shop' ? k : 'fun'
  min.value = f.all.value.find(x => x.id === r.id)?.min || 60
}
watch(q, () => { message.value = null })

const save = () => {
  const x = picked.value!, name = x.name.trim(), at = x.lat != null ? { lat: x.lat, lng: x.lng } : {}
  if (target.kind === 'hotel') d.hotel = { name, ...at }
  else if (target.kind === 'city') f.setOther(name, d.other.country, x.lat != null ? { lat: x.lat, lng: x.lng! } : undefined)
  else if (target.kind === 'list') { if (x.lat != null) d.listPlaces[target.name] = { lat: x.lat, lng: x.lng! } }
  else {
    const have = f.all.value.some(s => s.id === x.id)
    if (have) { d.picks[x.id!] ||= 1; d.stay[x.id!] = min.value }
    else f.addStop({ id: x.id, name, ...at, category: kind.value, min: min.value, ...(kind.value === 'food' ? { eat: true } : {}) })
  }
  f.back()
  f.say(target.kind === 'stop' ? `加了「${name}」` : '位置記好了')
}
const pins = computed<MapPin[]>(() => (picked.value ? (picked.value.lat != null ? [{ id: 'x', lat: picked.value.lat, lng: picked.value.lng!, text: picked.value.name, color: '#D64045' }] : [])
  : results.value.flatMap((r, i) => (r.lat != null ? [{ id: String(i), lat: r.lat, lng: r.lng!, text: r.name, color: '#D64045', click: true }] : []))))
</script>
