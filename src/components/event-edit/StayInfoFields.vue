<template>
  <div class="animate-fade-in border border-purple-200 bg-purple-50/50 p-3 rounded-xl">
    <label class="text-xs font-bold text-purple-600 block mb-2"><font-awesome-icon icon="fa-solid fa-hotel" /> 住宿詳情</label>
    <div class="space-y-3">
      <div><label class="text-[10px] text-gray-500 block mb-1">訂房連結</label><input v-model="bookingLink" class="w-full bg-white p-2 rounded-lg outline-none text-xs text-blue-600 placeholder-blue-300" placeholder="https://www.booking.com/..."></div>
      <div class="flex gap-2">
        <div class="flex-1"><label class="text-[10px] text-gray-500 block mb-1">入住日期</label><input v-model="stayInfo.startDate" type="date" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono"></div>
        <div class="flex-1"><label class="text-[10px] text-gray-500 block mb-1">退房日期</label><input v-model="stayInfo.endDate" type="date" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono"></div>
      </div>
      <div class="flex gap-2">
        <div class="flex-1">
          <label class="text-[10px] text-gray-500 block mb-1">Check-in</label>
          <TimeInput v-model="stayInfo.checkIn" :class="timeClass" />
        </div>
        <div class="flex-1">
          <label class="text-[10px] text-gray-500 block mb-1">Check-out</label>
          <TimeInput v-model="stayInfo.checkOut" :class="timeClass" />
        </div>
      </div>
      <div><label class="text-[10px] text-gray-500 block mb-1">備註</label><textarea v-model="stayInfo.notes" rows="2" class="w-full bg-white p-2 rounded-lg outline-none text-xs resize-none" placeholder="房號/密碼/注意事項"></textarea></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Event } from '../../stores/types'
import TimeInput from '../common/TimeInput.vue'

// stayInfo 物件由父層表單持有，這裡直接編輯其欄位
defineProps<{ stayInfo: NonNullable<Event['stayInfo']> }>()
const bookingLink = defineModel<string | undefined>('bookingLink')

const timeClass = 'w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue'
</script>
