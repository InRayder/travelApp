<template>
  <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖，名字、城市、片名有跳脫 -->
  <span class="long-art" :style="{ aspectRatio: kind === 'sheet' ? fact.b === 'inn' ? '600 / 900' : fact.b === 'photo' ? '600 / 940' : '600 / 960' : '1050 / 1485' }" v-html="svg"></span>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { LongFact } from '../../../utils/secretAward'
import type { LongPic } from './art'

/** 一張郵票小全張或海報。畫圖的程式用到才載入 */
const props = defineProps<{ fact: LongFact; kind: LongPic }>()
const art = shallowRef<typeof import('./art') | null>(null)
void Promise.all([import('./art'), import('@fontsource/lxgw-wenkai-tc/700.css')]).then(([m]) => { art.value = m }).catch(e => console.warn('[long] 圖載不到', e))
const svg = computed(() => art.value?.longPic(props.fact, props.kind) || '')
</script>

<style scoped>
.long-art { display: block; width: 100%; }
.long-art :deep(> svg) { display: block; width: 100%; height: 100%; border-radius: 6px; }
</style>
