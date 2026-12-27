<template>
  <!-- 手機行程頁的兩個習慣：日期列寫法、一站往左滑做什麼 -->
  <div>
    <h3 class="mb-2 text-[15px] font-black">日期列怎麼顯示</h3>
    <DayLabelPick />
    <h3 class="mt-5 mb-2 text-[15px] font-black">行程裡，一站往左滑</h3>
    <div class="flex gap-2" role="radiogroup" aria-label="一站往左滑做什麼">
      <button v-for="k in SWIPE_LEFT" :key="k" type="button" role="radio" :aria-checked="quickPrefs.left === k" class="flex-1 h-11 rounded-2xl text-[15px] font-bold" :class="quickPrefs.left === k ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :data-test="`quick-left-${k}`" @click="saveQuick({ left: k })">{{ QUICK_ACTIONS.find(a => a.id === k)!.label }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { quickPrefs, saveQuick } from '../../services/quick'
import { QUICK_ACTIONS, SWIPE_LEFT } from '../../utils/quickPrefs'
import DayLabelPick from './DayLabelPick.vue'
</script>
