<template>
  <!-- AI 查到的資料要怎麼核對：看到的原文，和它這次真的讀過的網頁 -->
  <div class="flex flex-col items-start gap-1.5 text-xs text-[#55504A] max-w-full" data-test="evidence">
    <p v-if="quote" data-test="evidence-quote">AI 看到的原文：「{{ quote }}」<span class="block text-[#6E695F]">打開網頁搜尋這句，找得到才算數。</span></p>
    <template v-if="pages?.length">
      <a v-for="(p, i) in pages" :key="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#F4F0E4] font-bold max-w-full min-w-0" data-test="evidence-page" @click.stop>
        <font-awesome-icon icon="fa-solid fa-link" class="shrink-0 text-[#8A8478]" /><span class="truncate">AI 讀過的網頁{{ pages.length > 1 ? ` ${i + 1}` : '' }} {{ p.host }}</span>
      </a>
    </template>
    <p v-else class="text-[#B4533A]" data-test="evidence-none">AI 沒有附上對得到的網頁，先當作不確定，用「找官網」自己查。</p>
  </div>
</template>

<script setup lang="ts">
import type { SourcePage } from '../../utils/aiSources'

defineProps<{ quote?: string; pages?: SourcePage[] }>()
</script>
