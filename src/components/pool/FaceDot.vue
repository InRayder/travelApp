<template>
  <span class="relative w-[24px] h-[24px] shrink-0 rounded-full grid place-items-center text-[11px] font-bold text-white border-[1.5px] border-[#FDFCF6]" :style="{ background: voterTone(id) }" aria-hidden="true">{{ [...name].slice(-1)[0] }}<font-awesome-icon v-if="star" icon="fa-solid fa-star" class="star absolute -top-1 -right-1 text-[10px] text-[#E6B422]" /></span>
</template>

<script setup lang="ts">
import { voterTone } from '../../utils/voterTone'
/** 一個人：名字的最後一個字，最想去的多一顆星 */
defineProps<{ id: string; name: string; star?: boolean }>()
</script>

<style scoped>
.star { stroke: #FDFCF6; stroke-width: 60px; paint-order: stroke; }
</style>
