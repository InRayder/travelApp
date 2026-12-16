<template>
  <!-- 預訂狀態：已訂／待訂、確認碼、訂位截止、免費取消期限 -->
  <div class="animate-fade-in border border-[#E9DDB4] bg-[#FFFBEF] p-3 rounded-xl" data-test="booking-fields">
    <button v-if="!open" type="button" class="w-full flex items-center gap-2 text-xs font-bold text-[#8A6A06]" data-test="booking-open" @click="open = true">
      <font-awesome-icon icon="fa-solid fa-calendar-check" />記錄預訂狀態（已訂、待訂、取消期限）
      <font-awesome-icon icon="fa-solid fa-chevron-down" class="ml-auto text-[10px]" />
    </button>
    <template v-else>
      <label class="text-xs font-bold text-[#8A6A06] block mb-2"><font-awesome-icon icon="fa-solid fa-calendar-check" /> 預訂</label>
      <div class="grid grid-cols-3 gap-1.5 mb-3" role="radiogroup" aria-label="預訂狀態">
        <button v-for="o in OPTIONS" :key="o.id" type="button" role="radio" :aria-checked="status === o.id"
          class="h-9 rounded-lg text-xs font-bold border transition-colors"
          :class="status === o.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#E5DFCE] text-[#55504A]'"
          :data-test="`booking-status-${o.id}`" @click="setStatus(o.id)">{{ o.label }}</button>
      </div>
      <div v-if="booking" class="space-y-3">
        <div v-if="booking.status === 'booked'">
          <label class="text-[10px] text-gray-500 block mb-1">確認碼／訂位代號</label>
          <input v-model="booking.code" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono" placeholder="例如 HTL-48213" data-test="booking-code" maxlength="60">
        </div>
        <div class="flex gap-2">
          <div v-if="booking.status === 'todo'" class="flex-1">
            <label class="text-[10px] text-gray-500 block mb-1">要在這天前訂好</label>
            <input v-model="booking.deadline" type="date" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono" data-test="booking-deadline">
          </div>
          <div class="flex-1">
            <label class="text-[10px] text-gray-500 block mb-1">免費取消到（含）</label>
            <input v-model="booking.freeCancelUntil" type="date" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono" data-test="booking-cancel">
          </div>
        </div>
        <div>
          <label class="text-[10px] text-gray-500 block mb-1">備註</label>
          <input v-model="booking.note" class="w-full bg-white p-2 rounded-lg outline-none text-xs" placeholder="例如 訂在 Agoda、要付訂金、幾點前要報到" maxlength="200">
        </div>
      </div>
      <p v-else class="text-[11px] text-[#8A8478]">選「已訂」或「待訂」，就會出現在行程頁的「預訂」總表。</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Booking } from '../../stores/types'

const props = defineProps<{ suggested: boolean }>()
const booking = defineModel<Booking | undefined>()

type Status = 'none' | Booking['status']
const OPTIONS: { id: Status; label: string }[] = [
  { id: 'none', label: '不用訂' },
  { id: 'todo', label: '待訂' },
  { id: 'booked', label: '已訂' },
]
const open = ref(props.suggested || !!booking.value)
const status = computed<Status>(() => booking.value?.status || 'none')
const setStatus = (s: Status) => {
  if (s === 'none') booking.value = undefined
  else booking.value = { ...(booking.value || {}), status: s }
}
</script>
