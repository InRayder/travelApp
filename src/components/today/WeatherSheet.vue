<template>
  <!-- 逐小時天氣 -->
  <TodaySheet :isOpen="isOpen" :title="weather ? `${weather.label}，${weather.min}°–${weather.max}°` : '還看不到今天的天氣'" data-test="sheet-weather" @close="emit('close')">
    <template v-if="weather">
      <p v-if="rainAt !== null" class="text-sm font-bold text-[#23567F]">{{ rainAt }} 點左右可能下雨，記得帶傘</p>
      <div v-if="weather.hours.length" class="mt-2 grid grid-cols-6 gap-1 text-center" data-test="today-hourly">
        <div v-for="h in weather.hours" :key="h.hour" class="rounded-xl py-2" :class="h.rain !== null && h.rain >= 50 ? 'bg-[#DCEBF5]' : 'bg-[#F7F2E4]'">
          <div class="text-[11px] text-[#6E695F] tabular-nums">{{ h.hour }}:00</div>
          <font-awesome-icon :icon="h.icon" class="my-1 text-[#C99A12]" />
          <div class="text-sm font-bold tabular-nums">{{ h.temp }}°</div>
          <div v-if="h.rain !== null" class="text-[11px] text-[#23567F] tabular-nums">{{ h.rain }}%</div>
        </div>
      </div>
      <p class="mt-3 text-xs text-[#6E695F]">百分比是降雨機率，資料來自 <a href="https://open-meteo.com/" target="_blank" rel="noopener" class="underline underline-offset-2">Open-Meteo</a>。</p>
    </template>
    <p v-else class="text-sm text-[#55504A]">只查得到 16 天內的預報，而且今天要有一站標了地圖位置。沒有網路時也看不到。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { DayWeather } from '../../services/weather'
import TodaySheet from './TodaySheet.vue'

const props = defineProps<{ isOpen: boolean; weather: DayWeather | null; now: Date }>()
const emit = defineEmits<{ close: [] }>()
const rainAt = computed(() => (props.weather?.hours || []).find(h => h.rain !== null && h.rain >= 50 && h.hour >= props.now.getHours() - 3)?.hour ?? null)
</script>
