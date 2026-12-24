<template>
  <!-- 等 AI 排行程的卡片：現在在做什麼、哪幾天排好了，下面是阿琵飛去探路 -->
  <section class="rounded-2xl overflow-hidden bg-[#BFE0EC] text-[#20303A]">
    <div class="px-4 pt-4 flex flex-col gap-3">
      <div role="status">
        <div class="text-lg font-black leading-snug">{{ title }}</div>
      </div>
      <div v-if="notes?.length" class="text-[13px] leading-snug -mt-2.5" data-test="planning-note">{{ notes[at % notes.length] }}</div>
      <ul v-if="days?.length" class="flex flex-wrap gap-x-2 gap-y-1.5" aria-label="排好的天">
        <li v-for="d in days" :key="d.day" class="flex flex-col items-center gap-0.5 text-[11px] font-bold tabular-nums min-w-9" :data-test="`planning-day-${d.day}`" :data-state="d.state">
          <svg aria-hidden="true" width="34" height="24" viewBox="0 0 34 24">
            <path d="M3 2h28a2 2 0 0 1 2 2v4a4 4 0 0 0 0 8v4a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-4a4 4 0 0 0 0-8V4a2 2 0 0 1 2-2z" :fill="FILL[d.state]" stroke="#2E2C29" stroke-width="2" class="transition-colors duration-300" />
            <path v-if="d.state === 'done'" d="M11 12l4 4 8-8" fill="none" stroke="#2E2C29" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            <path v-else-if="d.state === 'error'" d="M17 6v7M17 17.5v.1" fill="none" stroke="#9B2C22" stroke-width="3" stroke-linecap="round" />
          </svg>
          Day {{ d.day }}<span class="sr-only">{{ LABEL[d.state] }}</span>
        </li>
      </ul>
    </div>
    <FlightScene :busy="busy" class="min-h-[120px]" />
  </section>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'

export type PlanningState = 'wait' | 'done' | 'error'
defineProps<{ title: string; /** 不只一句時每 5 秒換一句 */ notes?: string[]; busy: boolean; days?: { day: number; state: PlanningState }[] }>()
// 圖比較大，真的要等 AI 時才下載
const FlightScene = defineAsyncComponent(() => import('./FlightScene.vue'))
const at = ref(0)
let timer = 0
onMounted(() => { timer = window.setInterval(() => at.value++, 5000) })
onBeforeUnmount(() => clearInterval(timer))
const FILL: Record<PlanningState, string> = { wait: '#FFFDF6', done: '#E6B422', error: '#F6C9BF' }
const LABEL: Record<PlanningState, string> = { wait: '還沒排好', done: '排好了', error: '沒排成功' }
</script>
