<template>
  <!-- 點便當格打開的細節：手機從下面滑出來，平板在中間 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center text-[#33312D]" :style="{ zIndex }" @keydown.esc="emit('close')">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div ref="panel" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1"
        class="relative w-full sm:max-w-md max-h-[88dvh] overflow-y-auto bg-[#FDFCF6] rounded-t-3xl sm:rounded-3xl shadow-2xl px-4 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))] outline-none">
        <header class="flex items-center gap-2 mb-3">
          <div class="flex-1 min-w-0"><h2 class="text-xl font-black leading-snug">{{ title }}</h2><ScopeMark v-if="scope" :kind="scope" class="mt-1" /></div>
          <button type="button" class="w-11 h-11 -mr-2 rounded-full text-[#6E695F]" aria-label="關閉" data-test="today-sheet-close" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>
        <slot />
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import type { Scope } from '../../composables/useScope'
import { nextTick, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'

const props = defineProps<{ isOpen: boolean; title: string; scope?: Scope }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const panel = ref<HTMLElement | null>(null)
let back: HTMLElement | null = null
watch(() => props.isOpen, async open => {
  if (open) {
    back = document.activeElement as HTMLElement | null
    await nextTick()
    panel.value?.focus({ preventScroll: true })
  } else back?.focus?.({ preventScroll: true })
})
</script>
