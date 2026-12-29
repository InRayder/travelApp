<template>
  <!-- 什麼時候放到今天頁：手機從下面出來，iPad、電腦在中間 -->
  <div v-if="item" class="fixed inset-0 flex items-end md:items-center justify-center bg-black/40" :style="{ zIndex }" data-test="today-sheet" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div ref="box" tabindex="-1" role="dialog" aria-modal="true" aria-label="什麼時候放到今天頁？" class="w-full md:max-w-sm max-h-[88vh] overflow-y-auto outline-none rounded-t-3xl md:rounded-3xl bg-[#FDFCF6] text-[#33312D] px-4 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]">
      <h3 class="px-1 text-[19px] font-black">什麼時候放到今天頁？</h3>
      <p class="px-1 mt-1 mb-2 text-sm text-[#6E695F]">{{ item.text }}</p>
      <div role="radiogroup" aria-label="什麼時候放到今天頁">
        <button v-for="o in options" :key="o.label" type="button" role="radio" :aria-checked="o.on" class="w-full min-h-12 px-3.5 rounded-xl flex items-center text-left text-base"
          :class="o.on ? 'bg-[#FFF1C9] font-bold' : 'hover:bg-[#F6F3EA]'" :data-test="`today-at-${o.value ?? 'none'}`" @click="pick(o.value)">
          <span class="flex-1">{{ o.label }}</span><font-awesome-icon v-if="o.on" icon="fa-solid fa-check" class="text-sm" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import type { ChecklistItem } from '../../stores/types'
import { TODAY_CHOICES, TODAY_NOW } from '../../utils/preTrip'

const props = defineProps<{ item: ChecklistItem | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const store = useTripStore()
const { zIndex } = useDynamicZIndex(computed(() => !!props.item))
const box = ref<HTMLElement | null>(null)
watch(() => props.item, i => { if (i) nextTick(() => box.value?.focus()) })

const options = computed(() => [
  { label: '不放，只留在清單', value: null as number | null },
  { label: '現在就放', value: TODAY_NOW },
  ...TODAY_CHOICES.map(n => ({ label: `出發前 ${n} 天`, value: n })),
].map(o => ({ ...o, on: (props.item?.today ?? null) === o.value })))
const pick = (v: number | null) => {
  if (props.item) store.setChecklistToday(props.item.id, v)
  emit('close')
}
</script>
