<template>
  <!-- 圖鑑：去過的城市可以轉的模型，天氣自己換 -->
  <div v-if="!broken" data-test="city-model">
    <CityStage :name="name" :label="name" :wx="LOOKS[at].wx" :hour="LOOKS[at].hour" @fail="broken = true" />
    <div class="mt-2 grid grid-cols-6 gap-1 px-4" role="group" aria-label="換天氣">
      <button v-for="(l, i) in LOOKS" :key="l.label" type="button" class="h-12 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-0.5" :class="i === at ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :aria-pressed="i === at" @click="at = i">
        <font-awesome-icon :icon="l.icon" class="text-base" :class="i === at ? 'text-[#F3D06B]' : 'text-[#8A6A06]'" />{{ l.label }}
      </button>
    </div>
    <p class="mt-2 px-4 text-center text-xs text-[#5F5B52]">{{ cityModel(name) }}。左右滑可以轉</p>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Wx } from '../../city3d/stage'
import { cityModel } from '../../data/cityModels'
import CityStage from './CityStage.vue'

const props = defineProps<{ name: string }>()
const LOOKS: { label: string; icon: string; wx: Wx; hour: number }[] = [
  { label: '晴', icon: 'fa-solid fa-sun', wx: '晴', hour: 12 },
  { label: '雨', icon: 'fa-solid fa-cloud-showers-heavy', wx: '雨', hour: 15 },
  { label: '雪', icon: 'fa-solid fa-snowflake', wx: '雪', hour: 12 },
  { label: '霧', icon: 'fa-solid fa-smog', wx: '霧', hour: 9 },
  { label: '傍晚', icon: 'fa-solid fa-mountain-sun', wx: '晴', hour: 18 },
  { label: '晚上', icon: 'fa-solid fa-moon', wx: '晴', hour: 21 },
]
const at = ref(0), broken = ref(false)
watch(() => props.name, () => { at.value = 0 })
</script>
