<template>
  <!-- 行前準備的一項要不要也放到今天頁；點了選時間。點的範圍比看到的大 -->
  <button v-if="item.today !== undefined || canEdit" type="button" :disabled="!canEdit"
    class="relative inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold before:absolute before:-inset-x-1 before:-inset-y-2.5"
    :class="item.today === undefined ? 'border border-dashed border-[#C9BF9F] text-[#6E695F]' : showing ? 'bg-[#F6D56A] text-[#2E2C29]' : 'bg-[#FFF1C9] text-[#735703]'"
    :aria-label="`${item.text}：${todayLabel(item, daysUntil)}，點了改時間`" data-test="today-chip" @click.stop="emit('open')">
    <font-awesome-icon :icon="item.today === undefined ? 'fa-solid fa-plus' : 'fa-solid fa-sun'" class="text-[10px]" />{{ todayLabel(item, daysUntil) }}
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { ChecklistItem } from '../../stores/types'
import { todayLabel } from '../../utils/preTrip'

const props = defineProps<{ item: ChecklistItem; daysUntil: number }>()
const emit = defineEmits<{ (e: 'open'): void }>()
const store = useTripStore()
/** 我的清單自己都能改 */
const canEdit = computed(() => store.canEditTrip || (!store.isArchived && store.checklists.some(c => c.mine && c.items.some(i => i.id === props.item.id))))
const showing = computed(() => !props.item.checked && props.item.today !== undefined && props.daysUntil <= props.item.today)
</script>
