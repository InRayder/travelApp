<template>
  <!-- 印章在哪裡拍的：照片讀到的、用時間對到的，或自己在地圖上標 -->
  <div data-test="stamp-place">
    <div class="text-sm font-bold mb-1.5">在哪裡拍的</div>
    <div v-if="modelValue" class="rounded-xl border border-[#EDE6D3] bg-white p-3 flex items-center gap-3">
      <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[#B5302A]" />
      <div class="flex-1 min-w-0">
        <div class="text-sm font-bold truncate" data-test="stamp-place-name">{{ modelValue.name || '地圖上的位置' }}</div>
        <div class="text-xs text-[#6E695F]" data-test="stamp-place-source">{{ SOURCE[modelValue.source] }}</div>
      </div>
      <a :href="`https://www.google.com/maps/search/?api=1&query=${modelValue.lat},${modelValue.lng}`" target="_blank" rel="noopener noreferrer" class="h-10 px-2 flex items-center text-sm font-bold underline underline-offset-4">看地圖</a>
      <button type="button" class="w-10 h-10 -mr-1 rounded-full text-[#6E695F]" aria-label="清除地點" data-test="stamp-place-clear" @click="emit('update:modelValue', null)"><font-awesome-icon icon="fa-solid fa-times" /></button>
    </div>
    <p v-else-if="note" class="text-sm text-[#6E695F]" data-test="stamp-place-note">{{ note }}</p>
    <button type="button" class="mt-2 h-10 px-3 rounded-xl text-sm font-bold" :class="open ? 'bg-[#2E2C29] text-white' : 'bg-[#F1EDE2]'" :aria-expanded="open" data-test="stamp-place-map" @click="open = !open">
      {{ open ? '收起地圖' : modelValue ? '在地圖上改' : '在地圖上標' }}
    </button>
    <div v-if="open" class="mt-2">
      <div class="h-64 rounded-xl overflow-hidden border border-[#EDE6D3]"><StampMap pick :at="modelValue" :near="near" @pick="onPick" /></div>
      <p class="mt-1.5 text-xs text-[#6E695F]">點一下放圖釘，也可以拖動圖釘。地圖要有網路。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import { placeName, type StampPlace, type StampPlaceSource } from '../../utils/stampPlace'

// 打開地圖才下載地圖元件
const StampMap = defineAsyncComponent(() => import('./StampMap.vue'))

defineProps<{ modelValue: StampPlace | null; note?: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: StampPlace | null): void }>()
const store = useTripStore()
const open = ref(false)

const SOURCE: Record<StampPlaceSource, string> = { photo: '照片裡的位置', time: '用拍照時間對行程推測的', trip: '從行程挑的', map: '在地圖上標的' }
/** 還沒標地點時，地圖先顯示目前行程的範圍 */
const near = computed(() => store.days.flatMap(d => d.events || []).flatMap(e => (e.lat != null && e.lng != null && e.category !== 'flight' ? [{ lat: e.lat, lng: e.lng }] : [])))

const onPick = (p: { lat: number; lng: number }) => emit('update:modelValue', { ...p, name: placeName(p, store.days), source: 'map' })
</script>
