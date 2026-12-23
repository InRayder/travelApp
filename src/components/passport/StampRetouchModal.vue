<template>
  <!-- 細修印章：放大後用手指畫線、塗黑、擦掉。改的是線條圖，不含外框和字 -->
  <div class="fixed inset-0 bg-[#FDFCF6] text-[#33312D] flex flex-col" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="細修印章" tabindex="-1" ref="root" data-test="stamp-retouch" @keydown="onKey">
    <header class="px-3 pt-[calc(8px+env(safe-area-inset-top))] pb-2 flex items-center gap-2 shrink-0">
      <button type="button" class="h-11 px-3 rounded-xl text-sm font-bold" data-test="retouch-cancel" @click="cancel">取消</button>
      <h3 class="flex-1 text-center font-black">細修</h3>
      <button type="button" class="h-11 px-5 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold" data-test="retouch-done" @click="emit('done', ops)">完成</button>
    </header>

    <div ref="stage" class="relative flex-1 min-h-0 overflow-hidden bg-[#E9E3D4] touch-none select-none" :class="tool === 'move' ? 'cursor-grab' : 'cursor-crosshair'" data-test="retouch-stage"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel">
      <canvas ref="canvas" class="absolute inset-0 w-full h-full" role="img" aria-label="印章線條"></canvas>
      <div class="absolute right-2 top-2 flex flex-col gap-2" @pointerdown.stop>
        <button type="button" class="w-11 h-11 rounded-full bg-white shadow" aria-label="放大" data-test="retouch-zoom-in" @click="zoomBy(1.6)"><font-awesome-icon icon="fa-solid fa-plus" /></button>
        <button type="button" class="w-11 h-11 rounded-full bg-white shadow disabled:opacity-40" aria-label="縮小" :disabled="view.k <= 1" @click="zoomBy(1 / 1.6)"><font-awesome-icon icon="fa-solid fa-minus" /></button>
        <button v-if="view.k > 1" type="button" class="w-11 h-11 rounded-full bg-white shadow text-xs font-bold" aria-label="回到整張" data-test="retouch-fit" @click="fit">整張</button>
      </div>
    </div>

    <footer class="px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shrink-0 w-full sm:max-w-lg sm:mx-auto flex flex-col gap-3">
      <p class="text-xs text-center text-[#6E695F]" aria-live="polite">{{ TOOLS.find(t => t.id === tool)!.tip }}兩指可以放大和移動。</p>
      <div class="grid grid-cols-5 gap-1 bg-[#F1EDE2] p-1 rounded-2xl" role="radiogroup" aria-label="工具">
        <button v-for="t in TOOLS" :key="t.id" type="button" role="radio" :aria-checked="tool === t.id" class="h-14 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1" :class="tool === t.id ? 'bg-[#2E2C29] text-white' : ''" :data-test="`retouch-tool-${t.id}`" @click="tool = t.id">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="t.icon" :fill="t.id === 'fill' ? 'currentColor' : 'none'" /></svg>{{ t.label }}
        </button>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex gap-1" role="radiogroup" aria-label="筆的粗細">
          <button v-for="(s, i) in SIZES" :key="i" type="button" role="radio" :aria-checked="size === i" :aria-label="['細', '中', '粗'][i]" :disabled="tool === 'fill' || tool === 'move'" class="w-11 h-11 rounded-xl flex items-center justify-center disabled:opacity-30" :class="size === i ? 'bg-[#F1EDE2] ring-2 ring-[#2E2C29]' : ''" :data-test="`retouch-size-${i}`" @click="size = i"><span class="rounded-full bg-[#2E2C29]" :style="{ width: `${s.dot}px`, height: `${s.dot}px` }"></span></button>
        </div>
        <label v-if="photo" class="h-11 flex items-center gap-2 text-sm"><input v-model="underlay" type="checkbox" class="w-5 h-5 accent-[#2E2C29]" data-test="retouch-underlay" />照片墊底</label>
        <span class="flex-1"></span>
        <button type="button" class="w-11 h-11 rounded-xl bg-[#F1EDE2] disabled:opacity-40" aria-label="上一步" :disabled="!ops.length" data-test="retouch-undo" @click="undo"><font-awesome-icon icon="fa-solid fa-rotate-left" /></button>
        <button type="button" class="w-11 h-11 rounded-xl bg-[#F1EDE2] disabled:opacity-40" aria-label="重做" :disabled="!undone.length" data-test="retouch-redo" @click="redo"><font-awesome-icon icon="fa-solid fa-rotate-right" /></button>
      </div>
    </footer>
    <ConfirmModal :isOpen="confirmLeave.isOpen.value" :title="confirmLeave.title.value" :message="confirmLeave.message.value" type="danger" confirmText="不要了" @confirm="confirmLeave.confirm" @close="confirmLeave.close" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import ConfirmModal from '../ConfirmModal.vue'
import { useConfirmModal } from '../../composables/useConfirmModal'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { drawOps, type StampFrame, type StampOp } from '../../utils/stampDraw'

const props = defineProps<{
  /** 還沒細修的線條圖 */
  art: CanvasImageSource
  /** 之前的細修，可以接著改、也可以退回 */
  start: StampOp[]
  /** 同一個範圍的照片，墊在下面照著描 */
  photo?: CanvasImageSource | null
  ink: string
  frame: StampFrame
}>()
const emit = defineEmits<{ (e: 'done', ops: StampOp[]): void; (e: 'cancel'): void }>()
const { zIndex } = useDynamicZIndex(ref(true))
const confirmLeave = useConfirmModal()

type Tool = 'pen' | 'line' | 'fill' | 'erase' | 'move'
const TOOLS: { id: Tool; label: string; icon: string; tip: string }[] = [
  { id: 'pen', label: '畫線', icon: 'M4 20l1-5L16 4l4 4L9 19z', tip: '用手指畫線。' },
  { id: 'line', label: '直線', icon: 'M5 19L19 5', tip: '從一點拉到另一點，畫直線。' },
  { id: 'fill', label: '塗黑', icon: 'M5 9c3-6 12-6 14 0s-2 11-8 10S2 15 5 9z', tip: '圈起一塊，放開就塗滿。' },
  { id: 'erase', label: '擦掉', icon: 'M8 20h12M4 14L14 4l6 6-9 9H8z', tip: '塗過的地方會擦掉。' },
  { id: 'move', label: '移動', icon: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', tip: '拖動畫面，看別的地方。' },
]
/** w：筆寬，線條圖邊長的比例；中等和自動描的線差不多粗。擦掉用三倍寬 */
const SIZES = [{ w: .005, dot: 5 }, { w: .01, dot: 10 }, { w: .024, dot: 17 }]
const MAX_ZOOM = 10

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const tool = ref<Tool>('pen')
const size = ref(1)
const underlay = ref(true)
const ops = ref<StampOp[]>([...props.start])
const undone = ref<StampOp[]>([])
/** k：放大倍數；x、y：畫面正中間對到線條圖的哪裡（0～1） */
const view = reactive({ k: 1, x: .5, y: .5 })
let live: StampOp | null = null

// ---- 畫面 ----
const N = 480
const makeCanvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c }
/** done：已經畫好的；show：加上正在畫的那一筆，換成印泥色 */
const done = makeCanvas(), show = makeCanvas()
function rebuild() {
  const g = done.getContext('2d')
  if (!g) return
  g.clearRect(0, 0, N, N)
  g.drawImage(props.art, 0, 0, N, N)
  drawOps(done, ops.value)
  paint()
}
let frameId = 0
function paint() {
  if (!frameId) frameId = requestAnimationFrame(() => { frameId = 0; render() })
}
/** 線條圖在畫面上的邊長（CSS px） */
const unit = () => { const r = stage.value; return r ? (Math.min(r.clientWidth, r.clientHeight) - 24) * view.k : 1 }
function render() {
  const c = canvas.value, st = stage.value, g = c?.getContext('2d'), s = show.getContext('2d')
  if (!c || !st || !g || !s) return
  const d = Math.min(3, window.devicePixelRatio || 1), w = st.clientWidth, h = st.clientHeight, u = unit()
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) }
  s.globalCompositeOperation = 'source-over'
  s.clearRect(0, 0, N, N)
  s.drawImage(done, 0, 0)
  if (live) drawOps(show, [live])
  s.globalCompositeOperation = 'source-in'
  s.fillStyle = props.ink
  s.fillRect(0, 0, N, N)
  g.setTransform(d, 0, 0, d, 0, 0)
  g.clearRect(0, 0, w, h)
  g.translate(w / 2 - view.x * u, h / 2 - view.y * u)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, u, u)
  if (props.photo && underlay.value) { g.globalAlpha = .32; g.drawImage(props.photo, 0, 0, u, u); g.globalAlpha = 1 }
  g.drawImage(show, 0, 0, u, u)
  // 圓章只蓋得到圓圈裡面，外面變暗提醒
  if (props.frame === 'round') {
    g.fillStyle = 'rgba(233,227,212,.8)'
    g.beginPath(); g.rect(0, 0, u, u); g.arc(u / 2, u / 2, u * 258 / 552, 0, Math.PI * 2, true); g.fill()
  }
  // 圈塗黑時看得到圈到哪
  if (live?.kind === 'fill') {
    g.strokeStyle = '#2E2C29'; g.lineWidth = 1.5; g.setLineDash([5, 4])
    g.beginPath(); live.pts.forEach((p, i) => (i ? g.lineTo(p[0] * u, p[1] * u) : g.moveTo(p[0] * u, p[1] * u))); g.stroke(); g.setLineDash([])
  }
}

// ---- 放大、移動 ----
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
function setView(k: number, x: number, y: number) {
  view.k = clamp(k, 1, MAX_ZOOM)
  // 放大後中心才能移開，縮回整張時自動回到正中間
  const room = view.k === 1 ? 0 : .5
  view.x = clamp(x, .5 - room, .5 + room)
  view.y = clamp(y, .5 - room, .5 + room)
  paint()
}
/** 畫面座標 → 線條圖座標 */
function toArt(cx: number, cy: number): [number, number] {
  const r = stage.value!.getBoundingClientRect(), u = unit()
  return [(cx - r.left - r.width / 2) / u + view.x, (cy - r.top - r.height / 2) / u + view.y]
}
/** 以畫面上某一點為準縮放：那一點底下的圖不會跑掉 */
function zoomAt(k: number, cx: number, cy: number) {
  const a = toArt(cx, cy), old = view.k, next = clamp(k, 1, MAX_ZOOM), t = old / next
  setView(next, a[0] + (view.x - a[0]) * t, a[1] + (view.y - a[1]) * t)
}
const zoomBy = (f: number) => setView(view.k * f, view.x, view.y)
const fit = () => setView(1, .5, .5)
function wheel(e: WheelEvent) {
  if (e.ctrlKey || !e.shiftKey) zoomAt(view.k * Math.exp(-e.deltaY * .0022), e.clientX, e.clientY)
  else setView(view.k, view.x + e.deltaX / unit(), view.y + e.deltaY / unit())
}

// ---- 手指：一指畫，兩指縮放移動 ----
const fingers = new Map<number, [number, number]>()
let pinch: { d: number; x: number; y: number } | null = null
const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } }

function down(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  stage.value?.setPointerCapture?.(e.pointerId)
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (fingers.size === 2) { live = null; pinch = spread(); paint(); return } // 第二指放下：剛才那一筆不算
  if (fingers.size > 1 || tool.value === 'move') return
  const w = SIZES[size.value].w
  live = { kind: tool.value, w: tool.value === 'fill' ? 0 : tool.value === 'erase' ? w * 3 : w, pts: [toArt(e.clientX, e.clientY)] }
  paint()
}
function move(e: PointerEvent) {
  const last = fingers.get(e.pointerId)
  if (!last) return
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (fingers.size === 2 && pinch) {
    const now = spread(), u = unit()
    setView(view.k, view.x - (now.x - pinch.x) / u, view.y - (now.y - pinch.y) / u)
    zoomAt(view.k * now.d / pinch.d, now.x, now.y)
    pinch = now
  } else if (fingers.size === 1 && live) {
    if (live.kind === 'line') live.pts = [live.pts[0], toArt(e.clientX, e.clientY)]
    // 手指移動很快時，把中間沒送出來的點也補上，線才圓
    else for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) live.pts.push(toArt(p.clientX, p.clientY))
    paint()
  } else if (fingers.size === 1 && tool.value === 'move') setView(view.k, view.x - (e.clientX - last[0]) / unit(), view.y - (e.clientY - last[1]) / unit())
}
function up(e: PointerEvent) {
  if (!fingers.delete(e.pointerId)) return
  if (fingers.size < 2) pinch = null
  if (live && e.type === 'pointercancel') live = null
  // 圈塗黑至少要三個點；只點一下不算
  if (live && (live.kind !== 'fill' || live.pts.length > 2)) {
    ops.value = [...ops.value, live]
    undone.value = []
    drawOps(done, [live])
  }
  live = null
  paint()
}

function undo() {
  const op = ops.value[ops.value.length - 1]
  if (!op) return
  ops.value = ops.value.slice(0, -1)
  undone.value = [...undone.value, op]
  rebuild()
}
function redo() {
  const op = undone.value[undone.value.length - 1]
  if (!op) return
  undone.value = undone.value.slice(0, -1)
  ops.value = [...ops.value, op]
  rebuild()
}
function cancel() {
  const changed = ops.value.length !== props.start.length || ops.value.some((o, i) => o !== props.start[i])
  if (changed) confirmLeave.open('不要這次的細修？', '剛才畫的會不見。', () => emit('cancel'))
  else emit('cancel')
}
function onKey(e: KeyboardEvent) {
  e.stopPropagation() // 不要讓下面的視窗也收到 Esc
  if (e.key === 'Escape') { if (confirmLeave.isOpen.value) confirmLeave.close(); else cancel() }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
}

watch(underlay, paint)
let ro: ResizeObserver | null = null
onMounted(() => {
  root.value?.focus()
  rebuild()
  if (typeof ResizeObserver !== 'undefined' && stage.value) { ro = new ResizeObserver(paint); ro.observe(stage.value) }
})
onBeforeUnmount(() => { ro?.disconnect(); cancelAnimationFrame(frameId) })
</script>
