<template>
  <!-- 攻略的圖：有照片放照片，沒有就用攻略自己的顏色和圖示 -->
  <span class="relative block overflow-hidden bg-gradient-to-br text-white" :class="guide.color || 'from-gray-400 to-gray-600'" aria-hidden="true">
    <span v-if="guide.thumbnail_url" class="absolute inset-0 bg-cover bg-center" :style="{ backgroundImage: `url('${guide.thumbnail_url}')` }"></span>
    <span v-else class="absolute inset-0 grid place-items-center"><font-awesome-icon :icon="guide.icon || 'fa-solid fa-location-dot'" class="drop-shadow" /></span>
  </span>
</template>

<script setup lang="ts">
import type { Guide } from '../../../stores/types'
defineProps<{ guide: Guide }>()
</script>
