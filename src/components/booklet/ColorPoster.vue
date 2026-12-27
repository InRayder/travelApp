<template>
  <!-- 背面的大張著色，固定 1188 × 840 -->
  <div class="relative w-[1188px] h-[840px] overflow-hidden bg-[#FFFEFA] text-[#2E2C29]">
    <p class="absolute left-10 top-8 text-[28px] font-black">塗完拍一張，貼進旅行手札</p>
    <div class="line-art absolute inset-x-8 bottom-8 flex justify-evenly items-end"><div v-for="(d, i) in dolls" :key="i" class="poster" :style="{ width: `${1080 / dolls.length}px` }" v-html="d"></div></div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { dollArt } from './bookArt'
import { BOOK } from './useBook'

const book = inject(BOOK)!
const dolls = computed(() => {
  const all = book.value.people.slice(0, 4).map(p => dollArt(p.outfit))
  return all.length > 1 ? all : [...all, dollArt({ hat: 'towel', body: 'happi' }), dollArt({ hat: 'knit', neck: 'scarf' })]
})
</script>

<style scoped>.poster :deep(svg) { width: 100%; height: 690px; }</style>
