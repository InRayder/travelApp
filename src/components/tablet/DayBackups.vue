<template>
  <!-- 備案清單：排回這一天、編輯、刪除、新增、匯入 -->
  <div class="flex flex-col gap-1.5" data-test="day-backups">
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
</template>

<script setup lang="ts">
import { openListImport } from '../../composables/useListImport'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/trip.ts'
import { categoryStyle } from './categoryStyle'

defineProps<{ backups: Event[] }>()
const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', item: Event, index: number): void
  (e: 'promote', index: number): void
  (e: 'delete', index: number): void
}>()
const store = useTripStore()
</script>

<style scoped>
.mini-btn {
  width: 36px; height: 36px; border-radius: 10px; color: #6E695F; background: #fff; border: 1px solid #E5DFCE;
  display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0;
}
.mini-btn:hover { color: #2E2C29; border-color: #E6B422; }
</style>
