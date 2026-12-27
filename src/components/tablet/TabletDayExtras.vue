<template>
  <!-- 平板版：花費摘要＋行程備案（對應手機版頁尾的「展開顯示備案與詳情」） -->
  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-2 gap-2.5">
      <div class="rounded-2xl bg-white border border-[#EEE8D8] px-3.5 py-3">
        <div class="text-[13px] text-[#6E695F]">當日預估</div>
        <div class="text-lg font-bold tabular-nums">{{ cost.day }}</div>
        <div v-if="cost.dayTwd" class="text-xs text-[#6E695F]">≈ {{ cost.dayTwd }}</div>
      </div>
      <div class="rounded-2xl bg-white border border-[#EEE8D8] px-3.5 py-3">
        <div class="text-[13px] text-[#6E695F]">全程預估</div>
        <div class="text-lg font-bold tabular-nums">{{ cost.total }}</div>
        <div v-if="cost.totalTwd" class="text-xs text-[#6E695F]">≈ {{ cost.totalTwd }}</div>
      </div>
    </div>

    <div v-if="!costOnly" ref="box" class="rounded-2xl bg-white border border-[#EEE8D8]">
      <button type="button" class="w-full flex items-center gap-2 px-4 h-12 text-left" :aria-expanded="open" @click="open = !open">
        <font-awesome-icon icon="fa-solid fa-umbrella-beach" class="text-[#8C877D]" />
        <span class="flex-1 font-bold text-[15px]">行程備案 <span class="font-normal text-[#6E695F]">{{ backups.length }}</span></span>
        <font-awesome-icon :icon="open ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-[#8C877D]" />
      </button>
      <DayBackups v-if="open" class="px-3 pb-3" :backups="backups" @add="emit('add')" @edit="(b, i) => emit('edit', b, i)" @promote="i => emit('promote', i)" @delete="i => emit('delete', i)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { Event } from '../../stores/trip.ts'
import DayBackups from './DayBackups.vue'
import type { CostSummary } from './useTabletItinerary'

/** openBackups：從「找東西」過來，換一個數字就打開備案並捲到看得到；costOnly：備案放在別的地方 */
const props = defineProps<{ backups: Event[]; cost: CostSummary; openBackups?: number; costOnly?: boolean }>()
const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', item: Event, index: number): void
  (e: 'promote', index: number): void
  (e: 'delete', index: number): void
}>()
const open = ref(false)
const box = ref<HTMLElement | null>(null)
watch(() => props.openBackups, async n => {
  if (!n) return
  open.value = true
  await nextTick()
  box.value?.scrollIntoView?.({ block: 'nearest' })
}, { immediate: true, flush: 'post' })
</script>
