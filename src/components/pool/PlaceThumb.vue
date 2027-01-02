<template>
  <span class="relative block overflow-hidden bg-gradient-to-br text-white" :class="place.color || 'from-[#7FA99B] to-[#3F6472]'" aria-hidden="true">
    <span v-if="place.image" class="absolute inset-0 bg-cover bg-center" :style="{ backgroundImage: cssImage(place.image) }"></span>
    <span v-else class="absolute inset-0 grid place-items-center"><font-awesome-icon :icon="place.icon || 'fa-solid fa-location-dot'" /></span>
  </span>
</template>

<script setup lang="ts">
import { cssImage } from '../../utils/cssImage'
/** 投票用的小圖：不登入的人手上沒有整份攻略，只有圖或圖示 */
defineProps<{ place: { image?: string; color?: string; icon?: string } }>()
</script>
