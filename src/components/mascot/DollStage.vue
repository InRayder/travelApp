<template>
  <!-- 衣櫃的舞台：背景＋阿琵。平常會呼吸、眨眼、晃東西，換裝和點一下時有反應 -->
  <button ref="el" type="button" class="ap-scene block w-full overflow-hidden focus-visible:outline-3 focus-visible:outline-[#2E7DD1]" :class="{ 'ap-rest': !awake }" :aria-label="`${outfitLabel(on)}。點一下會跳`" data-test="doll-stage" @click="act('jump')">
    <!-- eslint-disable vue/no-v-html -- 都是 App 自己畫的圖 -->
    <svg viewBox="0 0 362 280" preserveAspectRatio="xMidYMax slice" class="block w-full h-full" aria-hidden="true">
      <g :key="bg" v-html="backdrop(bg, true)"></g>
      <ellipse cx="177" cy="250" rx="58" ry="7" fill="#20303A" opacity=".18" />
      <g transform="translate(87 66) scale(.9)"><g class="ap-do" :class="doing && `ap-do-${doing}`" @animationend="ended"><g class="ap-hop" v-html="art"></g></g></g>
    </svg>
    <!-- eslint-enable vue/no-v-html -->
  </button>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useOnScreen } from '../../composables/useOnScreen'
import { outfitLabel, type Outfit } from '../../utils/wardrobe'
import type { Slot } from '../../data/wardrobe'
import { backdrop, dollInner } from './doll'
import './mascot.css'

const props = defineProps<{ on: Outfit; bg: string }>()
const el = ref<HTMLElement | null>(null), awake = useOnScreen(el)
const art = computed(() => dollInner(props.on, true))

const doing = ref('')
const REACT: Record<Slot, string> = { hat: 'nod', face: 'nod', neck: 'nod', body: 'twist', back: 'twist', hand: 'jump', feet: 'step' }
async function act(what: string) { doing.value = ''; await nextTick(); void el.value?.getBoundingClientRect(); doing.value = what }
const ended = (e: AnimationEvent) => { if (e.animationName.startsWith('ap-do-')) doing.value = '' }
defineExpose({ react: (slot: Slot) => act(REACT[slot]), jump: () => act('jump') })
</script>
