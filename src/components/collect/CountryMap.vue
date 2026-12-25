<template>
  <!-- 台灣、日本、韓國地圖：去過的縣市塗上顏色 -->
  <section class="rounded-[18px] bg-white border border-[#EDE6D3] p-4" data-test="country-map">
    <div class="mb-3 mx-auto w-fit flex rounded-xl bg-[#F3EEE0] p-1" role="group" aria-label="選國家">
      <button v-for="m in MAPS" :key="m.id" type="button" class="h-11 px-5 rounded-lg text-sm font-bold" :class="country === m.id ? 'bg-white shadow-sm text-[#2E2C29]' : 'text-[#6E695F]'" :aria-pressed="country === m.id" :data-test="`map-${m.id}`" @click="show(m.id)">{{ m.name }}</button>
    </div>
    <p v-if="failed" class="py-8 text-center text-sm text-[#6E695F]">地圖載不到，有網路時再打開一次。</p>
    <p v-else-if="!map" class="py-8 text-center text-sm text-[#6E695F]">地圖載入中…</p>
    <div v-else class="md:grid md:grid-cols-[minmax(0,1fr)_200px] md:gap-5">
      <div>
        <svg :viewBox="`0 0 ${spec.w} ${spec.h}`" data-tour="map" class="scroll-mb-28 block w-full max-w-[440px] max-h-[70dvh] mx-auto" role="img" :aria-label="`${spec.name}地圖，去過 ${visited.length} 個${spec.unit}`">
          <path v-for="s in shapes" :key="s.c" :d="s.d" :fill="picked === s.c ? '#C77F12' : colorOf(s.c)" stroke="#fff" stroke-width=".9" stroke-linejoin="round" class="cursor-pointer" @click="toggle(s.c)"><title>{{ s.n }}</title></path>
          <template v-for="b in spec.insets" :key="b.c">
            <path :d="b.frame" fill="none" stroke="#CFC7B3" stroke-width="1.5" stroke-dasharray="4 4" />
            <text v-if="b.label" :x="b.label[1]" :y="b.label[2]" font-size="13" font-weight="700" fill="#6E695F" text-anchor="middle">{{ b.label[0] }}</text>
          </template>
        </svg>
        <div class="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-[#6E695F]" data-test="map-legend">
          <span v-for="(l, i) in LEVELS" :key="l" class="inline-flex items-center gap-1.5"><i class="w-3.5 h-3.5 rounded" :style="{ background: COLORS[i + 1] }"></i>{{ l }}</span>
        </div>
        <div class="mt-3" aria-live="polite">
          <p class="min-h-5 text-center text-sm" :class="{ 'font-bold': pickedTrips.length }" data-test="map-picked">{{ pickedText }}</p>
          <!-- 照片、旅伴、花費都在那趟的回顧裡，這裡只帶路 -->
          <ul v-if="pickedTrips.length" class="mt-2 rounded-2xl border border-[#EDE6D3] divide-y divide-[#F1EBDB]">
            <li v-for="t in pickedTrips" :key="t.id">
              <component :is="info?.[t.id]?.open ? 'button' : 'div'" :type="info?.[t.id]?.open ? 'button' : undefined" class="w-full min-h-14 px-3 py-2.5 flex items-center gap-3 text-left" data-test="map-trip" @click="info?.[t.id]?.open && emit('open', t.id)">
                <img v-if="info?.[t.id]?.cover" :src="info[t.id].cover" alt="" class="w-11 h-11 shrink-0 rounded-lg object-cover" />
                <span class="flex-1 min-w-0">
                  <span class="block text-sm font-bold truncate">{{ t.title }}</span>
                  <span class="block text-xs text-[#6E695F]">{{ dateText(t.date) }}<template v-if="info?.[t.id]?.who">・{{ info[t.id].who }}</template></span>
                  <span v-if="t.places.length" class="block text-xs text-[#6E695F] line-clamp-2">{{ t.places.slice(0, 3).join('、') }}{{ t.places.length > 3 ? `，共 ${t.places.length} 個地方` : '' }}</span>
                </span>
                <span v-if="info?.[t.id]?.open" class="shrink-0 text-xs font-bold text-[#8A6A06]">看回顧<font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-1" /></span>
              </component>
            </li>
          </ul>
        </div>
      </div>
      <div class="mt-4 md:mt-0">
        <h3 class="text-sm font-black">去過的地方 <span class="font-normal text-[#6E695F]">{{ visited.length }} / {{ map.length }}</span></h3>
        <p v-if="!visited.length" class="mt-1 text-sm text-[#6E695F]">去{{ spec.name }}玩過，那個{{ spec.unit }}就會塗上顏色。</p>
        <ul class="mt-2 flex flex-wrap md:flex-col gap-1.5">
          <li v-for="v in visited" :key="v.c"><button type="button" class="min-h-11 px-3 rounded-xl text-sm font-bold text-left" :class="picked === v.c ? 'bg-[#C77F12] text-white' : 'bg-[#E4F0E8] text-[#234F38]'" :aria-pressed="picked === v.c" @click="toggle(v.c)">{{ v.n }}<span v-if="trips.get(v.c)!.length > 1" class="ml-1.5 font-normal">{{ trips.get(v.c)!.length }} 趟</span></button></li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowReactive, watch } from 'vue'
import { drawOrder, tripsByRegion, visitLevel, type MapPoint, type Region } from '../../utils/collection'

interface Inset { /** 哪一個縣市 */ c: number; lng: number; lat: number; zoom: number; x: number; y: number; frame: string; label?: [string, number, number] }
interface MapSpec { id: 'tw' | 'jp' | 'kr'; name: string; unit: string; load: () => Promise<{ default: unknown }>; /** 左上角的經緯度 */ left: number; top: number; scale: number; k: number; w: number; h: number; insets: Inset[] }

const props = defineProps<{ points: MapPoint[]; /** 先看哪一國 */ start?: string; /** 每一趟：封面、和誰去、這台裝置打不打得開 */ info?: Record<string, { cover?: string; who?: string; open: boolean }> }>()
const emit = defineEmits<{ open: [tripId: string] }>()

// 太遠或太小的島，放大移到角落的框裡
const MAPS: MapSpec[] = [
  { id: 'tw', name: '台灣', unit: '縣市', load: () => import('../../data/taiwanMap.json'), left: 119.2, top: 25.42, scale: 130, k: .915, w: 342, h: 462, insets: [
    { c: 22, lng: 119.85, lat: 26.42, zoom: .95, x: 10, y: 14, frame: 'M4 4H94V104H4Z', label: ['馬祖', 49, 98] },
    { c: 21, lng: 118.2, lat: 24.55, zoom: 1.9, x: 104, y: 18, frame: 'M100 4H190V104H100Z', label: ['金門', 145, 98] },
  ] },
  { id: 'jp', name: '日本', unit: '縣', load: () => import('../../data/japanMap.json'), left: 128.4, top: 45.7, scale: 24, k: .8, w: 340, h: 434, insets: [{ c: 47, lng: 122.9, lat: 27.2, zoom: 1.6, x: 8, y: 8, frame: 'M4 140H186V6' }] },
  { id: 'kr', name: '韓國', unit: '地區', load: () => import('../../data/koreaMap.json'), left: 125.7, top: 38.7, scale: 78, k: .81, w: 340, h: 440, insets: [] },
]
const country = ref<MapSpec['id']>(MAPS.find(m => m.id === props.start)?.id || 'jp'), picked = ref(0), failed = ref(false)
const maps = shallowReactive<Partial<Record<MapSpec['id'], Region[]>>>({})
const spec = computed(() => MAPS.find(m => m.id === country.value)!), map = computed(() => maps[country.value])
const show = (id: MapSpec['id']) => { country.value = id; picked.value = 0 }
const toggle = (c: number) => { picked.value = picked.value === c ? 0 : c }
watch(spec, async s => {
  failed.value = false
  if (maps[s.id]) return
  try { maps[s.id] = (await s.load()).default as Region[] } catch { if (country.value === s.id) failed.value = true }
}, { immediate: true })

const shapes = computed(() => drawOrder(map.value || []).map(f => {
  const s = spec.value, box = s.insets.find(i => i.c === f.c)
  const xy = (lng: number, lat: number) => (box ? [box.x + (lng - box.lng) * s.k * s.scale * box.zoom, box.y + (box.lat - lat) * s.scale * box.zoom] : [(lng - s.left) * s.k * s.scale, (s.top - lat) * s.scale])
  return { c: f.c, n: f.n, d: f.p.map(r => { let d = ''; for (let i = 0; i < r.length; i += 2) { const [x, y] = xy(r[i], r[i + 1]); d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` } return `${d}Z` }).join('') }
}))
const COLORS = ['#E0D7C0', '#A9D3B4', '#6DB287', '#3B8A5E', '#1D5A3B'], LEVELS = ['去過 1 趟', '2 趟', '3～4 趟', '5 趟以上']
/** 縣市 → 去過的每一趟 */
const trips = computed(() => tripsByRegion(props.points, map.value || []))
const colorOf = (c: number) => COLORS[visitLevel(trips.value.get(c)?.length || 0)]
const visited = computed(() => (map.value || []).filter(f => trips.value.has(f.c)))
const dateText = (d: string) => `${Number(d.slice(0, 4))}/${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`
const pickedTrips = computed(() => trips.value.get(picked.value) || [])
const pickedText = computed(() => {
  const f = map.value?.find(x => x.c === picked.value), l = pickedTrips.value
  return !f ? `點一個${spec.value.unit}看看` : l.length ? `${f.n}：去過 ${l.length} 趟${l.length > 1 ? `，第一次是 ${dateText(l[l.length - 1].date)}` : ''}` : `${f.n}：還沒去過`
})
</script>
