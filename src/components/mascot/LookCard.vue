<template>
  <!-- 一套穿搭的小圖：背景裁成方形，阿琵站中間 -->
  <!-- eslint-disable-next-line vue/no-v-html -- 都是 App 自己畫的圖 -->
  <svg viewBox="41 0 280 280" aria-hidden="true" v-html="art"></svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Outfit } from '../../utils/wardrobe'
import { backdropStill } from './backdrop'
import { dollInner } from './doll'

const props = defineProps<{ on: Outfit; bg: string }>()
const art = computed(() => `${backdropStill(props.bg)}<g transform="translate(87 66) scale(.9)">${dollInner(props.on)}</g>`)
</script>
