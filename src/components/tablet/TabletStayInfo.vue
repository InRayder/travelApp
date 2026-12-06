<template>
  <!-- 住宿資訊（入住期間、Check-in / Check-out、晚數） -->
  <div class="rounded-2xl bg-[#F3EFFA] border border-[#E2D9F3] px-4 py-3.5 text-[#4B3A7A]">
    <div class="flex items-center justify-between text-[13px] font-bold">
      <span><font-awesome-icon icon="fa-solid fa-calendar-days" class="mr-1.5" />{{ period }}</span>
      <span v-if="nights" class="px-2 py-0.5 rounded-full bg-white/70">{{ nights }}</span>
    </div>
    <div class="flex gap-6 mt-2">
      <div><div class="text-xs opacity-70">CHECK-IN</div><div class="font-bold tabular-nums">{{ time(info.checkIn || '15:00') }}</div></div>
      <div><div class="text-xs opacity-70">CHECK-OUT</div><div class="font-bold tabular-nums">{{ time(info.checkOut || '11:00') }}</div></div>
    </div>
    <p v-if="info.notes" class="mt-2 text-sm">{{ info.notes }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Event } from '../../stores/trip.ts'
import { useTabletItinerary } from './useTabletItinerary'

const props = defineProps<{ info: NonNullable<Event['stayInfo']> }>()
const { time } = useTabletItinerary()

const md = (s: string) => { const [, m, d] = s.split('-').map(Number); return `${m}/${d}` }
const period = computed(() => {
  if (!props.info.startDate) return '入住日期未設定'
  return props.info.endDate ? `${md(props.info.startDate)} – ${md(props.info.endDate)}` : md(props.info.startDate)
})
const nights = computed(() => {
  const { startDate, endDate } = props.info
  if (!startDate || !endDate) return ''
  const n = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000)
  return n > 0 ? `${n} 晚` : ''
})
</script>
