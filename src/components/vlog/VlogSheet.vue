<template>
  <Teleport to="body">
    <Transition name="vlog-fade">
      <div v-if="open" class="fixed inset-0 bg-black/50" :style="{ zIndex }" @click="emit('close')"></div>
    </Transition>
    <Transition name="vlog-sheet">
      <div
        v-if="open"
        class="fixed bottom-0 left-0 right-0 max-w-md mx-auto rounded-t-3xl max-h-[88vh] md:max-w-xl md:bottom-6 md:rounded-3xl md:max-h-[80vh] overflow-y-auto no-scrollbar pb-[env(safe-area-inset-bottom)] shadow-2xl"
        :class="dark ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-800'"
        :style="{ zIndex: zIndex + 1 }"
        role="dialog"
        aria-modal="true"
      >
        <div class="sticky top-0 pt-3 pb-1 flex justify-center" :class="dark ? 'bg-zinc-900' : 'bg-white'">
          <button class="w-10 h-1.5 rounded-full" :class="dark ? 'bg-white/20' : 'bg-zinc-300'" aria-label="關閉" @click="emit('close')"></button>
        </div>
        <div class="px-5 pb-6">
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { toRef } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'

const props = defineProps<{ open: boolean; dark?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'open'))
</script>

<style scoped>
.vlog-fade-enter-active, .vlog-fade-leave-active { transition: opacity .25s; }
.vlog-fade-enter-from, .vlog-fade-leave-to { opacity: 0; }
.vlog-sheet-enter-active, .vlog-sheet-leave-active { transition: transform .3s cubic-bezier(.16, 1, .3, 1); }
.vlog-sheet-enter-from, .vlog-sheet-leave-to { transform: translateY(110%); }
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { scrollbar-width: none; }
</style>
