<template>
  <!-- 三十秒速寫：第一筆下去才開始倒數 -->
  <div class="flex flex-col gap-3" data-test="solo-sketch">
    <h2 class="text-2xl font-black">三十秒速寫</h2>
    <p>{{ left > 0 ? '挑一樣眼前的東西，直接用手指畫。第一筆下去就開始算時間，畫得像不像都沒關係。' : '時間到！這張會放進今晚的明信片。' }}</p>
    <canvas ref="cv" class="pad" width="720" height="720" aria-label="畫圖的紙" data-test="solo-pad" @pointerdown="down" @pointermove="move" @pointerup="last = null" @pointercancel="last = null"></canvas>
    <p v-if="left > 0" class="text-center text-lg"><template v-if="begun">還有 <b class="text-3xl tabular-nums">{{ left }}</b> 秒</template><template v-else>準備好就畫下第一筆</template></p>
    <div v-if="left > 0" class="flex justify-center gap-3" role="group" aria-label="顏色"><button v-for="[n, c] in INKS" :key="c" type="button" class="w-12 h-12 rounded-full border-4" :class="ink === c ? 'border-[#E6B422]' : 'border-white'" :style="{ background: c }" :aria-label="n" :aria-pressed="ink === c" @click="ink = c"></button></div>
    <button v-if="begun && left > 0" type="button" class="btn line" data-test="solo-pen-down" @click="stop">畫好了</button>
    <template v-if="left <= 0"><button type="button" class="btn" data-test="solo-done" @click="emit('done', 2, { pic: true }, cv!.toDataURL('image/jpeg', .85))">收好，拿 2 顆星</button><button type="button" class="btn line" @click="clear">重畫一張</button></template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { SoloDone } from '../../../utils/solo'
import { beep } from '../sound'

const emit = defineEmits<{ done: [star: number, r: SoloDone, pic: string] }>()
const INKS = [['墨色', '#2E2C29'], ['紅色', '#A5312A'], ['藍色', '#3F7FB0'], ['綠色', '#4C8A5B']] as const
const cv = ref<HTMLCanvasElement>(), left = ref(30), begun = ref(false), ink = ref<string>(INKS[0][1]), last = ref<[number, number] | null>(null)
let timer = 0
onMounted(clear)
onBeforeUnmount(() => clearInterval(timer))
function clear() {
  clearInterval(timer)
  left.value = 30; begun.value = false; last.value = null
  const g = cv.value?.getContext('2d')
  if (g) { g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, 720, 720) }
}
function stop() { clearInterval(timer); left.value = 0; last.value = null; beep(988, .3) }
const spot = (e: PointerEvent): [number, number] => { const r = cv.value!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 720, (e.clientY - r.top) / r.height * 720] }
function line(a: [number, number], b: [number, number]) {
  const g = cv.value!.getContext('2d')
  if (!g) return
  Object.assign(g, { strokeStyle: ink.value, lineWidth: 11, lineCap: 'round', lineJoin: 'round' })
  g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke()
}
function down(e: PointerEvent) {
  if (left.value <= 0) return
  try { cv.value!.setPointerCapture(e.pointerId) } catch { /* 抓不住也能畫 */ }
  if (!begun.value) {
    begun.value = true
    const end = performance.now() + 30_000
    timer = window.setInterval(() => { left.value = Math.max(0, Math.ceil((end - performance.now()) / 1000)); if (!left.value) stop() }, 200)
  }
  last.value = spot(e)
  line(last.value, last.value)
}
function move(e: PointerEvent) {
  if (!last.value || left.value <= 0) return
  for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(x); line(last.value, p); last.value = p }
}
</script>
