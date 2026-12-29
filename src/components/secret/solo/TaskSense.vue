<template>
  <!-- 用手機感應的兩種：指回去（指南針）、端一杯茶（有沒有歪） -->
  <div class="flex flex-col gap-3" data-test="solo-sense">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <p v-if="l.k === 'point'">{{ gap?.at }}在哪個方向？站著不動，手機平放在手上，上緣指向那邊。不要看地圖。</p>
    <p v-else>把手機當成一杯茶，螢幕朝上平放在手上，端二十秒。歪了就會灑出來。找空一點的地方，看得到路再走。</p>
    <button v-if="step === 'ready'" type="button" class="btn" data-test="solo-sense-go" @click="go">{{ l.k === 'point' ? '開始指' : '端起來' }}</button>
    <p v-else-if="step === 'wait'" class="note">等手機感應…</p>

    <template v-else-if="l.k === 'point'">
      <div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="#fff" stroke="#2E2C29" stroke-width="6" /><path d="M100 26l30 60-30-16-30 16z" fill="#E6B422" stroke="#2E2C29" stroke-width="5" stroke-linejoin="round" /><g v-if="off >= 0 && off <= 60" :transform="`rotate(${turn} 100 100)`"><path d="M100 176V120" stroke="#A5312A" stroke-width="8" stroke-linecap="round" /><circle cx="100" cy="36" r="13" fill="#A5312A" /></g></svg></div>
      <template v-if="off < 0"><p class="text-center">箭頭就是你手機的上緣。</p><button type="button" class="btn" data-test="solo-point" @click="aim">就是這個方向</button></template>
      <template v-else-if="off > 60"><p class="note n">差很多喔。想想剛剛是從哪邊走過來的，再指一次。</p><button type="button" class="btn" @click="off = -1">再指一次</button></template>
      <template v-else><p class="note y">{{ off <= 30 ? `只歪了 ${Math.round(off)} 度，拿 2 顆星。` : `歪了 ${Math.round(off)} 度，拿 1 顆星。30 度以內有 2 顆。` }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', off <= 30 ? 2 : 1, { off: Math.round(off) })">收好，繼續走</button></template>
    </template>

    <template v-else>
      <div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><clipPath id="solo-tea"><circle cx="100" cy="100" r="80" /></clipPath></defs><circle cx="100" cy="100" r="92" fill="#FFFDF6" stroke="#2E2C29" stroke-width="6" /><g clip-path="url(#solo-tea)"><rect width="200" height="200" fill="#EDE3CC" /><circle :cx="100 + tilt[0] * 1.6" :cy="100 + tilt[1] * 1.6" :r="Math.max(0, 20 + full * .58)" fill="#B98B3E" /></g></svg></div>
      <template v-if="step === 'play'"><p class="text-center text-lg" aria-live="off">還有 <b class="text-3xl tabular-nums">{{ left }}</b> 秒，剩 {{ Math.round(full) }}%</p></template>
      <template v-else-if="full > 0"><p class="note y">{{ full >= 80 ? `還剩 ${Math.round(full)}%，拿 2 顆星。` : `還剩 ${Math.round(full)}%，拿 1 顆星。80% 以上有 2 顆。` }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', full >= 80 ? 2 : 1, {})">收好，繼續走</button></template>
      <template v-else><p class="note n">全灑出來了。再倒一杯。</p><button type="button" class="btn" @click="go">再試一次</button></template>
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
const task = soloTask(props.l.k), step = ref<'ready' | 'wait' | 'play' | 'end'>('ready')
const off = ref(-1), turn = ref(0), full = ref(100), left = ref(20), tilt = ref([0, 0])
type Orient = DeviceOrientationEvent & { webkitCompassHeading?: number }
let head: number | null = null, lean: [number, number] | null = null, timer = 0, wait = 0
function feel(e: Orient) {
  const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha !== null ? 360 - e.alpha : null
  if (h !== null) head = (h + (screen.orientation?.angle || 0)) % 360
  if (e.beta !== null && e.gamma !== null) lean = [e.gamma, e.beta]
}
// Android 要一開始就聽才收得到，iPhone 按下去才會問要不要給
const EVENTS = ['deviceorientationabsolute', 'deviceorientation'] as const
for (const n of EVENTS) window.addEventListener(n, feel as EventListener)
onBeforeUnmount(() => { for (const n of EVENTS) window.removeEventListener(n, feel as EventListener); clearInterval(timer); clearTimeout(wait) })
const ready = () => props.l.k === 'point' ? head !== null : lean !== null
async function go() {
  step.value = 'wait'
  const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission
  if (!ready() && ask && await ask().catch(() => 'denied') !== 'granted') return emit('none')
  for (let i = 0; i < 25 && !ready(); i++) await new Promise(r => { wait = window.setTimeout(r, 100) })
  if (!ready()) return emit('none')
  step.value = 'play'
  if (props.l.k === 'tea') pour()
}
function aim() {
  if (!props.gap || head === null) return emit('none')
  const real = bearing(props.gap.from, props.gap.to)
  turn.value = real - head
  off.value = angleOff(head, real)
  beep(off.value <= 60 ? 988 : 262, .3)
}
function pour() {
  full.value = 100; left.value = 20
  const end = performance.now() + 20_000
  clearInterval(timer)
  timer = window.setInterval(() => {
    const [x, y] = lean!, a = Math.hypot(x, y), k = Math.min(1, 40 / Math.max(1, a))
    tilt.value = [x * k, y * k]
    // 歪 8 度以內不會灑
    if (a > 8) full.value = Math.max(0, full.value - Math.min(4, (a - 8) * .12))
    left.value = Math.max(0, Math.ceil((end - performance.now()) / 1000))
    if (!left.value || !full.value) { clearInterval(timer); step.value = 'end'; beep(full.value ? 988 : 262, .3) }
  }, 100)
}
</script>
