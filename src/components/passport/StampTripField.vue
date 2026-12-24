<template>
  <!-- 印章屬於哪一趟：沒選過就照日期自動對 -->
  <label class="block">
    <span class="block text-sm font-bold mb-1.5">屬於哪一趟</span>
    <select class="w-full h-12 px-3 rounded-xl border border-[#EDE6D3] bg-white text-base" data-test="stamp-trip" :value="current?.id || ''" @change="pick(($event.target as HTMLSelectElement).value)">
      <option value="">不屬於任何行程</option>
      <option v-for="t in options" :key="t.id" :value="t.id">{{ t.title }}{{ t.start ? `（${stampDate(t.start)}）` : '' }}</option>
    </select>
    <span v-if="modelValue === undefined && current" class="mt-1.5 block text-xs text-[#6E695F]" data-test="stamp-trip-auto">照章上的日期自動選的，不對可以改。</span>
  </label>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStampTrips } from '../../composables/useStampTrips'
import { stampDate } from '../../utils/stampDraw'
import { tripOfStamp, type StampTrip } from '../../utils/stampGroups'

/** undefined 是還沒選過（照日期），null 是選了「不屬於任何行程」 */
const props = defineProps<{ modelValue: StampTrip | null | undefined; date: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: StampTrip | null): void }>()
const { trips, activeId } = useStampTrips()

const current = computed(() => tripOfStamp({ trip: props.modelValue, date: props.date }, trips.value, activeId.value))
/** 行程已經刪掉的印章，還是要看得到原本那一趟 */
const options = computed<(StampTrip & { start?: string })[]>(() => (current.value && !trips.value.some(t => t.id === current.value!.id) ? [current.value, ...trips.value] : trips.value))

function pick(id: string) {
  const t = options.value.find(x => x.id === id)
  emit('update:modelValue', t ? { id: t.id, title: t.title } : null)
}
</script>
