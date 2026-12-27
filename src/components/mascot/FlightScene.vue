<template>
  <!-- 等 AI 排行程：阿琵飛去探路；排好了就落地歡呼 -->
  <!-- full：鋪滿整個寬度，兩邊也畫滿（全版面等待用） -->
  <div ref="el" class="ap-scene" :class="{ 'ap-rest': !awake, landed: !busy, 'overflow-hidden': full }" aria-hidden="true">
    <svg viewBox="0 0 390 220" preserveAspectRatio="xMidYMax meet" class="block w-full" :class="full ? 'h-[clamp(200px,42vh,380px)] overflow-visible' : 'h-auto'">
      <circle cx="330" cy="44" r="28" fill="#F6CF57" />
      <g class="ap-drift" style="--p: -400px; animation-duration: 14s"><path v-for="(c, i) in clouds" :key="i" :transform="c" :d="CLOUD" fill="#fff" /></g>
      <g class="ap-drift ground" style="--p: -200px; animation-duration: 16s"><path v-for="i in hills" :key="i" :d="`M${i * 200 - 260} 150c60-70 120-70 200 0z`" fill="#9CC3A0" /></g>
      <path :d="`M${x0} 150h${w}v70h${-w}z`" fill="#7FA56C" />
      <g class="ap-drift ground" style="--p: -1200px; animation-duration: 34s"><g v-for="x in lands" :key="x" :transform="`translate(${x} 0)`" v-html="land"></g></g>
      <path :d="`M${x0} 200h${w}`" stroke="#F4ECD2" stroke-width="22" />
      <path class="ap-road ground" :d="`M${x0} 200h${w}`" stroke="#C9A64A" stroke-width="4" stroke-dasharray="14 10" />
      <g v-if="busy" transform="translate(126 2) scale(.6) rotate(6 110 110)"><g class="ap-lift" v-html="dress(AP_FLYING)"></g></g>
      <g v-else transform="translate(124 62) scale(.68)" v-html="dress(AP_CHEER)"></g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AP_CHEER, AP_FLYING } from './apei'
import { ICON_ARTS } from '../../data/placeIcons'
import { useHomeApei } from '../../composables/useHomeApei'
import { useOnScreen } from '../../composables/useOnScreen'
import './mascot.css'

const { dress } = useHomeApei()
const props = defineProps<{ busy: boolean; full?: boolean }>()
const el = ref<HTMLElement | null>(null)
const awake = useOnScreen(el)

const CLOUD = 'M10 40a16 16 0 0 1 4-31 24 24 0 0 1 44-2 18 18 0 0 1 28 14 10 10 0 0 1-2 19z'
const x0 = props.full ? -1200 : 0, w = props.full ? 2790 : 390
const hills = props.full ? Array.from({ length: 16 }, (_, i) => i - 5) : 6
const lands = props.full ? [-1200, 0, 1200, 2400] : [0, 1200]
const clouds = (props.full ? [-1200, -800, -400, 0, 400, 800, 1200, 1600] : [0, 400]).flatMap(x => [`translate(${x + 20} 20) scale(.7)`, `translate(${x + 215} 62) scale(.5)`, `translate(${x + 290} 14) scale(.55)`])
/** 路邊的地標，和圖鑑、手札貼紙同一套圖 */
const land = ['castle', 'shrine', 'onsen', 'port', 'view', 'oldtown', 'light', 'nature']
  .map((k, i) => `<svg x="${i * 150 + 20}" y="${i % 2 ? 108 : 98}" width="84" height="84" viewBox="0 0 48 48">${ICON_ARTS.find(a => a.k === k)?.svg || ''}</svg>`).join('')
</script>

<style scoped>
/* 落地後路和地標停住，只剩雲在飄 */
.landed .ground { animation-play-state: paused; }
</style>
