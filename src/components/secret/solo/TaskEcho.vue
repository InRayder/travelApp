<template>
  <!-- 跟著他走：四塊石頭，順序越來越長 -->
  <div class="flex flex-col gap-3" data-test="solo-echo">
    <h2 class="text-2xl font-black">跟著他走</h2>
    <p>他踩著石頭過河。看清楚他踩的順序，再照著踩一次。每走對一輪，就多一步。</p>
    <div class="stones"><button v-for="(c, i) in STONES" :key="c" type="button" :class="{ lit: lit === i }" :style="{ '--c': c }" :aria-label="`第 ${i + 1} 塊石頭`" :disabled="step !== 'you'" :data-test="`solo-stone-${i}`" @click="tread(i)"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 54V22M30 32L12 12M30 32L48 12M30 24V6" fill="none" stroke="#2E2C29" stroke-width="7" stroke-linecap="round" /></svg></button></div>
    <p class="text-center text-lg font-bold" role="status">{{ { ready: `走對 ${OK} 步拿 1 顆星，${MAX} 步有 2 顆`, show: `看他走，${seq.length} 步`, you: `換你，${put} / ${seq.length}`, wrong: '踩錯了', end: `走對了 ${best} 步` }[step] }}</p>
    <button v-if="step === 'ready'" type="button" class="btn" data-test="solo-echo-go" @click="begin">看他走</button>
    <template v-else-if="step === 'wrong'"><p class="note n">踩到水裡了。還有 {{ lives }} 次機會，同樣的順序再看一次。</p><button type="button" class="btn" data-test="solo-echo-again" @click="lives--; show()">再看一次</button></template>
    <template v-else-if="step === 'end'">
      <template v-if="best >= OK"><p class="note y">{{ best >= MAX ? '走到對岸了！拿 2 顆星。' : `拿 1 顆星。走到 ${MAX} 步有 2 顆。` }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', best >= MAX ? 2 : 1, { got: best })">收好，繼續走</button></template>
      <p v-else class="note n">差一點，要走對 {{ OK }} 步。</p>
      <button v-if="best < MAX" type="button" class="btn" :class="{ line: best >= OK }" @click="begin">再走一次</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { SoloDone } from '../../../utils/solo'
import { beep } from '../sound'

const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const STONES = ['#E8A39A', '#F0CF78', '#A9CC9C', '#B9B2DC'], TONE = [523, 659, 784, 1047], OK = 5, MAX = 7
const step = ref<'ready' | 'show' | 'you' | 'wrong' | 'end'>('ready'), seq = ref<number[]>([]), lit = ref(-1), put = ref(0), lives = ref(2), best = ref(0)
/** 每一輪一個號碼，離開或重來時舊的那輪就停 */
let run = 0
onBeforeUnmount(() => { run = -1 })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const roll = () => Math.floor(Math.random() * 4)
function begin() { seq.value = [roll(), roll(), roll()]; lives.value = 2; best.value = 0; void show() }
async function show() {
  const me = ++run
  step.value = 'show'; put.value = 0; lit.value = -1
  await wait(600)
  for (const i of seq.value) {
    if (run !== me) return
    lit.value = i; beep(TONE[i], .3)
    await wait(430)
    if (run !== me) return
    lit.value = -1
    await wait(170)
  }
  if (run === me) step.value = 'you'
}
function tread(i: number) {
  if (step.value !== 'you') return
  const me = run
  lit.value = i
  setTimeout(() => { if (run === me && step.value !== 'show') lit.value = -1 }, 180)
  if (seq.value[put.value] !== i) { beep(180, .35); step.value = lives.value ? 'wrong' : 'end'; return }
  beep(TONE[i], .25)
  if (++put.value < seq.value.length) return
  best.value = seq.value.length
  if (best.value >= MAX) { step.value = 'end'; return }
  seq.value.push(roll())
  void show()
}
</script>
