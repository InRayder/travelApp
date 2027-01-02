<template>
  <!-- 立體小城市：左右滑可以轉，慢慢轉阿琵用走的，轉快了牠會飛 -->
  <div class="relative overflow-hidden transition-colors duration-500" :class="sky.dark ? 'text-[#FFFDF6]' : 'text-[#2E2C29]'" :style="{ backgroundColor: sky.sky }" data-test="city-stage">
    <slot />
    <div ref="box" class="stage" tabindex="0" role="img" :aria-label="`${label || '這裡'}的立體小城市，${wx}。左右滑或按左右鍵可以轉`"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @keydown="key">
      <canvas ref="canvas" class="absolute inset-0 w-full h-full transition-opacity duration-300" :class="ready ? '' : 'opacity-0'"></canvas>
      <p v-if="!ready" class="absolute inset-0 grid place-items-center text-sm" role="status">小城市載入中…</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { arrive } from '../../services/arrive'
import type { Sky, Stage, Wx } from '../../city3d/stage'

const props = withDefaults(defineProps<{ name: string; base?: string; country?: string; label?: string; wx: Wx; hour: number }>(), { base: '', country: 'jp', label: '' })
const emit = defineEmits<{ fail: [] }>()
const box = ref<HTMLElement | null>(null), canvas = ref<HTMLCanvasElement | null>(null), ready = ref(false)
const sky = ref<Sky>({ sky: '#BFE0EC', night: 0, dark: false })
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

let stage: Stage | null = null, gone = false, frame = 0, last = 0, need = true, seen = true, speed = 0
let drag: { x: number; rot: number; at: number } | null = null
const stops: (() => void)[] = []

/** 一秒畫 30 張就夠，手指在轉的時候才全速；看不到、切到別的 App 就不畫 */
let slow = 0, lite = false
function loop(ms: number) {
  frame = requestAnimationFrame(loop)
  if (!stage || !seen || arrive.show || document.hidden || (calm && !need) || (!drag && Math.abs(speed) < .0005 && ms - last < 30)) return
  const gap = ms - last
  if (!drag && speed) {
    const n = Math.min(4, gap / 33)
    stage.rot += speed * n
    speed *= .92 ** n
    if (Math.abs(speed) < .0005) speed = 0
  }
  last = ms; need = false
  stage.draw(calm ? 2 : ms / 1000)
  // 連續跑不動就把畫質降一級，只降一次
  slow = gap > 60 && gap < 500 ? slow + 1 : Math.max(0, slow - 1)
  if (!lite && slow > 12) { lite = true; stage.lite() }
}

function city() {
  if (!stage) return
  stage.rot = 0
  stage.setCity(props.name, props.base, props.country, props.label)
  look()
}
function look() {
  if (!stage) return
  sky.value = stage.set({ hour: props.hour, wx: props.wx })
  need = true
}
watch(() => [props.name, props.base], city)
watch(() => [props.hour, props.wx], look)

onMounted(async () => {
  if (!('WebGL2RenderingContext' in window)) return emit('fail')
  try {
    const m = await import('../../city3d/stage')
    if (gone || !canvas.value || !box.value) return
    sky.value = m.skyAt(props.hour, props.wx)
    stage = new m.Stage(canvas.value, { dpr: Math.min(2, devicePixelRatio || 1) })
    stage.calm = calm
    const fit = () => { if (box.value?.clientWidth) { stage?.size(box.value.clientWidth, box.value.clientHeight); need = true } }
    fit()
    const size = new ResizeObserver(fit), view = new IntersectionObserver(e => { seen = e[0].isIntersecting })
    size.observe(box.value); view.observe(box.value)
    stops.push(() => size.disconnect(), () => view.disconnect())
    city()
    stage.draw(performance.now() / 1000)
    ready.value = true
    frame = requestAnimationFrame(loop)
  } catch (e) {
    console.warn('[city3d] 立體小城市畫不出來', e)
    if (!gone) emit('fail')
  }
})
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(frame)
  stops.forEach(f => f())
  stage?.dispose()
  stage = null
})

function down(e: PointerEvent) {
  if (!stage) return
  drag = { x: e.clientX, rot: stage.rot, at: e.timeStamp }
  speed = 0
  box.value?.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!drag || !stage) return
  const rot = drag.rot + (e.clientX - drag.x) * .009
  speed = (rot - stage.rot) * .6
  drag.at = e.timeStamp
  stage.rot = rot
  need = true
}
function up(e: PointerEvent) {
  // 停住再放開就不要滑出去
  if (calm || (drag && e.timeStamp - drag.at > 90)) speed = 0
  drag = null
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
  if (!d || !stage) return
  if (calm) stage.rot += d * .25
  else speed = d * .022
  need = true
  e.preventDefault()
}
</script>

<style scoped>
.stage { position: relative; width: 100%; aspect-ratio: 1; max-height: 46dvh; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
.stage:active { cursor: grabbing; }
.stage:focus-visible { outline: 3px solid #E6B422; outline-offset: -4px; }
</style>
