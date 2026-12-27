<template>
  <!-- 一張 A4 正面：八頁拼在一起，固定 1188 × 840。上排倒著印，折好就會正過來 -->
  <div class="relative w-[1188px] h-[840px] bg-white">
    <div v-for="(n, i) in SHEET_ORDER" :key="n" class="absolute" :class="{ 'rotate-180': i < 4 }" :style="{ left: `${(i % 4) * PAGE_W}px`, top: i < 4 ? '0' : `${PAGE_H}px` }" :data-sheet-page="n">
      <PocketPage :page="n === 1 ? 'cover' : n === 8 ? 'back' : pages[n - 2]" :who="who" :no="n === 1 || n === 8 ? 0 : n" :volume="volume" :qr="qr" />
    </div>
    <i v-for="x in 3" :key="x" class="fold" :style="{ left: `${x * PAGE_W}px`, top: 0, height: '840px', borderLeftWidth: '1.5px' }"></i>
    <i class="fold" :style="{ left: 0, top: `${PAGE_H}px`, width: '1188px', borderTopWidth: '1.5px' }"></i>
    <i class="absolute bg-[#D23F45]" :style="{ left: `${PAGE_W}px`, top: `${PAGE_H - 1.5}px`, width: `${PAGE_W * 2}px`, height: '3px' }"></i>
  </div>
</template>

<script setup lang="ts">
import { PAGE_H, PAGE_W, SHEET_ORDER, type InnerPage } from '../../utils/booklet'
import PocketPage from './PocketPage.vue'

defineProps<{ pages: InnerPage[]; who: number; volume?: string; qr?: string }>()
</script>

<style scoped>.fold { position: absolute; border: 0 dashed rgba(46, 44, 41, 0.35); }</style>
