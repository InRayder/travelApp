<template>
  <TodaySheet :isOpen="isOpen" title="自訂捷徑和選單" data-test="quick-sheet" @close="emit('close')">
    <KeysEditor />
    <HabitPicks class="mt-5" />
    <div class="mt-4 flex gap-2">
      <button type="button" class="flex-1 h-11 rounded-2xl bg-[#F3ECDA] text-sm font-bold" data-test="quick-more" @click="emit('more')">排「更多」、加連結</button>
      <button type="button" class="flex-1 h-11 rounded-2xl bg-[#F3ECDA] text-sm font-bold" data-test="quick-reset" @click="saveQuick({ slots: [] })">阿琵恢復預設</button>
    </div>
    <p class="mt-3 text-[13px] text-[#6A645A]">只影響你自己。有登入的話，換手機也會跟著。</p>
    <button type="button" class="sticky bottom-0 mt-3 w-full h-[54px] rounded-[17px] bg-[#E6B422] text-lg font-black shadow-[0_8px_0_12px_#FDFCF6]" data-test="quick-done" @click="emit('close')">完成</button>
  </TodaySheet>
</template>

<script setup lang="ts">
import { saveQuick } from '../../services/quick'
import TodaySheet from '../today/TodaySheet.vue'
import HabitPicks from './HabitPicks.vue'
import KeysEditor from './KeysEditor.vue'

defineProps<{ isOpen: boolean }>()
/** more：到設定的「選單與捷徑」排其他的 */
const emit = defineEmits<{ close: []; more: [] }>()
</script>
