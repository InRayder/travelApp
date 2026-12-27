<template>
  <!-- 出發前收行李：剩越多件，箱子蓋得越高；全部勾完就關起來。left / total 是下面清單的件數 -->
  <div ref="el" class="ap-scene" :class="{ 'ap-rest': !awake }" aria-hidden="true">
    <svg viewBox="0 -14 358 346" preserveAspectRatio="xMidYMax meet" class="block w-full h-full overflow-visible">
      <path d="M-700 296h1758v60H-700z" fill="#C98F3C" /><path d="M-700 296h1758" stroke="#A87125" stroke-width="4" />
      <path d="M286 40h72v90h-72z" fill="#CFE6EE" /><path d="M286 40h72v90h-72zM322 40v90M286 86h72" fill="none" stroke="#FFFDF6" stroke-width="6" />
      <g class="move" :style="{ transform: `scaleY(${open ? .45 + open * .27 : 0})`, transformOrigin: '178px 242px' }">
        <path d="M66 244c-14-14-4-32 14-30 4-14 30-14 34 0 16-10 34-6 38 6 12-12 38-12 44 2 14-12 38-8 42 6 18-8 38 0 34 16z" fill="#E58AA0" /><path d="M118 244c-4-20 8-34 24-30 10-6 26-2 30 10l4 20z" fill="#5B84B1" /><path d="M206 244c0-18 14-28 28-22 16-4 26 8 24 22z" fill="#8FA177" /><path d="M60 240c-16 0-24 10-22 22l16 2 10-18zM296 238c14 2 20 12 16 24l-14-2-8-16z" fill="#E58AA0" />
      </g>
      <rect x="56" y="242" width="246" height="60" rx="14" fill="#2F6E9E" /><path d="M56 262h246" stroke="#235A85" stroke-width="5" /><path d="M96 244v56M262 244v56" stroke="#7B4A3A" stroke-width="12" />
      <circle cx="80" cy="304" r="8" fill="#2E2C29" /><circle cx="278" cy="304" r="8" fill="#2E2C29" />
      <g class="move" :style="{ transform: `translateY(${-open * 9}px) rotate(${-open * .5}deg)` }">
        <path d="M70 196h218a14 14 0 0 1 14 14v32H56v-32a14 14 0 0 1 14-14z" fill="#3A80B3" /><path d="M96 196v46M262 196v46" stroke="#7B4A3A" stroke-width="12" /><path d="M160 242h38v8a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6z" fill="#E6B422" />
        <g transform="translate(130 220) rotate(-8)"><rect x="-22" y="-12" width="44" height="24" rx="4" fill="#FFFDF6" /><path d="M-14 4l10-10 7 6 5-4 6 8z" fill="#8FA177" /></g>
        <g transform="translate(92 56) scale(.84)">
          <g v-if="open" class="ap-push" style="transform-origin: 95px 176px"><g v-html="dress(AP_SQUASH)"></g><path d="M40 60c-6 6-8 12-4 16 5 3 9-3 4-16zM32 30c-4 5-6 9-3 12 4 2 7-2 3-12z" fill="#7FB2D6" /></g>
          <g v-else v-html="dress(AP_SITTING)"></g>
        </g>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { AP_SITTING, AP_SQUASH } from './apei'
import { useHomeApei } from '../../composables/useHomeApei'
import { useOnScreen } from '../../composables/useOnScreen'
import './mascot.css'

const { dress } = useHomeApei()
const props = defineProps<{ left: number; total: number }>()
const el = ref<HTMLElement | null>(null)
const awake = useOnScreen(el)
/** 蓋子抬多高：0 關好，4 最高。還有東西沒收就至少留一條縫 */
const open = computed(() => (props.left > 0 ? Math.max(.6, 4 * props.left / Math.max(1, props.total)) : 0))
</script>

<style scoped>
.move { transition: transform .5s cubic-bezier(.3, 1.7, .5, 1); }
</style>
