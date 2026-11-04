<template>
  <VlogSheet :open="vlogUi.sim.open" :dark="vlogUi.dark" @close="close">
    <template v-if="vlogUi.sim.open">
      <h3 class="font-bold text-lg">{{ title }}</h3>
      <p v-if="isPose" class="text-xs text-zinc-500">{{ vlogUi.sim.kind === 'size' ? '同一個場景，只改變距離和焦段' : '同一個場景，只改變相機高度' }}</p>
      <SourceChip v-else :src="MOVE_SRC[moveKey]" class="mt-1" />

      <div class="flex gap-2 justify-center mt-3">
        <button
          v-for="[k, label] in modes" :key="k" type="button"
          class="text-xs px-3 py-1.5 rounded-full border"
          :class="[mode === k ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white border-transparent' : (vlogUi.dark ? 'border-white/10' : 'border-zinc-200')]"
          @click="setMode(k)"
        >{{ label }}</button>
      </div>

      <div v-if="supported" class="flex flex-wrap gap-2 justify-center mt-3" @click="togglePause">
        <div class="rounded-xl p-2" :class="vlogUi.dark ? 'bg-white/5' : 'bg-zinc-50'">
          <div class="text-[10px] text-zinc-400 mb-1">🎥 導演視角：相機{{ isPose ? '在哪' : '怎麼動' }}</div>
          <div class="relative min-w-[176px] min-h-[150px]">
            <div ref="planEl"></div>
            <div v-if="loading" class="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">3D 載入中…</div>
          </div>
        </div>
        <div class="rounded-xl p-2" :class="vlogUi.dark ? 'bg-white/5' : 'bg-zinc-50'">
          <div class="text-[10px] text-zinc-400 mb-1">📱 畫面：相機看到什麼（{{ ratio }}）</div>
          <div ref="frameEl" class="min-w-[120px] min-h-[126px]"></div>
        </div>
      </div>
      <div v-else class="mt-3 p-3 rounded-xl text-xs" :class="vlogUi.dark ? 'bg-white/5' : 'bg-zinc-50'">這台裝置不支援 3D 顯示，請參考下方文字說明。</div>

      <template v-if="!isPose">
        <div class="mt-2 h-1 rounded-full overflow-hidden" :class="vlogUi.dark ? 'bg-white/10' : 'bg-zinc-200'"><div class="h-full bg-orange-400" :style="{ width: progress * 100 + '%' }"></div></div>
        <div class="flex justify-between text-[10px] text-zinc-400 mt-1">
          <span>同一條時間軸 · 點畫面{{ paused ? '繼續' : '暫停' }}</span>
          <span><b class="text-orange-500">■</b> 相機 <b class="text-sky-500">■</b> 主體 <b class="text-red-600">■</b> 前景 <b class="text-violet-500">■</b> 地標</span>
        </div>
        <p class="text-sm mt-3 font-medium">🔗 {{ moveCaption }}</p>
        <p class="text-sm mt-2">👉 {{ MOVES[moveKey].how }}</p>
        <p class="text-xs text-amber-600 mt-2">💡 {{ MOVES[moveKey].tip }}</p>
        <button v-if="practiceMove" type="button" class="w-full mt-4 py-3 rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold text-sm" @click="practice">🎮 用 AI 相機練習（手機陀螺儀即時回饋）</button>
      </template>

      <template v-else>
        <div class="flex gap-1.5 justify-center mt-3 flex-wrap">
          <button
            v-for="k in poseKeys" :key="k" type="button"
            class="text-xs px-3 py-2 rounded-xl border"
            :class="poseKey === k ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white border-transparent' : (vlogUi.dark ? 'border-white/10' : 'border-zinc-200')"
            @click="selectPose(k)"
          >{{ POSE_INFO[poseKind][k][0] }}</button>
        </div>
        <div class="mt-3">
          <div class="font-bold">{{ POSE_INFO[poseKind][poseKey][0] }}</div>
          <div class="text-xs text-zinc-500 mt-0.5">📏 距離約 {{ placement.d >= 10 ? Math.round(placement.d) : placement.d }} 公尺 · 📐 高度 {{ placement.y }} 公尺 · 🔭 {{ POSE_INFO[poseKind][poseKey][1] }}</div>
          <div class="text-sm mt-1" :class="vlogUi.dark ? 'text-zinc-300' : 'text-zinc-600'">{{ guideItem?.desc }}</div>
          <SourceChip :src="guideItem?.src" class="mt-1" />
        </div>
      </template>
    </template>
  </VlogSheet>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import VlogSheet from './VlogSheet.vue'
import SourceChip from './SourceChip.vue'
import { vlogUi } from '../../composables/useVlogUi'
import { MOVES } from '../../data/vlog/meta'
import { GUIDE_SECTIONS, MOVE_SRC } from '../../data/vlog/guide'
import type { VlogMove, VlogRatio } from '../../stores/trip'
import type { SimController } from './three/sim3d'
import { MOVE_CAPTION, POSES, POSE_INFO, type PoseKind, type SimSubject } from '../../data/vlog/cameraPoses'

const props = defineProps<{ ratio: VlogRatio }>()

const modes: [SimSubject, string][] = [['person', '🧍 拍人'], ['land', '🏞️ 拍風景']]
const mode = ref<SimSubject>('person')
const planEl = ref<HTMLElement | null>(null)
const frameEl = ref<HTMLElement | null>(null)
const loading = ref(false)
const supported = ref(true)
const paused = ref(false)
const progress = ref(0)
const poseKey = ref('LS')
let ctrl: SimController | null = null
const router = useRouter()
// AI 相機目前支援的練習運鏡（推進、環繞、甩鏡的判定在下一階段加入）
const PRACTICE: Partial<Record<VlogMove, string>> = { pan: 'pan-right', tilt: 'tilt-up' }
const practiceMove = computed(() => (isPose.value ? undefined : PRACTICE[moveKey.value]))
function practice() {
  const move = practiceMove.value
  close()
  if (move) router.push({ path: '/ai-camera', query: { mode: 'vlog', move } })
}

const isPose = computed(() => vlogUi.sim.kind !== 'move')
const poseKind = computed(() => (isPose.value ? vlogUi.sim.kind : 'size') as PoseKind)
const moveKey = computed(() => (isPose.value ? 'static' : vlogUi.sim.key) as VlogMove)
const poseKeys = computed(() => Object.keys(POSE_INFO[poseKind.value]))
const placement = computed(() => POSES[poseKind.value][mode.value][poseKey.value] || { d: 0, y: 0 })
const title = computed(() => isPose.value ? (poseKind.value === 'size' ? '🔭 景別：主體在畫面裡有多大' : '📐 角度：相機從哪個高度拍') : MOVES[moveKey.value].name)
const moveCaption = computed(() => MOVE_CAPTION[mode.value][moveKey.value])
const guideItem = computed(() => GUIDE_SECTIONS.find(s => s.id === poseKind.value)?.items?.find(i => i.key === poseKey.value))

async function mount() {
  ctrl?.dispose(); ctrl = null
  await nextTick()
  if (!planEl.value || !frameEl.value) return
  loading.value = true
  try {
    const sim = await import('./three/sim3d')
    if (!sim.webglAvailable()) { supported.value = false; return }
    if (!vlogUi.sim.open || !planEl.value || !frameEl.value) return
    ctrl = sim.mountSimulator({
      planEl: planEl.value, frameEl: frameEl.value, ratio: props.ratio, mode: mode.value,
      move: isPose.value ? undefined : moveKey.value,
      pose: isPose.value ? { kind: poseKind.value, key: poseKey.value } : undefined,
      onProgress: t => { progress.value = t },
    })
    paused.value = false
  } catch (e) {
    console.error('3D simulator failed', e)
    supported.value = false
  } finally {
    loading.value = false
  }
}

function setMode(m: SimSubject) { mode.value = m; mount() }
function selectPose(k: string) { poseKey.value = k; ctrl?.setPose(k) }
function togglePause() { if (!ctrl || isPose.value) return; paused.value = !paused.value; ctrl.setPaused(paused.value) }
function close() { vlogUi.sim.open = false }

watch(() => [vlogUi.sim.open, vlogUi.sim.kind, vlogUi.sim.key], ([open]) => {
  if (open) {
    if (isPose.value) poseKey.value = vlogUi.sim.key
    supported.value = true
    mount()
  } else {
    ctrl?.dispose(); ctrl = null
  }
})
onBeforeUnmount(() => ctrl?.dispose())
</script>
