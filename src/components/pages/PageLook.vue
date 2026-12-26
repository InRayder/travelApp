<template>
  <!-- 名稱、圖示、顏色 -->
  <div class="space-y-2">
    <label class="block text-xs font-bold text-[#6E695F]" for="page-name">名稱</label>
    <input id="page-name" v-model="look.name" :maxlength="PAGE_LIMITS.name" class="w-full h-11 px-3 rounded-xl border border-[#E6DDC8] bg-white text-base outline-none focus:border-[#E6B422]" data-test="page-name" />
    <div class="text-xs font-bold text-[#6E695F]">圖示和顏色</div>
    <div class="flex flex-wrap gap-1.5">
      <button v-for="i in PAGE_ICONS" :key="i" type="button" class="w-11 h-11 rounded-xl text-[#2E2C29] border-2" :class="look.icon === i ? 'border-[#2E2C29]' : 'border-transparent'" :style="{ background: look.color }" :aria-label="`圖示 ${i}`" :aria-pressed="look.icon === i" @click="look.icon = i"><font-awesome-icon :icon="`fa-solid fa-${i}`" /></button>
    </div>
    <div class="flex flex-wrap gap-1.5">
      <button v-for="(c, n) in PAGE_COLORS" :key="c" type="button" class="w-11 h-11 rounded-full border-2" :class="look.color === c ? 'border-[#2E2C29]' : 'border-[#E6DDC8]'" :style="{ background: c }" :aria-label="`顏色 ${n + 1}`" :aria-pressed="look.color === c" @click="look.color = c"></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { PAGE_COLORS, PAGE_ICONS, PAGE_LIMITS } from '../../../shared/pageSpec'
const look = defineModel<{ name: string; icon: string; color: string }>({ required: true })
</script>
