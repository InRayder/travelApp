<template>
  <!-- 日本地圖：去過的都道府縣塗上顏色 -->
  <section class="rounded-[18px] bg-white border border-[#EDE6D3] p-4" data-test="japan-map">
    <p v-if="failed" class="py-8 text-center text-sm text-[#6E695F]">地圖載不到，有網路時再打開一次。</p>
    <p v-else-if="!map" class="py-8 text-center text-sm text-[#6E695F]">地圖載入中…</p>
    <template v-else>
      <div class="md:grid md:grid-cols-[minmax(0,1fr)_200px] md:gap-5">
        <div>
          <svg :viewBox="`0 0 ${W} ${H}`" class="block w-full max-w-[440px] mx-auto" role="img" :aria-label="`日本地圖，去過 ${visited.length} 個都道府縣`">
            <path v-for="s in shapes" :key="s.c" :d="s.d" :fill="picked === s.c ? '#C77F12' : first.has(s.c) ? '#3E8E63' : '#E0D7C0'" stroke="#fff" stroke-width=".9" stroke-linejoin="round" class="cursor-pointer" @click="picked = picked === s.c ? 0 : s.c"><title>{{ s.n }}</title></path>
            <path :d="INSET" fill="none" stroke="#CFC7B3" stroke-width="1.5" stroke-dasharray="4 4" />
          </svg>
          <p class="mt-2 min-h-5 text-center text-sm" aria-live="polite" data-test="japan-picked">{{ pickedText }}</p>
        </div>
        <div>
          <h3 class="text-sm font-black">去過的地方 <span class="font-normal text-[#6E695F]">{{ visited.length }} / 47</span></h3>
          <p v-if="!visited.length" class="mt-1 text-sm text-[#6E695F]">去日本玩過，那個縣就會塗上顏色。</p>
          <ul class="mt-2 flex flex-wrap md:flex-col gap-1.5">
            <li v-for="v in visited" :key="v.c"><button type="button" class="min-h-11 px-3 rounded-xl text-sm font-bold text-left" :class="picked === v.c ? 'bg-[#C77F12] text-white' : 'bg-[#E4F0E8] text-[#234F38]'" :aria-pressed="picked === v.c" @click="picked = picked === v.c ? 0 : v.c">{{ v.n }}</button></li>
          </ul>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { prefectureOf, type Prefecture } from '../../utils/collection'

const props = defineProps<{ points: { lat: number; lng: number; date: string }[] }>()
const map = shallowRef<Prefecture[] | null>(null), failed = ref(false), picked = ref(0)
import('../../data/japanMap.json').then(m => { map.value = m.default as Prefecture[] }).catch(() => { failed.value = true })

// 沖繩太遠又小，放大移到左上角的框裡
const S = 24, K = .8, LEFT = 128.4, TOP = 45.7
const W = Math.round((146.1 - LEFT) * K * S), H = Math.round((TOP - 27.6) * S)
const xy = (c: number, lng: number, lat: number) => (c === 47 ? [8 + (lng - 122.9) * K * S * 1.6, 8 + (27.2 - lat) * S * 1.6] : [(lng - LEFT) * K * S, (TOP - lat) * S])
const INSET = 'M4 140H186V6'
const shapes = computed(() => (map.value || []).map(f => ({
  c: f.c, n: f.n,
  d: f.p.map(r => { let s = ''; for (let i = 0; i < r.length; i += 2) { const [x, y] = xy(f.c, r[i], r[i + 1]); s += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` } return `${s}Z` }).join(''),
})))
/** 都道府縣 → 第一次去的日期 */
const first = computed(() => {
  const out = new Map<number, string>()
  for (const p of props.points) {
    const c = map.value && prefectureOf(p.lat, p.lng, map.value)
    if (c && (!out.has(c) || p.date < out.get(c)!)) out.set(c, p.date)
  }
  return out
})
const visited = computed(() => (map.value || []).filter(f => first.value.has(f.c)))
const pickedText = computed(() => {
  const f = map.value?.find(x => x.c === picked.value), d = f && first.value.get(f.c)
  return !f ? '點一個縣看看' : d ? `${f.n}：${Number(d.slice(0, 4))}/${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} 第一次去` : `${f.n}：還沒去過`
})
</script>
