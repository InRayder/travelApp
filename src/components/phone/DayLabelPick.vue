<template>
  <div class="flex gap-2" role="radiogroup" aria-label="日期列怎麼顯示" data-test="day-label">
    <button v-for="l in DAY_LABELS" :key="l.id" type="button" role="radio" :aria-checked="quickPrefs.label === l.id"
      class="flex-1 min-w-0 rounded-2xl py-2 px-1 leading-tight" :class="quickPrefs.label === l.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'"
      :data-test="`day-label-${l.id}`" @click="saveQuick({ label: l.id })">
      <span class="block text-[13px]">{{ l.name }}</span>
      <b class="block text-lg tabular-nums">{{ dayText(sample.dateStr, sample.i, l.id)[0] }}</b>
      <span class="block text-[13px] tabular-nums">{{ dayText(sample.dateStr, sample.i, l.id)[1] }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { quickPrefs, saveQuick } from '../../services/quick'
import { useTripStore } from '../../stores/trip'
import { dayText } from '../../utils/dayLabel'
import { DAY_LABELS } from '../../utils/quickPrefs'

const store = useTripStore()
/** 用第 2 天當例子，日期和第幾天才不會一樣 */
const sample = computed(() => { const i = store.days.length > 1 ? 1 : 0; return { i, dateStr: store.days[i]?.dateStr || '1/5 (二)' } })
</script>
