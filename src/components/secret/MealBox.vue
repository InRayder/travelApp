<template>
  <!-- 餐桌諜對諜：吃飯時才出現在蓋住的那一頁裡 -->
  <div class="rounded-2xl bg-[#DDEBD9] text-[#2E2C29] px-4 py-3">
    <b>餐桌諜對諜</b><p class="text-lg leading-snug">{{ MEALS[meal] }}</p><p class="text-sm">這餐偷偷騙別人做這個動作，被騙的人承認才算。吃完了，你騙到幾個人？</p>
    <div class="mt-2 grid grid-cols-3 gap-2"><button v-for="n in [0, 1, 2]" :key="n" type="button" class="min-h-11 rounded-xl border-2" :class="day.meal[uid] === n ? 'border-[#3F6B57] bg-white font-bold' : 'border-[#3F6B57]/30'" :aria-pressed="day.meal[uid] === n" :disabled="busy" @click="run(() => setMeal(day.date, uid, n))">{{ n ? `${n} 個` : '沒有' }}</button></div>
  </div>
</template>

<script setup lang="ts">
import { MEALS } from '../../data/secretTasks'
import { setMeal } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { useAct } from './useAct'

defineProps<{ day: SecretDay; uid: string; meal: number }>()
const { busy, run } = useAct()
</script>
