<template>
  <!-- 圖鑑：去過的地點和美食類型、成就、城市、三國地圖，還沒拿到的先淡淡地擺著 -->
  <div class="flex flex-col gap-4" data-test="collection" :data-tour-wait="store.tour && loading ? '' : undefined">
    <div v-if="sample" class="rounded-2xl bg-[#FFF4D2] border border-[#EBD48F] pl-4 pr-2 py-2 flex items-center gap-2" data-test="collection-sample">
      <p class="flex-1 text-sm">這是範例：九州 6 天走完之後的圖鑑。</p>
      <button type="button" class="shrink-0 h-11 px-3 rounded-xl text-sm font-bold" @click="sampleFacts = null">看我的</button>
    </div>

    <section v-else-if="!data.stickers.length" class="rounded-[18px] pp-card px-5 py-6 text-center" data-test="collection-empty">
      <div class="flex justify-center -space-x-3" aria-hidden="true"><StickerArt v-for="s in TEASE" :key="s.id" :info="s" class="w-20" /></div>
      <h2 class="mt-3 font-bold">還沒開始收集</h2>
      <p class="mt-1 text-sm pp-muted">旅途中去了神社、吃了拉麵、到了新的城市，就會拿到貼紙。以前走過的行程會自動補上。</p>
      <button type="button" class="mt-4 h-11 px-5 rounded-xl pp-dark text-sm font-bold" data-test="collection-example" @click="showSample">先看範例圖鑑</button>
    </section>

    <section class="grid grid-cols-4 gap-2" data-test="collection-totals">
      <div v-for="t in totals" :key="t.label" class="rounded-2xl pp-card px-2.5 py-3">
        <div class="text-[22px] font-black leading-none tabular-nums">{{ t.value }}<small v-if="t.of" class="text-xs font-bold pp-muted"> / {{ t.of }}</small></div>
        <div class="mt-1 text-xs pp-muted whitespace-nowrap">{{ t.label }}</div>
      </div>
    </section>

    <RouterLink v-if="!sample" to="/wardrobe" class="rounded-[18px] pp-card p-2.5 pr-4 flex items-center gap-3" data-test="collection-wardrobe">
      <span class="w-[72px] h-[72px] shrink-0 rounded-xl overflow-hidden bg-[#CFE0CF]"><LookCard :on="wearing.on" :bg="wearing.bg" class="w-full" /></span>
      <span class="flex-1 min-w-0"><b class="block">阿琵的衣櫃<i v-if="newGear.size" class="ml-1.5 px-1.5 rounded-full bg-[#C23B3B] text-white text-xs leading-5 not-italic align-middle inline-block">{{ newGear.size }} 樣新的</i></b>
        <span class="block text-sm pp-muted">裝扮和背景 {{ owned.size }} / {{ GEAR_TOTAL }}<template v-if="points">，有 {{ points }} 點可以換衣服</template></span></span>
      <font-awesome-icon icon="fa-solid fa-chevron-right" class="shrink-0 pp-muted" />
    </RouterLink>

    <section v-if="close.length" class="rounded-[18px] pp-card px-4 py-3 flex flex-col gap-1" data-tour="almost" data-test="collection-almost">
      <h2 class="text-sm font-black">快拿到了</h2>
      <button v-for="a in close" :key="a.id" type="button" class="min-h-14 flex items-center gap-3 text-left" @click="opened = `ach:${a.id}`">
        <StickerArt :info="infoOf(a)" off class="w-12 shrink-0" />
        <span class="flex-1 min-w-0"><span class="block text-sm font-bold">{{ a.name }}</span>
          <span class="mt-1 block h-2 rounded-full bg-[#EDE6D3] overflow-hidden"><span class="block h-full bg-[#E6B422]" :style="{ width: `${a.have! / a.goal! * 100}%` }"></span></span></span>
        <span class="shrink-0 text-sm pp-muted">{{ left(a) }}</span>
      </button>
    </section>

    <div class="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1" role="tablist" aria-label="圖鑑分類">
      <button v-for="s in sections" :key="s.id" type="button" role="tab" :aria-selected="section === s.id" class="shrink-0 h-11 px-4 rounded-full text-sm font-bold" :class="section === s.id ? 'pp-dark' : 'pp-card'" :data-tour="`co-${s.id}`" :data-test="`collection-${s.id}`" @click="section = s.id">{{ s.label }}</button>
    </div>

    <div v-if="types" class="book" :class="{ four: section === 'food' }">
      <button v-for="k in types" :key="k.id" type="button" class="cell" :data-tour="k === firstGot ? 'sticker' : undefined" :data-test="`card-${k.id}`" @click="opened = k.id">
        <i v-if="k.all.some(isNew)" class="new">新</i>
        <StickerArt :info="k.sticker || blank(k.id)" :off="!k.sticker" />
        <b>{{ k.name }}</b><span>{{ k.all.length ? `${k.all.length} ${unitOf(k.id)}` : NOT_YET[section as 'kind' | 'food'] }}</span>
      </button>
    </div>

    <template v-else-if="section === 'ach'">
      <TripCompanions :trips="sample ? [] : finishedTrips" @pick="setCompanion" />
      <section v-for="(g, n) in achGroups" :key="g.name" :data-tour="n ? undefined : 'ach'">
        <h2 class="mb-2 font-bold">{{ g.name }} <span class="font-normal text-sm pp-muted">{{ g.got }} / {{ g.items.length }}</span></h2>
        <div class="book six">
          <button v-for="a in g.items" :key="a.id" type="button" class="cell" :data-test="`ach-card-${a.id}`" @click="opened = `ach:${a.id}`">
            <i v-if="isNew(a.sticker)" class="new">新</i>
            <StickerArt :info="a.sticker || infoOf(a)" :off="!a.sticker" />
            <b class="sr-only">{{ a.name }}</b><span v-if="a.sticker || a.goal" class="font-bold">{{ !a.sticker ? left(a) : a.times > 1 ? `達成 ${a.times} 次` : day(a.sticker.date) }}</span>
            <span data-test="ach-cond">{{ a.cond }}</span>
          </button>
        </div>
      </section>
    </template>

    <template v-else-if="section === 'city'">
      <div v-if="data.cities.length" class="book">
        <button v-for="c in cities" :key="c.id" type="button" class="cell" data-test="city-card" @click="opened = c.id">
          <i v-if="isNew(c.sticker)" class="new">新</i>
          <StickerArt :info="c.sticker" />
          <b class="sr-only">{{ c.name }}</b><span>{{ COUNTRY_NAMES[c.country] || '' }}・待過 {{ c.days }} 天</span>
          <span v-if="cityModel(c.name)" class="font-bold" data-test="city-has-model"><font-awesome-icon icon="fa-solid fa-cube" /> 有模型</span>
        </button>
      </div>
      <p v-else-if="!regions.length" class="rounded-[18px] pp-card px-5 py-8 text-center text-sm pp-muted">第一次去一座城市，就會拿到那座城市的貼紙。</p>
      <section v-if="regions.length" data-test="regions">
        <h2 class="font-bold">縣市 <span class="font-normal text-sm pp-muted">{{ regions.length }} 個</span></h2>
        <p class="mb-2 text-sm pp-muted">去了沒有城市貼紙的地方，拿到的是那個縣市的貼紙。</p>
        <div class="book">
          <button v-for="c in regions" :key="c.id" type="button" class="cell" data-test="region-card" @click="opened = c.id">
            <i v-if="isNew(c.sticker)" class="new">新</i>
            <StickerArt :info="c.sticker" />
            <b class="sr-only">{{ c.name }}</b><span>{{ COUNTRY_NAMES[c.country] || '' }}・待過 {{ c.days }} 天</span>
          </button>
        </div>
      </section>
      <section data-test="city-models-left">
        <h2 class="font-bold">還沒去的城市模型 <span class="font-normal text-sm pp-muted">{{ modelsGot }} / {{ modelsAll }}</span></h2>
        <p class="text-sm pp-muted">去一次就拿到，點貼紙可以轉著看。</p>
        <template v-for="g in modelsLeft" :key="g.region">
          <h3 class="mt-4 mb-1 text-sm font-bold">{{ g.region }}</h3>
          <div class="book four">
            <button v-for="m in g.list" :key="m.id" type="button" class="cell" :aria-label="`${m.name}，還沒去過`" data-test="city-locked" @click="opened = m.id"><StickerArt :info="m" off /></button>
          </div>
        </template>
      </section>
    </template>

    <AwardWall v-else-if="section === 'film'" :films="data.films" :tickets="data.tickets" :longs="data.longs" :solos="data.solos" />

    <CountryMap v-else :key="sample ? 'sample' : 'mine'" :points="data.points" :start="lastCountry" :info="tripInfo" @open="emit('open', $event)" />

    <p v-if="!sample && collectionState.localOnly" class="text-xs pp-muted">目前只存在這台裝置，還沒同步到你的帳號。</p>
    <StickerSheet :card="card" @close="opened = ''" @pick="pick" />
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { BACKS, WEARS } from '../../data/wardrobe'
import { newGear, owned, points, wearing } from '../../services/wardrobe'
import { defineAsyncComponent, computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { ACHIEVEMENT_GROUPS } from '../../data/achievements'
import { COUNTRY_NAMES } from '../../data/cities'
import { CITY_MODELS, cityModel } from '../../data/cityModels'
import { allFacts, collection, collectionState, exampleFacts, EXAMPLE_TODAY, fillPastTrips, finishedTrips, markStickersSeen, newStickers, pickSticker, regionData, setCompanion } from '../../services/collection'
import { passportEntries } from '../../services/passport'
import { loadStamps, stampBox } from '../../services/stampBox'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import type { StickerInfo } from '../../utils/badge'
import { almost, buildCollection, type AchCard, type CityCard, type Companion, type Picks, type Sticker, type TripFacts } from '../../utils/collection'
import AwardWall from './AwardWall.vue'
import CountryMap from './CountryMap.vue'
import StickerArt from './StickerArt.vue'
import StickerSheet, { type StickerCard } from './StickerSheet.vue'
import TripCompanions from './TripCompanions.vue'

const SECTIONS = [{ id: 'kind', label: '地點' }, { id: 'food', label: '美食' }, { id: 'ach', label: '成就' }, { id: 'film', label: '海報' }, { id: 'city', label: '城市' }, { id: 'map', label: '地圖' }] as const
const TEASE: StickerInfo[] = [{ id: 'ach:ferry', name: '', date: '' }, { id: 'food:ramen', name: '一蘭拉麵', date: '' }, { id: 'city:jp:福岡', name: '福岡', date: '' }]
/** start：打開就先看這一張（抵達動畫的「看圖鑑」） */
const props = defineProps<{ start?: string }>()
const section = ref<typeof SECTIONS[number]['id']>(/^(city|region):/.test(props.start || '') ? 'city' : 'kind')

// 背景的圖比較大，圖鑑先出來再載入
const LookCard = defineAsyncComponent(() => import('../mascot/LookCard.vue'))
const GEAR_TOTAL = WEARS.length + BACKS.length
const sampleFacts = shallowRef<Record<string, TripFacts> | null>(null), samplePicks = ref<Picks>({})
const sample = computed(() => sampleFacts.value && buildCollection(sampleFacts.value, { today: EXAMPLE_TODAY, picks: samplePicks.value, regions: regionData.value }))
const data = computed(() => sample.value || collection.value)
/** 沒玩過祕密行動就沒有「海報」 */
const sections = computed(() => SECTIONS.filter(s => s.id !== 'film' || data.value.secret))
watch(sections, l => { if (!l.some(s => s.id === section.value)) section.value = 'kind' })
const store = useTripStore(), loading = ref(false)
async function showSample() {
  loading.value = true
  try { sampleFacts.value = await exampleFacts() } catch (e) {
    console.warn('[collection] 範例載不到', e)
    useNotificationStore().add('範例載不到，有網路時再試一次', 'error')
  } finally { loading.value = false }
  // 載入途中導覽就結束了：回到自己的
  if (byTour && !store.tour) sampleFacts.value = null
}
// 「帶我走一圈」一律用範例介紹，走完換回自己的
let byTour = false
watch(() => store.tour, on => {
  byTour = !!on
  if (on) void showSample()
  else sampleFacts.value = null
}, { immediate: true })

const got = (l: { sticker: unknown }[]) => l.filter(x => x.sticker).length
const totals = computed(() => [
  { label: '地點', value: got(data.value.kinds), of: data.value.kinds.length },
  { label: '美食', value: got(data.value.foods), of: data.value.foods.length },
  { label: '成就', value: got(data.value.achievements), of: data.value.achievements.length },
  { label: data.value.countries.length > 1 ? `城市・${data.value.countries.length} 國` : '城市', value: data.value.cities.length },
])
const types = computed(() => (section.value === 'kind' ? data.value.kinds : section.value === 'food' ? data.value.foods : null))
const firstGot = computed(() => types.value?.find(k => k.sticker) || types.value?.[0])
const NOT_YET = { kind: '還沒去過', food: '還沒吃過' }
const unitOf = (id: string) => (id.startsWith('food:') ? '家' : '個')
const blank = (id: string): StickerInfo => ({ id, name: NOT_YET[id.split(':')[0] as 'kind' | 'food'], date: '' })
const lastCountry = computed(() => data.value.stickers.find(s => s.type === 'city' || s.type === 'region')?.id.split(':')[1])
const close = computed(() => almost(data.value).slice(0, 2))
const newestFirst = (l: CityCard[]) => [...l].sort((a, b) => b.sticker.date.localeCompare(a.sticker.date))
const cities = computed(() => newestFirst(data.value.cities)), regions = computed(() => newestFirst(data.value.regions))
/** 有模型、還沒去過的城市，照地區排 */
const modelsLeft = computed(() => {
  const been = new Set(data.value.cities.map(c => c.id))
  return Object.entries(CITY_MODELS).map(([region, l]) => ({ region, list: Object.keys(l).map((name): StickerInfo => ({ id: `city:${region === '台灣' ? 'tw' : 'jp'}:${name}`, name, date: '' })).filter(m => !been.has(m.id)) })).filter(g => g.list.length)
})
const modelsAll = Object.values(CITY_MODELS).reduce((n, l) => n + Object.keys(l).length, 0)
const modelsGot = computed(() => modelsAll - modelsLeft.value.reduce((n, g) => n + g.list.length, 0))
const achGroups = computed(() => ACHIEVEMENT_GROUPS.filter(g => !('secret' in g) || data.value.secret).map(g => {
  const items = g.items.map(i => data.value.achievements.find(a => a.id === i.id)!)
  return { name: g.name, items, got: got(items) }
}))
const infoOf = (a: AchCard): StickerInfo => ({ id: `ach:${a.id}`, name: a.name, date: '' })
const left = (a: AchCard) => `還差 ${Math.ceil(a.goal! - (a.have || 0)).toLocaleString()} ${a.unit}`
const day = (iso: string) => `${Number(iso.slice(0, 4))}/${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`

// 打開時沒看過的標「新」，離開後就算看過了
const isNew = (s: Sticker | null) => !!s && !sample.value && newStickers.value.has(s.key)
onBeforeUnmount(() => store.tour || markStickersSeen(collection.value.stickers.map(s => s.key)))
onMounted(() => {
  if (!stampBox.loaded) void loadStamps()
  void fillPastTrips()
})

// 地圖點一個縣市，列出去過的每一趟
const emit = defineEmits<{ open: [tripId: string] }>()
const list = useTripListStore()
const WHO: Partial<Record<Companion, string>> = { solo: '一個人', couple: '和另一半', family: '和家人', friends: '和朋友' }
const tripInfo = computed(() => Object.fromEntries(Object.entries(sampleFacts.value || allFacts.value).map(([id, f]) => [id, {
  cover: sample.value ? undefined : passportEntries.value[id]?.cover, who: f.with && WHO[f.with], open: !sample.value && list.trips.some(t => t.id === id),
}])))

const opened = ref(props.start || '')
watch(() => props.start, id => { if (id) { section.value = 'city'; opened.value = id } })
const card = computed((): StickerCard | null => {
  const id = opened.value, d = data.value
  const t = [...d.kinds, ...d.foods].find(x => x.id === id)
  if (t) {
    const food = id.startsWith('food:')
    return { id, title: t.name, how: food ? `吃一次${t.name}就拿到，貼紙上會寫店名和日期` : `去一次${t.name}就拿到，貼紙上會寫你去的地方和日期`, info: blank(id), sticker: t.sticker, all: t.all, count: t.all.length, countUnit: food ? '家' : '個地方' }
  }
  const c = d.cities.find(x => x.id === id)
  if (c) return { id, title: c.name, how: `第一次去${c.name}就拿到的城市貼紙`, info: c.sticker, sticker: c.sticker, model: cityModel(c.name) && c.name, places: c.places, count: c.days, countUnit: '天' }
  const m = modelsLeft.value.flatMap(g => g.list).find(x => x.id === id)
  if (m) return { id, title: m.name, how: `去一次${m.name}，就拿到貼紙和立體模型（${cityModel(m.name)}）`, info: m, sticker: null, count: 0, countUnit: '天' }
  const r = d.regions.find(x => x.id === id)
  if (r) return { id, title: r.name, how: `去${r.name}裡沒有城市貼紙的地方就拿到`, info: r.sticker, sticker: r.sticker, places: r.places, count: r.days, countUnit: '天' }
  const a = d.achievements.find(x => `ach:${x.id}` === id)
  return a ? { id, title: a.name, how: [a.cond, a.note].filter(Boolean).join('。'), info: infoOf(a), sticker: a.sticker, count: a.times, countUnit: '次', have: a.have, goal: a.goal, unit: a.unit } : null
})
function pick(key: string) {
  if (!sample.value) return pickSticker(key)
  const cut = key.indexOf('|')
  samplePicks.value = { ...samplePicks.value, [key.slice(0, cut)]: key.slice(cut + 1) }
}
</script>

<style scoped>
.book { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 8px; }
.cell { position: relative; align-self: start; padding: 2px 4px 4px; border-radius: 16px; text-align: center; line-height: 1.35; }
.cell b { display: block; margin-top: 4px; font-size: 14px; }
.cell > span:not(.sticker, .sr-only) { display: block; font-size: 12px; text-wrap: balance; }
.cell > span:last-child { color: var(--pp-muted); }
.cell:focus-visible { outline: 3px solid #2E7DD1; }
.new { position: absolute; z-index: 1; right: 6px; top: 0; padding: 0 7px; border-radius: 10px; background: #C23B3B; color: #fff; font: 700 12px/20px sans-serif; }
@media (min-width: 640px) { .book { grid-template-columns: repeat(5, minmax(0, 1fr)); } .book.four { grid-template-columns: repeat(4, minmax(0, 1fr)); } .book.six { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
</style>
