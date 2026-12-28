<template>
  <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖，名字和地點有跳脫 -->
  <span class="award" :style="{ aspectRatio: film ? '1050 / 1485' : '1160 / 430' }" v-html="svg"></span>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { FilmFact, TicketFact } from '../../../utils/secretAward'

const props = defineProps<{ film?: FilmFact; ticket?: TicketFact; hide?: boolean }>()
const art = shallowRef<typeof import('./posterArt') | null>(null)
void import('./posterArt').then(m => { art.value = m }).catch(e => console.warn('[award] 圖載不到', e))
const svg = computed(() => !art.value ? '' : props.film ? art.value.poster(props.film, false, props.hide) : props.ticket ? art.value.ticket(props.ticket, props.hide) : '')
</script>

<style scoped>
.award { display: block; width: 100%; }
.award :deep(> svg) { display: block; width: 100%; height: 100%; }
</style>
