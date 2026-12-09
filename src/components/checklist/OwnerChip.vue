<template>
  <!-- 誰帶：用原生 select，手機上就是系統選單 -->
  <label class="relative shrink-0 h-7 max-w-[96px] px-2 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer"
    :class="owner ? 'bg-[#2E2C29] text-white' : 'border border-dashed border-[#C9BF9F] text-[#8C877D]'" data-test="owner-chip">
    <font-awesome-icon :icon="owner ? 'fa-solid fa-user' : 'fa-solid fa-hand'" class="text-[10px]" />
    <span class="truncate">{{ owner ? store.nameOf(owner) : '誰帶' }}</span>
    <select class="absolute inset-0 opacity-0 cursor-pointer" :value="owner || ''" :aria-label="`${label} 由誰帶`" :disabled="!store.canEditTrip"
      @change="emit('set', ($event.target as HTMLSelectElement).value || null)">
      <option value="">沒指定</option>
      <option v-for="t in store.travelerList" :key="t.id" :value="t.id">{{ t.name }}</option>
    </select>
  </label>
</template>

<script setup lang="ts">
import { useTripStore } from '../../stores/trip'

defineProps<{ owner?: string; label: string }>()
const emit = defineEmits<{ (e: 'set', owner: string | null): void }>()
const store = useTripStore()
</script>
