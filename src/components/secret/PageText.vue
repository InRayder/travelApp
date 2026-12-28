<template>
  <!-- 一個人在第 s 關的那一頁。沒有說明書的人，寫這一關要做什麼 -->
  <div class="text-lg leading-snug">
    <template v-if="lines.length"><p v-for="l in lines" :key="l">{{ l }}</p><p v-if="hand?.lie?.[s]" class="mt-1 text-[15px] text-[#A5312A]">上面是真的。可以騙大家：「{{ hand.lie[s] }}」</p></template>
    <p v-else>{{ uid === clockOf(day.players, s) ? '這一關你看時間和失誤次數，大聲報給大家聽。' : '這一關換你動手。你看不到說明書，聽大家的。' }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { clockOf } from '../../utils/secretBomb'

const props = defineProps<{ day: SecretDay; uid: string; s: number }>()
const hand = computed(() => boxOn(props.day.date).hands[props.uid]), lines = computed(() => (hand.value?.pg?.[props.s] || '').split('\n').filter(Boolean))
</script>
