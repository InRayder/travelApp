<template>
  <!-- 怎麼贏、星星怎麼算。給 uid 就是蓋著看的那一份 -->
  <details class="fold text-left text-[#2E2C29]" data-test="how-to-win"><summary>怎麼贏、星星怎麼算</summary>
    <p class="mt-2 leading-relaxed font-bold">{{ goal.win }}</p>
    <ul class="mt-1.5 grid gap-1"><li v-for="[t, n] in goal.stars" :key="t" class="flex gap-3 leading-snug"><span class="flex-1">{{ t }}</span><b class="shrink-0">{{ n }} <span class="star">★</span></b></li></ul>
    <p class="mt-1.5 text-[15px] text-[#6A645A]">小遊戲、突發事件和全隊目標的星星另外加。{{ day.mode === 'script' && !uid ? '有的角色目標不一樣，會寫在自己的本子裡。' : '' }}</p>
  </details>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SecretDay } from '../../utils/secret'
import { goalOf } from './story'

const props = defineProps<{ day: SecretDay; uid?: string }>()
const goal = computed(() => goalOf(props.day, props.uid))
</script>
