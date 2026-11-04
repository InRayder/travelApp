<template>
  <div ref="root" class="flex gap-3 items-center">
    <div class="relative shrink-0 rounded-lg overflow-hidden" :class="dark ? 'bg-zinc-800' : 'bg-zinc-100'" :style="{ width: W + 'px', height: H + 'px' }">
      <img v-if="snap" :src="snap.url" :style="{ width: W + 'px', height: H + 'px' }" alt="構圖預覽" />
      <template v-else-if="!use3d || failed">
        <div class="absolute left-0 right-0 top-0 h-[34%] bg-violet-400/20 text-[8px] px-1 pt-0.5" :class="dark ? 'text-violet-200' : 'text-violet-700'">後</div>
        <div class="absolute left-0 right-0 top-[38%] h-[28%] bg-sky-400/20 text-[8px] px-1 pt-0.5" :class="dark ? 'text-sky-200' : 'text-sky-700'">中</div>
        <div class="absolute left-0 right-0 bottom-0 h-[30%] bg-red-400/20 text-[8px] px-1 pt-0.5" :class="dark ? 'text-red-200' : 'text-red-700'">前</div>
        <div class="absolute w-3 h-3 rounded-full bg-sky-500 ring-2 ring-white" :style="{ left: `calc(66.6% - 6px)`, top: `calc(${dotY} - 6px)` }"></div>
      </template>
      <div v-else class="absolute inset-0 flex items-center justify-center text-[10px] text-zinc-400">預覽中…</div>
      <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="absolute inset-0">
        <g stroke="#fff" stroke-opacity=".45" stroke-width=".6">
          <line :x1="W / 3" y1="0" :x2="W / 3" :y2="H" /><line :x1="2 * W / 3" y1="0" :x2="2 * W / 3" :y2="H" />
          <line x1="0" :y1="H / 3" :x2="W" :y2="H / 3" /><line x1="0" :y1="2 * H / 3" :x2="W" :y2="2 * H / 3" />
        </g>
        <template v-if="snap && use3d">
          <g v-for="p in pins" :key="p.label">
            <circle :cx="p.x" :cy="p.y" r="2.5" :fill="p.color" stroke="#fff" />
            <line :x1="p.x" :y1="p.y" :x2="p.x" :y2="p.y + p.dy" stroke="#fff" stroke-width=".8" />
            <rect :x="clampX(p.x)" :y="p.y + p.dy - 10" width="30" height="11" rx="3" :fill="p.color" />
            <text :x="clampX(p.x) + 15" :y="p.y + p.dy - 2" font-size="7.5" text-anchor="middle" fill="#fff" font-weight="bold">{{ p.label }}</text>
          </g>
        </template>
      </svg>
      <div v-if="snap" class="absolute top-1 left-1 text-[8px] text-white bg-black/50 rounded px-1">3D 示意</div>
    </div>
    <div class="text-[11px] space-y-1 min-w-0" :class="dark ? 'text-zinc-300' : 'text-zinc-600'">
      <div><b class="text-red-600">前</b> {{ shot.layers.fg }}</div>
      <div><b class="text-sky-500">中</b> {{ shot.layers.mg }}</div>
      <div><b class="text-violet-500">後</b> {{ shot.layers.bg }}</div>
      <div class="pt-1" :class="dark ? 'text-zinc-400' : 'text-zinc-500'">📐 {{ shot.geom }}</div>
      <SourceChip :src="['street', '三維空間層次']" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SourceChip from './SourceChip.vue'
import type { Event, VlogRatio, VlogShot } from '../../stores/trip'
import type { SnapshotResult } from './three/sim3d'
import { renderSnapshot, shotSubject } from './compositionQueue'

const props = defineProps<{ shot: VlogShot; ratio: VlogRatio; dark?: boolean; category?: Event['category'] }>()
const root = ref<HTMLElement | null>(null)
const snap = ref<SnapshotResult | null>(null)
const failed = ref(false)
const W = computed(() => (props.ratio === '9:16' ? 96 : 150))
const H = computed(() => (props.ratio === '9:16' ? 170 : 84))
const clampX = (x: number) => Math.min(W.value - 32, Math.max(2, x - 15))
// 3D 示意場景是神社參道：美食、住宿、微距細節改用簡單的分層圖，避免畫面和鏡頭內容對不上
const use3d = computed(() => props.category !== 'food' && props.category !== 'stay' && props.shot.size !== 'ECU')
const dotY = computed(() => (/上/.test(props.shot.geom) ? '33.3%' : /下/.test(props.shot.geom) ? '66.6%' : '50%'))

const pins = computed(() => {
  if (!snap.value) return []
  const p = snap.value.pins
  const out: { x: number; y: number; dy: number; label: string; color: string }[] = []
  if (p.fg.visible) out.push({ ...p.fg, dy: 14, label: '前景', color: '#dc2626' })
  if (p.subject.visible) out.push({ ...p.subject, dy: -12, label: '主體', color: '#0ea5e9' })
  if (p.land?.visible) out.push({ ...p.land, dy: -12, label: '地標', color: '#8b5cf6' })
  return out
})

let io: IntersectionObserver | null = null
async function load() {
  failed.value = false
  if (!use3d.value) { snap.value = null; return }
  try {
    snap.value = await renderSnapshot({ size: props.shot.size, angle: props.shot.angle, mode: shotSubject(props.shot), w: W.value, h: H.value })
  } catch {
    failed.value = true
  }
}

onMounted(() => {
  io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { io?.disconnect(); io = null; load() }
  }, { rootMargin: '200px' })
  if (root.value) io.observe(root.value)
})
onBeforeUnmount(() => io?.disconnect())
watch(() => [props.shot.size, props.shot.angle, props.ratio, props.category], () => { if (!io) load() })
</script>
