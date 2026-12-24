<template>
  <!-- 等 AI 排行程：阿琵飛去探路；排好了就落地歡呼 -->
  <div ref="el" class="ap-scene" :class="{ 'ap-rest': !awake, landed: !busy }" aria-hidden="true">
    <svg viewBox="0 0 390 220" class="block w-full h-auto">
      <circle cx="330" cy="44" r="28" fill="#F6CF57" />
      <g class="ap-drift" style="--p: -400px; animation-duration: 14s"><path v-for="(c, i) in CLOUDS" :key="i" :transform="c" :d="CLOUD" fill="#fff" /></g>
      <g class="ap-drift ground" style="--p: -200px; animation-duration: 16s"><path v-for="i in 6" :key="i" :d="`M${i * 200 - 260} 150c60-70 120-70 200 0z`" fill="#9CC3A0" /></g>
      <path d="M0 150h390v70H0z" fill="#7FA56C" />
      <g class="ap-drift ground" style="--p: -1200px; animation-duration: 34s"><g v-html="land"></g><g transform="translate(1200 0)" v-html="land"></g></g>
      <path d="M0 200h390" stroke="#F4ECD2" stroke-width="22" />
      <path class="ap-road ground" d="M0 200h390" stroke="#C9A64A" stroke-width="4" stroke-dasharray="14 10" />
      <g v-if="busy" transform="translate(126 2) scale(.6) rotate(6 110 110)"><g class="ap-lift" v-html="AP_FLYING"></g></g>
      <g v-else transform="translate(124 62) scale(.68)" v-html="AP_CHEER"></g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AP_CHEER, AP_FLYING } from './apei'
import { ICON_ARTS } from '../../data/placeIcons'
import { useOnScreen } from '../../composables/useOnScreen'
import './mascot.css'

defineProps<{ busy: boolean }>()
const el = ref<HTMLElement | null>(null)
const awake = useOnScreen(el)

const CLOUD = 'M10 40a16 16 0 0 1 4-31 24 24 0 0 1 44-2 18 18 0 0 1 28 14 10 10 0 0 1-2 19z'
const CLOUDS = [0, 400].flatMap(x => [`translate(${x + 20} 20) scale(.7)`, `translate(${x + 215} 62) scale(.5)`, `translate(${x + 290} 14) scale(.55)`])
/** 路邊的地標，和圖鑑、手札貼紙同一套圖 */
const land = ['castle', 'shrine', 'onsen', 'port', 'view', 'oldtown', 'light', 'nature']
  .map((k, i) => `<svg x="${i * 150 + 20}" y="${i % 2 ? 108 : 98}" width="84" height="84" viewBox="0 0 48 48">${ICON_ARTS.find(a => a.k === k)?.svg || ''}</svg>`).join('')
</script>

<style scoped>
/* 落地後路和地標停住，只剩雲在飄 */
.landed .ground { animation-play-state: paused; }
</style>
