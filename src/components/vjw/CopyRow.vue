<template>
  <!-- 官方網站的一格：左邊是它的欄位名稱，右邊複製。自己選的那種沒有複製 -->
  <li class="py-2.5 flex items-center gap-3 border-b border-[#F1ECDD] last:border-0" :data-test="`vjw-${id}`">
    <span class="flex-1 min-w-0">
      <span class="block text-[13px] text-[#6E695F]">{{ label }}</span>
      <b class="block text-[17px] leading-snug break-words" :class="value ? '' : 'text-[#A63D2A]'">{{ value ? show || value : '行程裡沒有，請自己填' }}</b>
      <span v-if="hint" class="block text-[13px] leading-snug text-[#6E695F]">{{ hint }}</span>
    </span>
    <span v-if="pick && value" class="shrink-0 text-sm text-[#6E695F]">用選的</span>
    <button v-else-if="value" type="button" class="shrink-0 min-w-[84px] h-11 px-3 rounded-xl text-[15px] font-bold flex items-center justify-center gap-1.5" :class="done ? 'bg-[#E3F1E4] text-[#2F6B3A]' : 'bg-[#F3ECDA]'" :aria-label="`${done ? '再複製一次' : '複製'}${label}`" @click="copy">
      <font-awesome-icon :icon="done ? 'fa-solid fa-check' : 'fa-solid fa-copy'" class="text-sm" />{{ done ? '複製過' : '複製' }}
    </button>
  </li>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useNotificationStore } from '../../stores/notification'

const props = defineProps<{ id: string; label: string; value: string; show?: string; hint?: string; pick?: boolean }>()
/** 切去官方網站再回來，看得出填到哪一格 */
const done = ref(false)
watch(() => props.value, () => { done.value = false })
async function copy() {
  try { await navigator.clipboard.writeText(props.value); done.value = true }
  catch { useNotificationStore().add('不能自動複製，請長按那一格的字來複製', 'info', 5000) }
}
</script>
