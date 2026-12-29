<template>
  <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
  <div class="who" v-html="him(on, { fresh, light, meet })"></div>
</template>

<script setup lang="ts">
import type { Outfit } from '../../../utils/wardrobe'
import { him } from './soloArt'

defineProps<{ on: Outfit; fresh?: string; light?: boolean; meet?: boolean }>()
</script>
