<template>
  <!-- 怎麼去：每一段、前後班次、查班次、拍照時間、導航 -->
  <TodaySheet :isOpen="isOpen && !!event" :title="event?.title || ''" data-test="sheet-how" @close="emit('close')">
    <template v-if="event">
      <p class="-mt-2 text-sm text-[#55504A]">{{ [time(event.time) + (event.endTime ? `–${time(event.endTime)}` : ''), event.location].filter(Boolean).join('・') }}</p>
      <LegLines v-if="event.transports?.length" :legs="event.transports" :currency="event.currency" passes full class="mt-3" />
      <p v-else class="mt-3 text-sm text-[#6A645A]">這一站還沒填交通方式，可以按導航查。</p>
      <p v-if="photoTip" class="mt-3 text-[13px] text-[#6A645A]"><font-awesome-icon icon="fa-solid fa-camera" class="text-[11px]" /> 拍照：{{ photoTip }}</p>
      <button type="button" class="mt-4 -mb-2 w-full h-12 rounded-2xl bg-[#F3ECDA] font-bold flex items-center justify-center gap-2" data-test="how-taxi" @click="openTaxi(event)"><font-awesome-icon icon="fa-solid fa-taxi" />給司機看地址</button>
      <div class="mt-4 flex gap-2">
        <a v-if="stopMapUrl(event) !== directionsUrl(event)" :href="stopMapUrl(event)" target="_blank" rel="noopener" class="h-12 px-4 rounded-2xl bg-[#F3ECDA] font-bold flex items-center" data-test="how-map">看地點</a>
        <button v-if="store.canEditTrip" type="button" class="h-12 px-4 rounded-2xl bg-[#F3ECDA] font-bold" data-test="how-edit" @click="emit('edit')">{{ event.transports?.length ? '改交通' : '填交通' }}</button>
        <a :href="directionsUrl(event)" target="_blank" rel="noopener" class="flex-1 h-12 rounded-2xl bg-[#E6B422] font-black flex items-center justify-center gap-2" data-test="how-nav"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航</a>
      </div>
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { openTaxi } from '../../composables/useShowCards'
import { displayPrefs } from '../../services/displayPrefs'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { stopMapUrl } from '../../utils/mapLink'
import { getDayLight, lightHint } from '../../utils/sunTimes'
import { formatTime } from '../../utils/time'
import { dayIsoDate, directionsUrl } from '../../utils/today'
import TodaySheet from '../today/TodaySheet.vue'
import LegLines from './LegLines.vue'

const props = defineProps<{ isOpen: boolean; event: Event | null; day: number }>()
const emit = defineEmits<{ close: []; edit: [] }>()
const store = useTripStore()
const time = (t: string) => formatTime(t, displayPrefs.timeFormat)
// 景點依日出日落給一句光線建議
const photoTip = computed(() => {
  const e = props.event
  if (!e || e.category !== 'fun' || !e.lat || !e.lng || !store.startDate || props.day < 0) return ''
  const [y, m, d] = dayIsoDate(store.startDate, props.day).split('-').map(Number)
  return lightHint(e.time, getDayLight(new Date(y, m - 1, d), e.lat, e.lng)).text
})
</script>
