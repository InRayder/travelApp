<template>
  <!-- 今天頁的小工具：點一下就用的都在這一排。晚上床頭鐘排第一個 -->
  <div class="rounded-[18px] bg-white border border-[#EDE6D3] px-1 py-2 flex" role="group" aria-label="小工具" data-test="today-tools">
    <button v-for="t in tools" :key="t.id" type="button" class="flex-1 min-w-0 min-h-[76px] py-1.5 rounded-[14px] flex flex-col items-center justify-center gap-1.5 text-[13px] max-[350px]:text-xs font-bold whitespace-nowrap" :data-test="`today-${t.id}`" @click="t.act()">
      <span class="w-11 h-11 rounded-[14px] bg-[#F3ECDA] grid place-items-center text-xl" :style="{ color: t.color }"><font-awesome-icon :icon="t.icon" /></span>{{ t.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { openAiSnap } from '../../composables/useAiSnap'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { openLots } from '../../composables/useLots'
import { activeMeet, canMeet, openMeet } from '../../services/meet'
import { parkSheet } from '../../services/parked'
import { useTripStore } from '../../stores/trip'

const props = defineProps<{ dayIndex: number; now: Date; night: boolean; /** 現在或下一站是吃飯的地方：拍拍先開拍菜單 */ eating: boolean }>()
const emit = defineEmits<{ bedside: [] }>()
const store = useTripStore()
const ai = useAiAvailable()
const { isPhone } = useLayoutMode()

const snap = () => {
  if (props.eating || !store.canEditExpenses) openAiSnap('menu')
  else if (store.guardExpense()) openAiSnap('receipt')
}
type Tool = { id: string; label: string; icon: string; color: string; act: () => void }
const tools = computed(() => {
  const clock: Tool = { id: 'bedside', label: '床頭鐘', icon: 'fa-solid fa-moon', color: '#36416A', act: () => emit('bedside') }
  const list: Tool[] = []
  // iPad、電腦的便當格裡已經有 AI 拍拍那一格
  if (ai.value && isPhone.value) list.push({ id: 'snap', label: 'AI 拍拍', icon: 'fa-solid fa-camera', color: '#C2553F', act: snap })
  // 約好了就在最上面倒數，這裡先收起來
  if (canMeet.value && !activeMeet(props.now)) list.push({ id: 'meet', label: '約集合', icon: 'fa-solid fa-flag', color: '#C8372F', act: () => openMeet(props.dayIndex) })
  list.push(
    { id: 'lot', label: '阿琵抽籤', icon: 'fa-solid fa-dice', color: '#8A5A2B', act: () => openLots(props.dayIndex) },
    { id: 'park', label: '東西放哪', icon: 'fa-solid fa-square-parking', color: '#2F5D73', act: () => { parkSheet.open = true } },
  )
  return props.night ? [clock, ...list] : [...list, clock]
})
</script>
