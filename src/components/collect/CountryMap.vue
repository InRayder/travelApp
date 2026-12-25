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
          <path v-for="s in shapes" :key="s.c" :d="s.d" :fill="picked === s.c ? '#C77F12' : first.has(s.c) ? '#3E8E63' : '#E0D7C0'" stroke="#fff" stroke-width=".9" stroke-linejoin="round" class="cursor-pointer" @click="toggle(s.c)"><title>{{ s.n }}</title></path>
          <template v-for="b in spec.insets" :key="b.c">
            <path :d="b.frame" fill="none" stroke="#CFC7B3" stroke-width="1.5" stroke-dasharray="4 4" />
            <text v-if="b.label" :x="b.label[1]" :y="b.label[2]" font-size="13" font-weight="700" fill="#6E695F" text-anchor="middle">{{ b.label[0] }}</text>
          </template>
        </svg>
        <p class="mt-2 min-h-5 text-center text-sm" aria-live="polite" data-test="map-picked">{{ pickedText }}</p>
      </div>
      <div>
        <h3 class="text-sm font-black">去過的地方 <span class="font-normal text-[#6E695F]">{{ visited.length }} / {{ map.length }}</span></h3>
        <p v-if="!visited.length" class="mt-1 text-sm text-[#6E695F]">去{{ spec.name }}玩過，那個{{ spec.unit }}就會塗上顏色。</p>
        <ul class="mt-2 flex flex-wrap md:flex-col gap-1.5">
          <li v-for="v in visited" :key="v.c"><button type="button" class="min-h-11 px-3 rounded-xl text-sm font-bold text-left" :class="picked === v.c ? 'bg-[#C77F12] text-white' : 'bg-[#E4F0E8] text-[#234F38]'" :aria-pressed="picked === v.c" @click="toggle(v.c)">{{ v.n }}</button></li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowReactive, watch } from 'vue'
import { regionOf, type Region } from '../../utils/collection'

interface Inset { /** 哪一個縣市 */ c: number; lng: number; lat: number; zoom: number; x: number; y: number; frame: string; label?: [string, number, number] }
interface MapSpec { id: 'tw' | 'jp' | 'kr'; name: string; unit: string; load: () => Promise<{ default: unknown }>; /** 左上角的經緯度 */ left: number; top: number; scale: number; k: number; w: number; h: number; insets: Inset[] }

const props = defineProps<{ points: { lat: number; lng: number; date: string }[]; /** 先看哪一國 */ start?: string }>()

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

const shapes = computed(() => (map.value || []).map(f => {
  const s = spec.value, box = s.insets.find(i => i.c === f.c)
  const xy = (lng: number, lat: number) => (box ? [box.x + (lng - box.lng) * s.k * s.scale * box.zoom, box.y + (box.lat - lat) * s.scale * box.zoom] : [(lng - s.left) * s.k * s.scale, (s.top - lat) * s.scale])
  return { c: f.c, n: f.n, d: f.p.map(r => { let d = ''; for (let i = 0; i < r.length; i += 2) { const [x, y] = xy(r[i], r[i + 1]); d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` } return `${d}Z` }).join('') }
}))
/** 縣市 → 第一次去的日期 */
const first = computed(() => {
  const out = new Map<number, string>()
  for (const p of props.points) {
    const c = map.value && regionOf(p.lat, p.lng, map.value)
    if (c && (!out.has(c) || p.date < out.get(c)!)) out.set(c, p.date)
  }
  return out
})
const visited = computed(() => (map.value || []).filter(f => first.value.has(f.c)))
const pickedText = computed(() => {
  const f = map.value?.find(x => x.c === picked.value), d = f && first.value.get(f.c)
  return !f ? `點一個${spec.value.unit}看看` : d ? `${f.n}：${Number(d.slice(0, 4))}/${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} 第一次去` : `${f.n}：還沒去過`
})
</script>
