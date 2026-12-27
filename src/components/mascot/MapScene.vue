<template>
  <!-- 開始排行程：阿琵把地圖打開了 -->
  <div ref="el" class="ap-scene" :class="{ 'ap-rest': !awake }" aria-hidden="true">
    <svg viewBox="-70 0 490 326" preserveAspectRatio="xMidYMax slice" class="block w-full h-full">
      <path d="M-900 420V286c300-14 700-26 900 0 80-22 270-22 350 0 260-26 600-14 900 0v134z" fill="#A9C48F" />
      <g transform="translate(36 250)"><path d="M0 46V-40" stroke="#7B4A3A" stroke-width="8" stroke-linecap="round" /><path d="M-26-46h48l12 11-12 11h-48z" fill="#E6B422" /><path d="M26-16h-42l-12 10 12 10h42z" fill="#8FA177" /></g>
      <path d="M292 298c-2-18 4-26 10-32M300 298c2-14 10-18 18-20M286 298c-4-10-10-14-16-14" stroke="#5C7A45" stroke-width="6" fill="none" stroke-linecap="round" />
      <g transform="translate(72 66) scale(1.12)">
        <g v-html="dress(AP_FOUND)"></g>
        <path d="M96 104l34 8 34-8 34 8v66l-34-8-34 8-34-8z" fill="#FFFDF6" /><path d="M130 112l34-8v66l-34 8z" fill="#F0E6CC" />
        <path d="M96 142c20-10 30 8 50-4s34 4 52-6v14c-18 10-32-6-52 6s-30-6-50 4z" fill="#A9D3DD" />
        <path d="M112 122c10 14 30 8 40 28 6 8 18 6 30 6" fill="none" stroke="#D64045" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round" />
        <path d="M182 160c-8-10-10-14-10-18a10 10 0 0 1 20 0c0 4-2 8-10 18z" fill="#D64045" /><circle cx="182" cy="142" r="3.5" fill="#FFFDF6" />
        <path d="M84 116c14-8 28-4 34 8 2 10-4 18-14 20-14 2-26-10-20-28z" fill="#E9E2D2" />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AP_FOUND } from './apei'
import { useHomeApei } from '../../composables/useHomeApei'
import { useOnScreen } from '../../composables/useOnScreen'
import './mascot.css'

const { dress } = useHomeApei()
const el = ref<HTMLElement | null>(null)
const awake = useOnScreen(el)
</script>
