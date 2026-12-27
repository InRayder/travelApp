<template>
  <!-- 空白的一天：阿琵把地圖拿反了，點一下幫忙轉正 -->
  <div class="flex flex-col items-center text-center">
    <button ref="el" type="button" class="ap-scene block w-[min(250px,24dvh)] rounded-3xl overflow-hidden bg-[#CFE6EE] focus-visible:outline-3 focus-visible:outline-[#2E2C29]"
      :class="{ 'ap-rest': !awake }" :aria-label="found ? '把地圖轉回去' : '幫阿琵把地圖轉過來'" data-test="empty-day-map" @click="found = !found">
      <svg aria-hidden="true" viewBox="0 36 350 280" class="block w-full h-auto">
        <path d="M0 286c80-22 270-22 350 0v60H0z" fill="#A9C48F" />
        <g transform="translate(36 250)"><path d="M0 46V-40" stroke="#7B4A3A" stroke-width="8" stroke-linecap="round" /><path d="M-26-46h48l12 11-12 11h-48z" fill="#E6B422" /><path d="M26-16h-42l-12 10 12 10h42z" fill="#8FA177" /></g>
        <path d="M292 298c-2-18 4-26 10-32M300 298c2-14 10-18 18-20M286 298c-4-10-10-14-16-14" stroke="#5C7A45" stroke-width="6" fill="none" stroke-linecap="round" />
        <g transform="translate(72 66) scale(1.12)">
          <g v-if="found"><g v-html="dress(AP_FOUND)"></g><path d="M168 20l-6-16M184 14V-4M200 20l8-15" stroke="#E6B422" stroke-width="6" stroke-linecap="round" /></g>
          <g v-else><g class="ap-sway" style="transform-origin: 181px 36px"><path d="M170 6c0-14 22-14 22 0 0 9-11 9-11 19M181 36v1" fill="none" stroke="#2E2C29" stroke-width="6.5" stroke-linecap="round" /></g><g v-html="dress(AP_LOST)"></g></g>
          <g class="map" :style="{ transform: found ? 'rotate(0deg)' : 'rotate(180deg)' }">
            <path d="M96 104l34 8 34-8 34 8v66l-34-8-34 8-34-8z" fill="#FFFDF6" /><path d="M130 112l34-8v66l-34 8z" fill="#F0E6CC" />
            <path d="M96 142c20-10 30 8 50-4s34 4 52-6v14c-18 10-32-6-52 6s-30-6-50 4z" fill="#A9D3DD" />
            <path d="M112 122c10 14 30 8 40 28 6 8 18 6 30 6" fill="none" stroke="#D64045" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round" />
            <path d="M182 160c-8-10-10-14-10-18a10 10 0 0 1 20 0c0 4-2 8-10 18z" fill="#D64045" /><circle cx="182" cy="142" r="3.5" fill="#FFFDF6" />
          </g>
          <path d="M84 116c14-8 28-4 34 8 2 10-4 18-14 20-14 2-26-10-20-28z" fill="#E9E2D2" />
        </g>
      </svg>
    </button>
    <p class="mt-2 font-black text-[17px] text-[#33312D]" aria-live="polite">{{ found ? '原來地圖拿反了' : '這一天還沒有安排行程' }}</p>
    <p class="mt-0.5 text-[13px] text-[#6E695F]">{{ found ? '現在可以好好排了' : '阿琵也看不懂要去哪，點地圖幫忙轉過來' }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { AP_FOUND, AP_LOST } from './apei'
import { useHomeApei } from '../../composables/useHomeApei'
import { useOnScreen } from '../../composables/useOnScreen'
import './mascot.css'

const { dress } = useHomeApei()
const found = ref(false)
const el = ref<HTMLElement | null>(null)
const awake = useOnScreen(el)
</script>

<style scoped>
.map { transform-origin: 147px 141px; transition: transform .6s cubic-bezier(.3, 1.5, .5, 1); }
</style>
