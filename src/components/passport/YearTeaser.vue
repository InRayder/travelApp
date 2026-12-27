<template>
  <!-- 護照最上面的入口：今年（或最近有旅行的那年）的年度回顧 -->
  <button type="button" class="relative block w-full overflow-hidden rounded-[18px] bg-[#24645B] text-left shadow-md aspect-[1080/760] sm:aspect-[1080/460]" :aria-label="`${recap.year} 年的年度回顧，${teaserLine(recap)}`" data-test="year-teaser" @click="emit('open')">
    <canvas ref="el" class="absolute inset-0 w-full h-full object-cover object-bottom" aria-hidden="true"></canvas>
    <span v-if="!ready" class="absolute inset-x-5 bottom-5 text-white"><b class="block text-xl">{{ yearTitle(recap) }}</b>{{ teaserLine(recap) }}，點開看</span>
  </button>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { homeOutfit } from '../../services/wardrobe'
import type { YearRecap } from '../../utils/yearRecap'
import { drawYearTeaser, loadYearArt, teaserLine, yearTitle } from './yearDraw'

const props = defineProps<{ recap: YearRecap }>()
const emit = defineEmits<{ open: [] }>()
const el = ref<HTMLCanvasElement | null>(null), ready = ref(false)
let turn = 0
watch(() => [JSON.stringify(props.recap), JSON.stringify(homeOutfit.value)], async () => {
  const mine = ++turn
  try {
    const card = drawYearTeaser(await loadYearArt(props.recap, homeOutfit.value))
    if (mine !== turn || !el.value) return
    el.value.width = card.width
    el.value.height = card.height
    el.value.getContext('2d')!.drawImage(card, 0, 0)
    ready.value = true
  } catch (e) { console.warn('[year] 封面畫不出來', e) }
}, { immediate: true, flush: 'post' })
</script>
