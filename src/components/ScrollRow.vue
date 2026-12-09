<template>
  <!-- 可左右捲動的一列：手機用手指滑；電腦可用滑鼠滾輪、拖曳或兩側箭頭，選中的項目會自動捲進畫面 -->
  <div class="relative min-w-0" :class="wrapClass">
    <div
      ref="el"
      v-bind="$attrs"
      class="overflow-x-auto hide-scrollbar"
      :class="[rowClass, dragging ? 'cursor-grabbing' : canScroll ? 'cursor-grab' : '']"
      data-test="scroll-row"
      @scroll.passive="update"
      @wheel="onWheel"
      @pointerdown="onDown"
      @click.capture="onClickCapture"
    >
      <slot />
    </div>
    <button
      v-show="atStart === false"
      type="button"
      class="scroll-arrow left-0 prev"
      aria-label="往前捲"
      data-test="scroll-row-prev"
      @click="page(-1)"
    ><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
    <button
      v-show="atEnd === false"
      type="button"
      class="scroll-arrow right-0 justify-end next"
      aria-label="往後捲"
      data-test="scroll-row-next"
      @click="page(1)"
    ><font-awesome-icon icon="fa-solid fa-chevron-right" /></button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  /** 改變時把 activeSelector 對到的項目捲進畫面（通常傳目前選的天數） */
  activeKey?: number | string
  activeSelector?: string
  rowClass?: string
  wrapClass?: string
}>()

const el = ref<HTMLElement | null>(null)
const atStart = ref<boolean | null>(null)
const atEnd = ref<boolean | null>(null)
const canScroll = computed(() => atStart.value === false || atEnd.value === false)

function update() {
  const e = el.value
  if (!e) return
  const overflow = e.scrollWidth - e.clientWidth > 2
  atStart.value = overflow ? e.scrollLeft <= 2 : null
  atEnd.value = overflow ? e.scrollLeft + e.clientWidth >= e.scrollWidth - 2 : null
}

function page(dir: 1 | -1) {
  const e = el.value
  if (!e) return
  e.scrollBy({ left: dir * Math.max(120, e.clientWidth * 0.7), behavior: 'smooth' })
}

/** 一般滑鼠只有直向滾輪：沒有橫向移動時，把直向轉成橫捲；捲到底就放行，讓頁面照常捲 */
function onWheel(ev: WheelEvent) {
  const e = el.value
  if (!e || Math.abs(ev.deltaX) >= Math.abs(ev.deltaY) || ev.shiftKey) return
  const max = e.scrollWidth - e.clientWidth
  if (max <= 2) return
  const next = Math.min(max, Math.max(0, e.scrollLeft + ev.deltaY))
  if (next === e.scrollLeft) return
  ev.preventDefault()
  e.scrollLeft = next
}

// 滑鼠拖曳（觸控交給瀏覽器原生的滑動）
const dragging = ref(false)
let startX = 0
let startLeft = 0
let moved = false
function onDown(ev: PointerEvent) {
  if (ev.pointerType !== 'mouse' || ev.button !== 0 || !el.value || !canScroll.value) return
  startX = ev.clientX
  startLeft = el.value.scrollLeft
  moved = false
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp, { once: true })
}
function onMove(ev: PointerEvent) {
  if (!el.value) return
  const dx = ev.clientX - startX
  if (!moved && Math.abs(dx) < 6) return
  moved = true
  dragging.value = true
  el.value.scrollLeft = startLeft - dx
}
function onUp() {
  window.removeEventListener('pointermove', onMove)
  dragging.value = false
}
/** 拖曳結束那一下不要當成點擊 */
function onClickCapture(ev: MouseEvent) {
  if (moved) {
    ev.stopPropagation()
    ev.preventDefault()
    moved = false
  }
}

function revealActive(smooth = true) {
  const e = el.value
  if (!e) return
  const item = e.querySelector<HTMLElement>(props.activeSelector || '[aria-selected="true"]')
  if (!item) return
  const left = item.offsetLeft - e.offsetLeft
  const pad = 40
  if (left < e.scrollLeft + pad) e.scrollTo({ left: Math.max(0, left - pad), behavior: smooth ? 'smooth' : 'auto' })
  else if (left + item.offsetWidth > e.scrollLeft + e.clientWidth - pad) {
    e.scrollTo({ left: left + item.offsetWidth - e.clientWidth + pad, behavior: smooth ? 'smooth' : 'auto' })
  }
}

watch(() => props.activeKey, () => nextTick(() => revealActive()))

let ro: ResizeObserver | null = null
let mo: MutationObserver | null = null
onMounted(() => {
  update()
  nextTick(() => revealActive(false))
  if (typeof ResizeObserver !== 'undefined' && el.value) {
    ro = new ResizeObserver(update)
    ro.observe(el.value)
  }
  if (typeof MutationObserver !== 'undefined' && el.value) {
    mo = new MutationObserver(update)
    mo.observe(el.value, { childList: true })
  }
})
onBeforeUnmount(() => {
  ro?.disconnect()
  mo?.disconnect()
  window.removeEventListener('pointermove', onMove)
})

defineExpose({ el, update, revealActive })
</script>

<style scoped>
.scroll-arrow {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2.75rem;
  display: none;
  align-items: center;
  padding: 0 0.5rem;
  color: #2e2c29;
  z-index: 1;
}
button.scroll-arrow { background: linear-gradient(to right, var(--row-bg, #fdfcf6) 55%, transparent); }
button.scroll-arrow.next { background: linear-gradient(to left, var(--row-bg, #fdfcf6) 55%, transparent); }
/* 只有能 hover 的裝置（滑鼠）才顯示箭頭，手機照舊用滑的 */
@media (hover: hover) and (pointer: fine) {
  .scroll-arrow { display: flex; }
}
</style>
