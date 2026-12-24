<template>
  <!-- 一張貼紙的細節：怎麼拿到的、去過哪些 -->
  <transition name="slide-up">
    <div v-if="card" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="sticker-sheet" @keydown.esc="emit('close')">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div ref="box" tabindex="-1" class="relative w-full sm:max-w-md max-h-[88dvh] overflow-y-auto bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] outline-none" role="dialog" aria-modal="true" :aria-label="card.title">
        <button type="button" class="absolute right-3 top-3 w-11 h-11 rounded-full text-[#6E695F]" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        <StickerArt :info="card.info" :off="!card.sticker" class="w-44 mx-auto" />
        <h3 class="mt-3 text-center text-xl font-black">{{ card.title }}</h3>
        <p class="mt-1 text-center text-sm text-[#5F5B52]" data-test="sticker-how">{{ card.how }}</p>
        <p v-if="card.sticker" class="mt-3 text-center text-sm font-bold" data-test="sticker-got">
          {{ dateText(card.sticker.date) }} 拿到<template v-if="card.sticker.tripTitle">・{{ card.sticker.tripTitle }}</template>
        </p>
        <div v-if="card.goal" class="mt-4">
          <div class="flex justify-between text-sm"><span>{{ card.sticker ? '目前' : '進度' }}</span><b class="tabular-nums">{{ Math.floor(card.have || 0).toLocaleString() }} / {{ card.goal.toLocaleString() }} {{ card.unit }}</b></div>
          <div class="mt-1.5 h-2.5 rounded-full bg-[#EDE6D3] overflow-hidden"><div class="h-full rounded-full bg-[#E6B422]" :style="{ width: `${Math.min(100, (card.have || 0) / card.goal * 100)}%` }"></div></div>
        </div>
        <section v-if="card.places.length" class="mt-5">
          <h4 class="text-sm font-black">去過的地方 <span class="font-normal text-[#6E695F]">{{ card.places.length }} 個</span></h4>
          <ul class="mt-1.5 rounded-2xl bg-white border border-[#EDE6D3] divide-y divide-[#F1EBDB]">
            <li v-for="p in card.places.slice(0, limit)" :key="p.name" class="px-3.5 py-2.5">
              <span class="block text-sm font-bold">{{ p.name }}</span>
              <span class="block text-xs text-[#6E695F]">{{ dateText(p.date) }}・{{ p.tripTitle }}</span>
            </li>
          </ul>
          <button v-if="card.places.length > limit" type="button" class="mt-1 w-full h-11 text-sm font-bold text-[#8A6A06]" @click="limit = 9999">再看 {{ card.places.length - limit }} 個</button>
        </section>
        <p v-if="card.sticker" class="mt-4 text-center text-xs text-[#6E695F]">可以貼在旅行手札：「貼紙」裡的「收集到的」。</p>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import type { StickerInfo } from '../../utils/badge'
import type { CollectedPlace, Sticker } from '../../utils/collection'
import StickerArt from './StickerArt.vue'

/** how：怎麼拿到 */
export interface StickerCard { title: string; how: string; info: StickerInfo; sticker: Sticker | null; places: CollectedPlace[]; have?: number; goal?: number; unit?: string }
const props = defineProps<{ card: StickerCard | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { zIndex } = useDynamicZIndex(computed(() => !!props.card))
const box = ref<HTMLElement | null>(null), limit = ref(8)
watch(() => props.card, async c => { limit.value = 8; if (c) { await nextTick(); box.value?.focus({ preventScroll: true }) } })
const dateText = (iso: string) => (iso ? `${Number(iso.slice(0, 4))}/${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')
</script>
