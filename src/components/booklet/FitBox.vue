<template>
  <!-- 固定大小的內容（一頁、一張紙）縮放到畫面上 -->
  <div class="relative overflow-hidden shrink-0" :style="{ width: `${w * scale}px`, height: `${h * scale}px` }">
    <div class="absolute left-0 top-0 origin-top-left" :style="{ width: `${w}px`, height: `${h}px`, transform: `scale(${scale})` }"><slot /></div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ w: number; h: number; scale: number }>()
</script>
