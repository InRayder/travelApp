<template>
  <!-- 指回去：用手機的指南針對答案 -->
  <div class="flex flex-col gap-3" data-test="solo-sense">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <p>{{ gap?.at }}在哪個方向？站著不動，手機平放在手上，上緣指向那邊。不要看地圖。</p>
    <button v-if="step === 'ready'" type="button" class="btn" data-test="solo-sense-go" @click="go">開始指</button>
    <p v-else-if="step === 'wait'" class="note">等手機感應…</p>

    <template v-else>
      <div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="#fff" stroke="#2E2C29" stroke-width="6" /><path d="M100 26l30 60-30-16-30 16z" fill="#E6B422" stroke="#2E2C29" stroke-width="5" stroke-linejoin="round" /><g v-if="off >= 0 && off <= 60" :transform="`rotate(${turn} 100 100)`"><path d="M100 176V120" stroke="#A5312A" stroke-width="8" stroke-linecap="round" /><circle cx="100" cy="36" r="13" fill="#A5312A" /></g></svg></div>
      <template v-if="off < 0"><p class="text-center">箭頭就是你手機的上緣。</p><button type="button" class="btn" data-test="solo-point" @click="aim">就是這個方向</button></template>
      <template v-else-if="off > 60"><p class="note n">差很多喔。想想剛剛是從哪邊走過來的，再指一次。</p><button type="button" class="btn" @click="off = -1">再指一次</button></template>
      <template v-else><p class="note y">{{ off <= 30 ? `只歪了 ${Math.round(off)} 度，拿 2 顆星。` : `歪了 ${Math.round(off)} 度，拿 1 顆星。30 度以內有 2 顆。` }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', off <= 30 ? 2 : 1, { off: Math.round(off) })">收好，繼續走</button></template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { soloTask } from '../../../data/soloClues'
import { angleOff, bearing, type SoloDone, type SoloLetter, type Spot } from '../../../utils/solo'
import { beep } from '../sound'

const props = defineProps<{ l: SoloLetter; gap: { from: Spot; to: Spot; km: number; at: string } | null }>()
/** none：這支手機沒有感應，或不讓用 */
const emit = defineEmits<{ done: [star: number, r: SoloDone]; none: [] }>()
const task = soloTask(props.l.k), step = ref<'ready' | 'wait' | 'play'>('ready')
const off = ref(-1), turn = ref(0)
type Orient = DeviceOrientationEvent & { webkitCompassHeading?: number }
let head: number | null = null, wait = 0
function feel(e: Orient) {
  const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha !== null ? 360 - e.alpha : null
  if (h !== null) head = (h + (screen.orientation?.angle || 0)) % 360
}
// Android 要一開始就聽才收得到，iPhone 按下去才會問要不要給
const EVENTS = ['deviceorientationabsolute', 'deviceorientation'] as const
for (const n of EVENTS) window.addEventListener(n, feel as EventListener)
onBeforeUnmount(() => { for (const n of EVENTS) window.removeEventListener(n, feel as EventListener); clearTimeout(wait) })
const ready = () => head !== null
async function go() {
  step.value = 'wait'
  const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission
  if (!ready() && ask && await ask().catch(() => 'denied') !== 'granted') return emit('none')
  for (let i = 0; i < 25 && !ready(); i++) await new Promise(r => { wait = window.setTimeout(r, 100) })
  if (!ready()) return emit('none')
  step.value = 'play'
}
function aim() {
  if (!props.gap || head === null) return emit('none')
  const real = bearing(props.gap.from, props.gap.to)
  turn.value = real - head
  off.value = angleOff(head, real)
  beep(off.value <= 60 ? 988 : 262, .3)
}
</script>
