<template>
  <!-- 蓋在遊戲上面：翻記錄、筆記 -->
  <Teleport to="body">
    <div ref="box" class="lg fixed inset-0 overflow-y-auto outline-none" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="翻記錄和筆記" tabindex="-1" data-test="long-over" @keydown.esc="emit('close')">
      <div class="sticky top-0 z-10 bg-[#22394B] pt-[env(safe-area-inset-top)]"><div class="max-w-[620px] mx-auto px-4 py-2 flex items-center justify-between gap-3">
        <div class="flex gap-2"><button type="button" class="tg" :aria-pressed="tab === 'log'" @click="tab = 'log'">翻記錄</button><button type="button" class="tg" :aria-pressed="tab === 'note'" data-test="long-tab-note" @click="tab = 'note'">筆記</button></div>
        <button type="button" class="tg" data-test="long-over-close" @click="emit('close')">關起來</button>
      </div></div>
      <div class="max-w-[620px] mx-auto px-4 pb-[calc(60px+env(safe-area-inset-bottom))]">
        <LongLog v-if="tab === 'log'" :book="book" :g="g" :here="here" :done="done" :marks="local.marks" @mark="emit('mark', $event)" />
        <div v-else-if="writer === undefined" class="flow"><h3 class="mt-3">誰要寫筆記？</h3><p class="m">每個人一份，別人的不要打開。</p><div class="opts"><button v-for="r in here" :key="r" type="button" @click="writer = r">{{ book.roles[r] }}<small>{{ g.names[g.cast[r]] }}</small></button></div></div>
        <LongNotes v-else :key="writer" :book="book" :r="writer" :chapter="chapter" :last="last" :notes="notesFor(writer)" @save="emit('save')" />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import type { LongHere, LongNotes as Notes } from '../../../services/longGame'
import type { LongAt, LongGame } from '../../../utils/longGame'
import LongLog from './LongLog.vue'
import LongNotes from './LongNotes.vue'

const props = defineProps<{ book: LongPlay; g: LongGame; here: number[]; /** 看過的每一步 */ done: LongAt[]; local: LongHere; first: 'log' | 'note'; chapter: number; /** 到最後的問題了 */ last: boolean; /** 現在輪到誰 */ turn?: number; notesFor: (r: number) => Notes }>()
const emit = defineEmits<{ close: []; mark: [id: string]; save: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))
const tab = ref(props.first), box = ref<HTMLElement | null>(null), writer = ref<number | undefined>(props.here.length === 1 ? props.here[0] : props.turn)
let was: Element | null = null
onMounted(() => { was = document.activeElement; box.value?.focus({ preventScroll: true }) })
onBeforeUnmount(() => (was as HTMLElement | null)?.focus?.({ preventScroll: true }))
</script>
