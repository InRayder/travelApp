<template>
  <!-- 開著範例行程就有：回第一個畫面試別的。第一次用：換成自己的；已經有自己的行程：想拿來用就複製一份 -->
  <div class="min-h-[52px] p-1 rounded-2xl bg-[#2E2C29] text-white flex items-center gap-1 md:gap-2 md:shadow-lg" data-test="example-band">
    <button type="button" class="shrink-0 h-11 px-3 rounded-xl bg-white/15 text-[15px] font-bold whitespace-nowrap" data-test="example-again" @click="emit('again')"><font-awesome-icon icon="fa-solid fa-chevron-left" class="text-xs mr-1" />試別的</button>
    <span class="flex-1 min-w-0 px-1.5 leading-snug" data-test="example-hint"><b class="block text-[13px]">這是範例行程</b><span v-if="hint" class="block text-[13px]">{{ hint }}</span></span>
    <RouterLink v-if="trial" to="/plan" class="shrink-0 h-11 px-3 rounded-xl bg-[#E6B422] text-[#2E2C29] text-[15px] font-bold grid place-items-center whitespace-nowrap" data-test="example-own">換成我的</RouterLink>
    <button v-else type="button" class="shrink-0 h-11 px-3 rounded-xl bg-[#E6B422] text-[#2E2C29] text-[15px] font-bold whitespace-nowrap" data-test="example-copy" @click="emit('copy')">複製一份</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const emit = defineEmits<{ again: []; copy: [] }>()
const props = defineProps<{ /** 第一次用，還沒有自己的行程 */ trial: boolean }>()
const route = useRoute()
/** 每個功能只提示一件事 */
const HINTS: Record<string, string> = { '/': '點一站，看細節', '/today': '到了就按「到了」', '/accounting': '往下捲，看誰要給誰', '/secret': '按住「我的任務」' }
const hint = computed(() => props.trial ? HINTS[route.path] || '' : '想拿來用，先複製')
</script>
