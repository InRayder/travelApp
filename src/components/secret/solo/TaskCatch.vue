<template>
  <!-- 幫阿琵接魚：手指左右滑，也可以用鍵盤左右鍵 -->
  <div class="flex flex-col gap-3" data-test="solo-catch">
    <h2 class="text-2xl font-black">幫阿琵接魚</h2>
    <p>手指左右滑，阿琵就跟著跑。接到靴子會少兩條。{{ OK }} 條拿 1 顆星，{{ GOOD }} 條有 2 顆。</p>
    <div ref="box" class="pond" tabindex="0" role="application" aria-label="左右滑動，接住掉下來的魚" data-test="solo-pond" @pointerdown="slide" @pointermove="slide" @keydown.left.prevent="me = clamp(me - 9)" @keydown.right.prevent="me = clamp(me + 9)">
      <svg viewBox="0 0 100 115" aria-hidden="true">
        <path d="M0 100q12-5 25 0t25 0 25 0 25 0v15H0z" fill="#7FB3C2" /><path d="M10 22q8-9 17-2 9-4 11 5H8zM64 14q7-8 15-2 8-3 10 5H62z" fill="#fff" opacity=".7" />
        <g v-for="t in drops" :key="t.id" :transform="`translate(${t.x} ${t.y}) rotate(${t.r})`">
          <g v-if="t.fish" stroke="#2E2C29" stroke-width="1" stroke-linejoin="round"><path d="M4 0l6-4v8z" fill="#E07B2C" /><ellipse rx="6.500" ry="4" fill="#F0A24E" /><circle cx="-3.500" cy="-1" r=".9" fill="#2E2C29" stroke="none" /></g>
          <path v-else d="M-4-7h6v7q6 0 6 5v2H-4z" fill="#6B5344" stroke="#2E2C29" stroke-width="1" stroke-linejoin="round" />
        </g>
        <text v-if="pop.t > 0" :x="pop.x" y="74" text-anchor="middle" font-size="8" font-weight="900" :fill="pop.n > 0 ? '#2F7A4A' : '#A5312A'">{{ pop.n > 0 ? '+1' : '−2' }}</text>
      </svg>
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的阿琵 -->
      <div class="absolute bottom-[3%] w-[30%] -translate-x-1/2 pointer-events-none [&_svg]:block [&_svg]:w-full [&_svg]:h-auto" :style="{ left: `${me}%` }" v-html="BIRD"></div>
      <div class="absolute top-2 inset-x-3 flex justify-between font-black text-lg text-[#2E2C29] tabular-nums pointer-events-none"><span data-test="solo-fish">{{ got }} 條</span><span>{{ left }} 秒</span></div>
    </div>
    <button v-if="step === 'ready'" type="button" class="btn" data-test="solo-catch-go" @click="go">開始接</button>
    <template v-else-if="step === 'end'">
      <p class="note" :class="got >= OK ? 'y' : 'n'">{{ got >= GOOD ? `接到 ${got} 條，阿琵吃得好飽。拿 2 顆星。` : got >= OK ? `接到 ${got} 條，拿 1 顆星。` : `接到 ${got} 條，阿琵還有點餓。再試一次。` }}</p>
      <button v-if="got >= OK" type="button" class="btn" data-test="solo-done" @click="emit('done', got >= GOOD ? 2 : 1, { got })">收好，繼續走</button>
      <button v-if="got < GOOD" type="button" class="btn" :class="{ line: got >= OK }" data-test="solo-catch-again" @click="go">再接一次</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, reactive, ref } from 'vue'
import type { SoloDone } from '../../../utils/solo'
import { beep } from '../sound'
import { me as bird } from './soloArt'

interface Drop { id: number; x: number; y: number; r: number; v: number; fish: boolean }
const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const BIRD = bird(), OK = 8, GOOD = 16, SEC = 20
const box = ref<HTMLElement>(), step = ref<'ready' | 'play' | 'end'>('ready'), me = ref(50), got = ref(0), left = ref(SEC), drops = ref<Drop[]>([]), pop = reactive({ x: 0, n: 1, t: 0 })
let raf = 0, was = 0, time = 0, next = 0, id = 0, lastX = 50
onBeforeUnmount(() => cancelAnimationFrame(raf))
const clamp = (x: number) => Math.min(90, Math.max(10, x))
function slide(e: PointerEvent) {
  if (e.pointerType === 'mouse' && !e.buttons && e.type === 'pointerdown') return
  const r = box.value!.getBoundingClientRect()
  me.value = clamp((e.clientX - r.left) / r.width * 100)
}
function go() {
  got.value = 0; left.value = SEC; drops.value = []; pop.t = 0
  time = 0; next = 0; was = performance.now(); step.value = 'play'
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(tick)
}
function tick(now: number) {
  // 切出去再回來，中間的時間不算
  const dt = Math.min(.05, Math.max(0, (now - was) / 1000))
  was = now; time += dt; next -= dt; pop.t -= dt
  if (next <= 0 && time < SEC - 1.2) {
    // 下一個不會離太遠，來得及接
    lastX = clamp(lastX + (Math.random() - .5) * 74)
    drops.value.push({ id: id++, x: lastX, y: -6, r: Math.random() * 50 - 25, v: 42 + time * 1.3, fish: Math.random() > .22 })
    next = .62 - time * .01
  }
  drops.value = drops.value.filter(t => {
    t.y += t.v * dt
    if (t.y > 78 && t.y < 96 && Math.abs(t.x - me.value) < 13) {
      got.value = Math.max(0, got.value + (t.fish ? 1 : -2))
      Object.assign(pop, { x: t.x, n: t.fish ? 1 : -1, t: .5 })
      beep(t.fish ? 988 : 196, .12)
      return false
    }
    return t.y < 122
  })
  left.value = Math.max(0, Math.ceil(SEC - time))
  if (time >= SEC) { step.value = 'end'; drops.value = []; pop.t = 0; beep(got.value >= OK ? 1175 : 262, .3); return }
  raf = requestAnimationFrame(tick)
}
</script>
