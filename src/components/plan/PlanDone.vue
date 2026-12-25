<template>
  <div class="flex flex-col gap-4 md:max-w-[680px] md:mx-auto" data-test="plan-done">
    <div class="rounded-3xl overflow-hidden bg-[#BFE0EC]"><FlightScene :busy="false" /></div>
    <div><p class="text-lg font-bold">{{ summary }}</p><p class="text-[15px] text-[#5F5A50]">行前清單也一起建好了，下一步可以去收行李。</p></div>
    <button type="button" :class="BTN_MAIN" data-test="plan-go-trip" @click="router.push('/')">看行程</button>
    <button type="button" :class="BTN_SUB" class="!h-12" data-test="plan-go-pack" @click="router.push('/checklist')">去收行李</button>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import FlightScene from '../mascot/FlightScene.vue'
import { BTN_MAIN, BTN_SUB } from './planFlow'

defineProps<{ summary: string }>()
const router = useRouter()
</script>
