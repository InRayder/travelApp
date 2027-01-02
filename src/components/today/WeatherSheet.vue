<template>
  <!-- 逐小時天氣 -->
  <TodaySheet :isOpen="isOpen" :title="weather ? `${weather.label}，${weather.min}°–${weather.max}°` : '還看不到今天的天氣'" data-test="sheet-weather" @close="emit('close')">
    <template v-if="weather">
      <p v-if="rainAt !== null" class="mb-2 text-sm font-bold text-[#23567F]">{{ rainAt }} 點左右可能下雨，記得帶傘</p>
      <CityStage v-if="isOpen && town && !broken" v-bind="town" :wx="shown.wx" :hour="shown.hour" class="rounded-[22px]" @fail="broken = true">
        <div class="flex items-start justify-between gap-3 px-4 pt-3.5" data-test="weather-city">
          <div class="min-w-0"><div class="text-sm">{{ slot ? `${slot.hour} 點・` : '' }}{{ shown.wx }}</div><div class="text-2xl font-black leading-tight truncate">{{ town.label }}</div></div>
          <div v-if="slot" class="text-4xl font-black leading-none tabular-nums">{{ slot.temp }}°</div>
        </div>
      </CityStage>
      <div v-if="weather.hours.length" class="mt-2 grid grid-cols-6 gap-1 text-center" role="group" aria-label="看幾點的天氣" data-test="today-hourly">
        <button v-for="h in weather.hours" :key="h.hour" type="button" class="rounded-xl py-2" :class="h === slot && !broken ? 'bg-[#2E2C29] text-white' : h.rain !== null && h.rain >= 50 ? 'bg-[#DCEBF5]' : 'bg-[#F7F2E4]'" :aria-pressed="h === slot" @click="picked = h.hour">
          <span class="block text-[11px] tabular-nums" :class="h === slot && !broken ? '' : 'text-[#6E695F]'">{{ h.hour }}:00</span>
          <font-awesome-icon :icon="h.hour > 18 && h.label === '晴' ? 'fa-solid fa-moon' : h.icon" class="my-1" :class="h === slot && !broken ? 'text-[#F3D06B]' : 'text-[#C99A12]'" />
          <span class="block text-sm font-bold tabular-nums">{{ h.temp }}°</span>
          <span v-if="h.rain !== null" class="block text-[11px] tabular-nums" :class="h === slot && !broken ? 'text-[#B9D9EE]' : 'text-[#23567F]'">{{ h.rain }}%</span>
        </button>
      </div>
      <p class="mt-3 text-xs text-[#6E695F]"><template v-if="town && !broken">小城市左右滑可以轉，點時段看那時候的天氣。</template>百分比是降雨機率，資料來自 <a href="https://open-meteo.com/" target="_blank" rel="noopener" class="underline underline-offset-2">Open-Meteo</a>。</p>
    </template>
    <p v-else class="text-sm text-[#55504A]">只查得到 16 天內的預報，而且今天要有一站標了地圖位置。沒有網路時也看不到。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { DayWeather } from '../../services/weather'
import { asWx, weatherTown, type Town } from '../../utils/weatherTown'
import CityStage from '../city/CityStage.vue'
import TodaySheet from './TodaySheet.vue'

const props = defineProps<{ isOpen: boolean; weather: DayWeather | null; now: Date }>()
const emit = defineEmits<{ close: [] }>()
const rainAt = computed(() => (props.weather?.hours || []).find(h => h.rain !== null && h.rain >= 50 && h.hour >= props.now.getHours() - 3)?.hour ?? null)

/** 點哪個時段就看那時候；沒點過就看最接近現在的 */
const picked = ref<number | null>(null)
const slot = computed(() => {
  const list = props.weather?.hours || [], want = picked.value ?? props.now.getHours()
  return list.length ? list.reduce((a, b) => (Math.abs(b.hour - want) < Math.abs(a.hour - want) ? b : a)) : null
})
const shown = computed(() => ({ wx: asWx(slot.value?.label ?? props.weather?.label ?? ''), hour: slot.value?.hour ?? 12 }))

/** 立體小城市：手機畫不出來就只看數字 */
const town = ref<Town | null>(null), broken = ref(false)
watch(() => [props.isOpen, props.weather] as const, async ([open, w]) => {
  if (!open) { picked.value = null; return }
  const got = w?.at ? await weatherTown(w.at, w.elevation) : null
  if (props.weather === w) town.value = got
}, { immediate: true })
</script>
