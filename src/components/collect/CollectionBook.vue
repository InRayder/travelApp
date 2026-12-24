<template>
  <!-- 圖鑑：去過的類型、成就、城市、都道府縣，還沒拿到的先淡淡地擺著 -->
  <div class="flex flex-col gap-4" data-test="collection">
    <div v-if="sample" class="rounded-2xl bg-[#FFF4D2] border border-[#EBD48F] pl-4 pr-2 py-2 flex items-center gap-2" data-test="collection-sample">
      <p class="flex-1 text-sm">這是範例：九州 5 天走完之後的圖鑑。</p>
      <button type="button" class="shrink-0 h-11 px-3 rounded-xl text-sm font-bold" @click="sample = null">看我的</button>
    </div>

    <section v-else-if="!data.stickers.length" class="rounded-[18px] pp-card px-5 py-6 text-center" data-test="collection-empty">
      <div class="flex justify-center -space-x-3" aria-hidden="true"><StickerArt v-for="s in TEASE" :key="s.id" :info="s" class="w-20" /></div>
      <h2 class="mt-3 font-bold">還沒開始收集</h2>
      <p class="mt-1 text-sm pp-muted">旅途中到了神社、水族館、新的城市，就會拿到貼紙。以前走過的行程會自動補上。</p>
      <button type="button" class="mt-4 h-11 px-5 rounded-xl pp-dark text-sm font-bold" data-test="collection-example" @click="showSample">先看範例圖鑑</button>
    </section>

    <section class="grid grid-cols-4 gap-2" data-test="collection-totals">
      <div v-for="t in totals" :key="t.label" class="rounded-2xl pp-card px-2.5 py-3">
        <div class="text-[22px] font-black leading-none tabular-nums">{{ t.value }}<small v-if="t.of" class="text-xs font-bold pp-muted"> / {{ t.of }}</small></div>
        <div class="mt-1 text-xs pp-muted whitespace-nowrap">{{ t.label }}</div>
      </div>
    </section>

    <section v-if="close.length" class="rounded-[18px] pp-card px-4 py-3 flex flex-col gap-1" data-test="collection-almost">
      <h2 class="text-sm font-black">快拿到了</h2>
      <button v-for="a in close" :key="a.id" type="button" class="min-h-14 flex items-center gap-3 text-left" @click="openAch(a)">
        <StickerArt :info="infoOf(a)" off class="w-12 shrink-0" />
        <span class="flex-1 min-w-0"><span class="block text-sm font-bold">{{ a.name }}</span>
          <span class="mt-1 block h-2 rounded-full bg-[#EDE6D3] overflow-hidden"><span class="block h-full bg-[#E6B422]" :style="{ width: `${a.have! / a.goal! * 100}%` }"></span></span></span>
        <span class="shrink-0 text-sm pp-muted">{{ left(a) }}</span>
      </button>
    </section>

    <div class="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1" role="tablist" aria-label="圖鑑分類">
      <button v-for="s in SECTIONS" :key="s.id" type="button" role="tab" :aria-selected="section === s.id" class="shrink-0 h-11 px-4 rounded-full text-sm font-bold" :class="section === s.id ? 'pp-dark' : 'pp-card'" :data-test="`collection-${s.id}`" @click="section = s.id">{{ s.label }}</button>
    </div>

    <div v-if="section === 'kind'" class="book">
      <button v-for="k in data.kinds" :key="k.id" type="button" class="cell" :data-test="`kind-card-${k.id}`" @click="openKind(k)">
        <i v-if="isNew(k.sticker)" class="new">新</i>
        <StickerArt :info="k.sticker || { id: `kind:${k.id}`, name: '還沒去過', date: '' }" :off="!k.sticker" />
        <b>{{ k.name }}</b><span>{{ k.places.length ? `${k.places.length} 個` : '還沒去過' }}</span>
      </button>
    </div>

    <template v-else-if="section === 'ach'">
      <section v-for="g in achGroups" :key="g.name">
        <h2 class="mb-2 font-bold">{{ g.name }} <span class="font-normal text-sm pp-muted">{{ g.got }} / {{ g.items.length }}</span></h2>
        <div class="book six">
          <button v-for="a in g.items" :key="a.id" type="button" class="cell" :data-test="`ach-card-${a.id}`" @click="openAch(a)">
            <i v-if="isNew(a.sticker)" class="new">新</i>
            <StickerArt :info="infoOf(a)" :off="!a.sticker" />
            <b class="sr-only">{{ a.name }}</b><span>{{ a.sticker ? day(a.sticker.date) : a.goal ? left(a) : a.cond }}</span>
          </button>
        </div>
      </section>
    </template>

    <template v-else-if="section === 'city'">
      <div v-if="data.cities.length" class="book">
        <button v-for="c in cities" :key="c.id" type="button" class="cell" data-test="city-card" @click="openCity(c)">
          <i v-if="isNew(c.sticker)" class="new">新</i>
          <StickerArt :info="c.sticker" />
          <b class="sr-only">{{ c.name }}</b><span>{{ COUNTRY_NAMES[c.country] || '' }}・待過 {{ c.days }} 天</span>
        </button>
      </div>
      <p v-else class="rounded-[18px] pp-card px-5 py-8 text-center text-sm pp-muted">第一次去一座城市，就會拿到那座城市的貼紙。</p>
    </template>

    <JapanMap v-else :points="data.points" />

    <p v-if="!sample && collectionState.localOnly" class="text-xs pp-muted">目前只存在這台裝置，還沒同步到你的帳號。</p>
    <StickerSheet :card="card" @close="card = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { ACHIEVEMENT_GROUPS } from '../../data/achievements'
import { COUNTRY_NAMES } from '../../data/cities'
import { collection, collectionState, exampleFacts, EXAMPLE_TODAY, fillPastTrips, markStickersSeen, newStickers } from '../../services/collection'
import { loadStamps, stampBox } from '../../services/stampBox'
import { useNotificationStore } from '../../stores/notification'
import type { StickerInfo } from '../../utils/badge'
import { almost, buildCollection, type AchCard, type CityCard, type Collection, type KindCard, type Sticker } from '../../utils/collection'
import JapanMap from './JapanMap.vue'
import StickerArt from './StickerArt.vue'
import StickerSheet, { type StickerCard } from './StickerSheet.vue'

const SECTIONS = [{ id: 'kind', label: '地點類型' }, { id: 'ach', label: '成就' }, { id: 'city', label: '城市' }, { id: 'japan', label: '日本地圖' }] as const
const TEASE: StickerInfo[] = [{ id: 'ach:ferry', name: '', date: '' }, { id: 'kind:shrine', name: '太宰府天滿宮', date: '' }, { id: 'city:jp:福岡', name: '福岡', date: '' }]
const section = ref<typeof SECTIONS[number]['id']>('kind')

const sample = shallowRef<Collection | null>(null)
const data = computed(() => sample.value || collection.value)
async function showSample() {
  try { sample.value = buildCollection(await exampleFacts(), { today: EXAMPLE_TODAY }) } catch (e) {
    console.warn('[collection] 範例載不到', e)
    useNotificationStore().add('範例載不到，有網路時再試一次', 'error')
  }
}

const got = (l: { sticker: unknown }[]) => l.filter(x => x.sticker).length
const totals = computed(() => [
  { label: '類型', value: got(data.value.kinds), of: data.value.kinds.length },
  { label: '成就', value: got(data.value.achievements), of: data.value.achievements.length },
  { label: '城市', value: data.value.cities.length },
  { label: '國家', value: data.value.countries.length },
])
const close = computed(() => almost(data.value).slice(0, 2))
const cities = computed(() => [...data.value.cities].sort((a, b) => b.sticker.date.localeCompare(a.sticker.date)))
const achGroups = computed(() => ACHIEVEMENT_GROUPS.map(g => {
  const items = g.items.map(i => data.value.achievements.find(a => a.id === i.id)!)
  return { name: g.name, items, got: got(items) }
}))
const infoOf = (a: AchCard): StickerInfo => ({ id: `ach:${a.id}`, name: a.name, date: '' })
const left = (a: AchCard) => `還差 ${Math.ceil(a.goal! - (a.have || 0)).toLocaleString()} ${a.unit}`
const day = (iso: string) => `${Number(iso.slice(0, 4))}/${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`

// 打開時沒看過的標「新」，離開後就算看過了
const isNew = (s: Sticker | null) => !!s && !sample.value && newStickers.value.has(s.id)
onBeforeUnmount(() => markStickersSeen(collection.value.stickers.map(s => s.id)))
onMounted(() => {
  if (!stampBox.loaded) void loadStamps()
  void fillPastTrips()
})

const card = shallowRef<StickerCard | null>(null)
const openKind = (k: KindCard) => { card.value = { title: k.name, how: k.sticker ? `第一次去${k.name}就拿到的收集限定貼紙` : `去一次${k.name}就拿到，貼紙上會寫你去的地方和日期`, info: k.sticker || { id: `kind:${k.id}`, name: '還沒去過', date: '' }, sticker: k.sticker, places: k.places } }
const openCity = (c: CityCard) => { card.value = { title: c.name, how: `第一次去${c.name}就拿到的城市貼紙`, info: c.sticker, sticker: c.sticker, places: c.places } }
const openAch = (a: AchCard) => { card.value = { title: a.name, how: [a.cond, a.note].filter(Boolean).join('。'), info: infoOf(a), sticker: a.sticker, places: [], have: a.have, goal: a.goal, unit: a.unit } }
</script>

<style scoped>
.book { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 8px; }
.cell { position: relative; padding: 2px 4px 4px; border-radius: 16px; text-align: center; line-height: 1.35; }
.cell b { display: block; margin-top: 4px; font-size: 14px; }
.cell > span:last-child { display: block; font-size: 12px; color: var(--pp-muted); text-wrap: balance; }
.cell:focus-visible { outline: 3px solid #2E7DD1; }
.new { position: absolute; z-index: 1; right: 6px; top: 0; padding: 0 7px; border-radius: 10px; background: #C23B3B; color: #fff; font: 700 12px/20px sans-serif; }
@media (min-width: 640px) { .book { grid-template-columns: repeat(5, minmax(0, 1fr)); } .book.six { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
</style>
