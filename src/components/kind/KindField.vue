<template>
  <!-- 編輯一站：地點類型。平常只有一行，點開才選 -->
  <div class="border border-[#E9DDB4] bg-[#FFFBEF] rounded-xl" data-test="kind-field">
    <button type="button" class="w-full min-h-12 px-3 py-2 flex items-center gap-2.5 text-left" :aria-expanded="open" data-test="kind-open" @click="open = !open">
      <KindIcon v-if="kind" :kind="kind" class="w-8 h-8" />
      <span v-else class="w-8 h-8 shrink-0 rounded-lg border border-dashed border-[#C9BF9F]"></span>
      <span class="flex-1 min-w-0">
        <span class="block text-xs font-bold text-[#8A6A06]">地點類型</span>
        <span class="block text-sm font-bold text-[#33312D] truncate">{{ kind ? kindName(kind) : modelValue === 'none' ? '都不是' : '還沒有類型' }}<span v-if="kind && !modelValue" class="text-xs font-normal text-[#6E695F]">・照名稱自動判斷</span></span>
      </span>
      <span class="text-xs font-bold text-[#8A6A06]">{{ open ? '收起' : '更改' }}</span>
    </button>
    <KindGrid v-if="open" class="px-3 pb-3" :model-value="modelValue" :guess="guess" @update:model-value="pick" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Event } from '../../stores/types'
import { kindName } from '../../data/placeKinds'
import { guessKind, kindOf } from '../../utils/placeKind'
import KindGrid from './KindGrid.vue'
import KindIcon from './KindIcon.vue'

const props = defineProps<{ modelValue?: Event['kind']; title: string; location?: string; category: Event['category'] }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: Event['kind']): void }>()

const open = ref(false)
const stop = computed(() => ({ title: props.title, location: props.location, category: props.category }))
const guess = computed(() => guessKind(stop.value))
const kind = computed(() => kindOf({ ...stop.value, kind: props.modelValue }))
const pick = (v: Event['kind']) => { emit('update:modelValue', v); open.value = false }
</script>
