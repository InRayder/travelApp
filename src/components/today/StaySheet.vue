<template>
  <!-- 今晚住哪 -->
  <TodaySheet :isOpen="isOpen && !!stay" :title="stay?.title || ''" data-test="sheet-stay" @close="emit('close')">
    <template v-if="stay">
      <p v-if="stay.location" class="text-[15px]"><font-awesome-icon icon="fa-solid fa-location-dot" class="text-xs text-[#6E695F]" /> {{ stay.location }}</p>
      <p v-if="stay.stayInfo?.checkIn" class="mt-1 text-[15px]">{{ stay.stayInfo.checkIn }} 入住</p>
      <p v-if="stay.stayInfo?.notes" class="mt-1 text-sm text-[#55504A] whitespace-pre-line">{{ stay.stayInfo.notes }}</p>
      <button v-if="ticketsOf(stay.id).length" type="button" class="mt-4 w-full h-12 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] font-black flex items-center justify-center gap-2" data-test="today-stay-ticket" @click="openTickets(stay)"><font-awesome-icon icon="fa-solid fa-qrcode" class="text-[#F3D06B]" />出示訂房截圖</button>
      <button type="button" class="mt-4 -mb-1.5 w-full h-12 rounded-2xl bg-[#F3ECDA] font-bold flex items-center justify-center gap-2" data-test="today-stay-taxi" @click="openTaxi(stay)"><font-awesome-icon icon="fa-solid fa-taxi" />給司機看地址</button>
      <a :href="directionsUrl(stay)" target="_blank" rel="noopener" class="mt-4 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2" data-test="today-stay-navigate"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航回住宿</a>
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import type { Event } from '../../stores/types'
import { openTaxi } from '../../composables/useShowCards'
import { openTickets } from '../../composables/useTickets'
import { ticketsOf } from '../../services/tickets'
import { directionsUrl } from '../../utils/today'
import TodaySheet from './TodaySheet.vue'

defineProps<{ isOpen: boolean; stay: Event | null }>()
const emit = defineEmits<{ close: [] }>()
</script>
