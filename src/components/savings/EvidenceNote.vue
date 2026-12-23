<template>
  <!-- AI 說從網頁看到的原文，和官網以外的參考網頁：給使用者核對用 -->
  <div v-if="quote || link" class="flex flex-col items-start gap-1.5 text-xs text-[#55504A] max-w-full">
    <p v-if="quote" data-test="evidence-quote">AI 看到的原文：「{{ quote }}」<span class="block text-[#6E695F]">打開網頁搜尋這句，找得到才算數。</span></p>
    <a v-if="link" :href="link" target="_blank" rel="noopener noreferrer" class="underline break-all" data-test="evidence-reference">參考網頁 {{ hostOf(link) }}</a>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { hostOf } from '../../utils/passCalc'
import { safeUrl } from '../../utils/lastTrain'

const props = defineProps<{ quote?: string; reference?: string }>()
const link = computed(() => safeUrl(props.reference))
</script>
