<template>
  <!-- 條款：手機是整頁滑上來，平板、電腦在中間。圖層要蓋過設定、第一個畫面和底部選單 -->
  <transition name="slide-up">
    <div v-if="legalSheet" class="fixed inset-0 z-[30000] flex items-stretch md:items-center justify-center md:p-6" data-test="legal-sheet" @keydown.esc.stop="closeLegal">
      <div class="absolute inset-0 bg-black/40" @click="closeLegal"></div>
      <div ref="panel" role="dialog" aria-modal="true" aria-label="隱私與條款" tabindex="-1"
        class="relative flex w-full flex-col overflow-hidden bg-[#FDFCF6] text-[#33312D] shadow-2xl outline-none md:h-[min(86vh,720px)] md:max-w-2xl md:rounded-3xl">
        <header class="shrink-0 px-5 pt-[max(12px,env(safe-area-inset-top))]">
          <button type="button" class="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-[#6E695F]" data-test="legal-close" @click="closeLegal">
            <font-awesome-icon icon="fa-solid fa-chevron-left" />返回
          </button>
        </header>
        <div ref="body" class="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(48px,env(safe-area-inset-bottom))]">
          <LegalDoc :page="legalSheet" @pick="openLegal" />
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import LegalDoc from './LegalDoc.vue'
import { closeLegal, legalSheet, openLegal } from '../composables/useLegal'

const panel = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
let from: HTMLElement | null = null
watch(legalSheet, async (page, old) => {
  if (!page) return from?.focus?.({ preventScroll: true })
  if (!old) from = document.activeElement as HTMLElement | null
  await nextTick()
  if (!old) panel.value?.focus({ preventScroll: true })
  if (body.value) body.value.scrollTop = 0
})
</script>
