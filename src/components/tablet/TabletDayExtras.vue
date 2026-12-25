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

    <div class="rounded-2xl bg-white border border-[#EEE8D8]">
      <button type="button" class="w-full flex items-center gap-2 px-4 h-12 text-left" :aria-expanded="open" @click="open = !open">
        <font-awesome-icon icon="fa-solid fa-umbrella-beach" class="text-[#8C877D]" />
        <span class="flex-1 font-bold text-[15px]">行程備案 <span class="font-normal text-[#6E695F]">{{ backups.length }}</span></span>
        <font-awesome-icon :icon="open ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-[#8C877D]" />
      </button>
      <div v-if="open" class="px-3 pb-3 flex flex-col gap-1.5">
        <div v-for="(b, i) in backups" :key="b.id || i" class="flex items-center gap-2 rounded-xl bg-[#FAF8F1] px-3 py-2">
          <span class="w-2 h-2 rounded-full shrink-0" :style="{ background: categoryStyle(b.category).pin }"></span>
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-bold truncate">{{ b.title }}</span>
            <span class="block text-xs text-[#6E695F] truncate">{{ b.location }}</span>
          </span>
          <button type="button" class="mini-btn" aria-label="加入行程" title="加入行程" @click="emit('promote', i)"><font-awesome-icon icon="fa-solid fa-arrow-up" /></button>
          <button type="button" class="mini-btn" aria-label="編輯備案" title="編輯備案" @click="emit('edit', b, i)"><font-awesome-icon icon="fa-solid fa-pen" /></button>
          <button type="button" class="mini-btn hover:!text-red-500" aria-label="刪除備案" title="刪除備案" @click="emit('delete', i)"><font-awesome-icon icon="fa-solid fa-trash" /></button>
        </div>
        <p v-if="!backups.length" class="text-center text-[13px] text-[#8C877D] py-3">尚未設定備案</p>
        <button type="button" class="h-10 rounded-xl border border-dashed border-[#C9BF9F] text-sm text-[#55504A]" @click="emit('add')">＋ 新增備案</button>
        <button v-if="store.canEditTrip" type="button" class="h-10 rounded-xl border border-dashed border-[#C9BF9F] text-sm text-[#55504A]" data-test="backup-import-list" @click="openListImport"><font-awesome-icon icon="fa-solid fa-map-location-dot" class="mr-1.5" />匯入 Google 地圖清單</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { openListImport } from '../../composables/useListImport'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/trip.ts'
import { categoryStyle } from './categoryStyle'
import type { CostSummary } from './useTabletItinerary'

const props = defineProps<{ backups: Event[]; cost: CostSummary; defaultOpen?: boolean }>()
const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', item: Event, index: number): void
  (e: 'promote', index: number): void
  (e: 'delete', index: number): void
}>()
const store = useTripStore()
const open = ref(!!props.defaultOpen)
</script>

<style scoped>
.mini-btn {
  width: 36px; height: 36px; border-radius: 10px; color: #6E695F; background: #fff; border: 1px solid #E5DFCE;
  display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0;
}
.mini-btn:hover { color: #2E2C29; border-color: #E6B422; }
</style>
