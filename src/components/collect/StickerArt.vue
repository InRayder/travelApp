<template>
  <!-- 一張收集到的貼紙；off 是還沒拿到，變成淡淡的灰色 -->
  <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖，地名有跳脫 -->
  <span class="sticker" :class="{ off }" aria-hidden="true" v-html="svg"></span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { StickerInfo } from '../../utils/badge'
import { loadStickerArt, stickerSvg } from './stickerArt'

const props = defineProps<{ info: StickerInfo; off?: boolean }>()
void loadStickerArt().catch(e => console.warn('[sticker] 圖載不到', e))
const svg = computed(() => stickerSvg(props.info))
</script>

<style scoped>
.sticker { display: block; aspect-ratio: 1; }
.sticker :deep(> svg) { display: block; width: 100%; height: 100%; filter: drop-shadow(0 1px 1.5px #0003); }
.sticker.off { filter: grayscale(1); opacity: .34; }
</style>
