<template>
  <!-- AI 畫的當地景點：放進拼貼的貼紙和鐵路的月台後面 -->
  <section v-if="aiAvailable || modelValue.length" data-test="recap-landmarks">
    <h4 class="text-sm font-bold mb-1">當地特色景點</h4>
    <p class="text-xs text-[#6E695F] mb-2">不加也有固定的插圖。AI 會從這趟去過的地方挑最多 4 個來畫，用 1 次 AI，只送站名。</p>
    <div v-if="modelValue.length" class="grid grid-cols-4 gap-2 mb-2">
      <figure v-for="(l, i) in modelValue" :key="l.place" class="relative rounded-xl bg-white border border-[#EDE6D3] p-1.5 text-center">
        <img v-if="pictures[i]" :src="pictures[i]" :alt="`AI 畫的${l.place}`" class="w-full aspect-square" />
        <figcaption class="text-[10px] leading-tight truncate"><b>第 {{ l.day + 1 }} 天</b> {{ l.place }}</figcaption>
        <button type="button" class="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#2E2C29] text-white text-[11px]" :aria-label="`拿掉${l.place}`"
          data-test="recap-landmark-remove" @click="set(modelValue.filter(x => x !== l))"><font-awesome-icon icon="fa-solid fa-times" /></button>
      </figure>
    </div>
    <button v-if="aiAvailable" type="button" class="h-10 px-4 rounded-xl border border-[#EDE6D3] bg-white text-sm font-bold disabled:opacity-50" :disabled="loading"
      data-test="recap-landmarks-draw" @click="draw">
      <font-awesome-icon :icon="loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="loading" class="mr-1.5" />{{ loading ? 'AI 畫圖中，約半分鐘…' : modelValue.length ? '重畫一次' : 'AI 畫景點' }}
    </button>
    <p v-if="modelValue.length" class="mt-1.5 text-xs text-[#6E695F]">AI 畫的不一定像，不喜歡可以拿掉或重畫。只存在這台裝置。</p>
    <p v-if="error" class="mt-1.5 text-xs text-[#B5473A]" data-test="recap-landmarks-error">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError, type AiCallConfig } from '../../services/geminiClient'
import { drawLandmarks, saveLandmarks } from '../../services/landmarkAi'
import type { Landmark } from '../../utils/landmarkShapes'
import type { Recap } from '../../utils/recap'
import { landmarkPicture } from './styles/landmark'

const props = defineProps<{ modelValue: Landmark[]; recap: Recap; tripId: string; city: string; aiConfig: AiCallConfig | null }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: Landmark[]): void }>()

const aiAvailable = useAiAvailable()
const loading = ref(false)
const error = ref('')
const pictures = computed(() => props.modelValue.map(l => landmarkPicture(l)))
let ctl: AbortController | null = null

function set(list: Landmark[], tripId = props.tripId) {
  saveLandmarks(tripId, list)
  if (tripId === props.tripId) emit('update:modelValue', list)
}

async function draw() {
  if (loading.value) return
  const tripId = props.tripId
  ctl = new AbortController()
  loading.value = true
  error.value = ''
  try {
    set(await drawLandmarks(props.recap, props.city, { config: props.aiConfig, signal: ctl.signal }), tripId)
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') error.value = err.message
  } finally {
    loading.value = false
  }
}
onBeforeUnmount(() => ctl?.abort())
</script>
