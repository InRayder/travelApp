<template>
  <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖，名字和城市有跳脫 -->
  <span class="solo-art" :style="{ aspectRatio: kind === 'sheet' ? '600 / 880' : '1050 / 1485' }" v-html="svg"></span>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { SoloFact } from '../../../utils/secretAward'
import type { SoloPic } from './soloArt'

/** 一張郵票小全張或海報。畫圖的程式用到才載入 */
const props = defineProps<{ fact: SoloFact; kind: SoloPic }>()
const art = shallowRef<typeof import('./soloArt') | null>(null)
void Promise.all([import('./soloArt'), import('@fontsource/lxgw-wenkai-tc/700.css')]).then(([m]) => { art.value = m }).catch(e => console.warn('[solo] 圖載不到', e))
const svg = computed(() => art.value?.soloPic(props.fact, props.kind) || '')
</script>

<style scoped>
.solo-art { display: block; width: 100%; }
.solo-art :deep(> svg) { display: block; width: 100%; height: 100%; border-radius: 6px; }
</style>
