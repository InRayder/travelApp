<template>
  <div class="px-4 pb-2 bg-jp-cream z-10 shrink-0 shadow-sm relative" data-tour="days">
    <ScrollRow row-class="flex gap-3 pb-2 pt-2 snap-x px-1 select-none" :active-key="currentDayIndex">
      <div v-for="(day, index) in days" :key="index"
           :aria-selected="currentDayIndex === index"
           @click="emit('select-day', index)"
           class="flex-shrink-0 snap-center flex flex-col items-center justify-center w-[4.5rem] h-20 rounded-2xl transition-all duration-300 border relative group"
           :class="currentDayIndex === index ? 'bg-jp-dark text-white shadow-lg border-jp-dark' : 'bg-white text-jp-gray border-transparent hover:border-gray-200'">
        <span class="text-[10px] opacity-60 uppercase tracking-wide">{{ day.dateStr }}</span>
        <span class="text-lg font-bold leading-tight">Day {{ index + 1 }}</span>

        <div v-if="currentDayIndex === index" class="absolute bottom-0 left-0 right-0 h-1 bg-jp-mustard"></div>
        
        <!-- 刪除按鈕 - 只在選中時顯示，且有超過一天時才顯示 -->
        <button 
          v-if="currentDayIndex === index && days.length > 1"
          @click.stop="confirmDeleteDay(index)"
          class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-600"
          title="刪除此天"
        >
          <font-awesome-icon icon="fa-solid fa-times" class="text-[10px]" />
        </button>
      </div>

      <!-- Add Day Button -->
      <div @click="store.addDay()" 
           class="flex-shrink-0 snap-center flex flex-col items-center justify-center w-[4.5rem] h-20 rounded-2xl transition-all duration-300 border border-dashed border-gray-300 bg-gray-50 text-gray-400 cursor-pointer hover:bg-white hover:border-jp-mustard hover:text-jp-mustard hover:shadow-sm">
        <font-awesome-icon icon="fa-solid fa-plus" class="text-xl" />
        <span class="text-[10px] font-bold mt-1">Add Day</span>
      </div>
    </ScrollRow>
  </div>
  
  <!-- 確認刪除對話框 -->
  <ConfirmModal
    :isOpen="showDeleteConfirm"
    title="刪除天數"
    :message="deleteConfirmMessage"
    @close="showDeleteConfirm = false"
    @confirm="executeDeleteDay"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import { storeToRefs } from 'pinia'
import type { Day } from '../stores/trip.ts'
import ConfirmModal from './ConfirmModal.vue'
import ScrollRow from './ScrollRow.vue'

const store = useTripStore()
const { days } = storeToRefs(store)

defineProps<{
  days: Day[]
  currentDayIndex: number
}>()

const emit = defineEmits(['select-day'])

// 刪除確認相關狀態
const showDeleteConfirm = ref(false)
const dayToDelete = ref(-1)

const deleteConfirmMessage = computed(() => {
  if (dayToDelete.value < 0) return ''
  const day = days.value[dayToDelete.value]
  const eventCount = day?.events?.length || 0
  if (eventCount > 0) {
    return `確定要刪除 Day ${dayToDelete.value + 1} 嗎？該天的 ${eventCount} 個行程將會移至備案。`
  }
  return `確定要刪除 Day ${dayToDelete.value + 1} 嗎？`
})

const confirmDeleteDay = (index: number) => {
  dayToDelete.value = index
  showDeleteConfirm.value = true
}

const executeDeleteDay = () => {
  if (dayToDelete.value >= 0) {
    // 如果刪除的是當前選中的天，先切換到第一天
    store.removeDay(dayToDelete.value)
    emit('select-day', 0)
  }
  showDeleteConfirm.value = false
  dayToDelete.value = -1
}

</script>

