<template>
  <!-- 炸彈本體：剪電線、轉密碼、大按鈕 -->
  <div class="tnt" data-test="bomb-box">
    <b class="clock" :class="{ hot: secs < 21 }" role="timer">{{ hideClock ? '？？' : secs }}</b>
    <div class="lights" :aria-label="`過了 ${b.s} 關`"><i v-for="i in 3" :key="i" :class="{ ok: i <= b.s }"></i></div>
    <div v-if="b.s === 0" class="wires"><button v-for="(w, i) in WIRES" :key="w" type="button" :disabled="cut.includes(i)" :class="{ cut: cut.includes(i) }" :aria-label="`剪${w}線`" :data-test="`wire-${i}`" @click="snip(i)"><i :style="{ background: WIRE_HEX[i] }"></i><i :style="{ background: WIRE_HEX[i] }"></i><span>{{ w }}</span></button></div>
    <template v-else-if="b.s === 1">
      <p v-if="day.kit?.includes(2)" class="lens" data-test="bomb-lens">放大鏡看到：密碼{{ k.n > 4 ? '比 4 大' : '是 4 以下' }}</p>
      <div class="dial"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="#4A463F" stroke="#8A8172" stroke-width="4" /><text v-for="i in DIGITS" :key="i" :x="100 + Math.sin(i * Math.PI / 5) * 74" :y="107 - Math.cos(i * Math.PI / 5) * 74" font-size="20" text-anchor="middle" :fill="i === num ? '#F2C94C' : '#fff'">{{ i }}</text><g :transform="`rotate(${num * 36} 100 100)`"><circle cx="100" cy="100" r="50" fill="#8A8172" /><path d="M100 56l9 18H91z" fill="#F2C94C" /></g><text x="100" y="114" font-size="40" text-anchor="middle" fill="#fff">{{ num }}</text></svg>
        <div class="grid grid-cols-2 gap-2"><button type="button" class="btn" @click="turn(-1)">往回轉</button><button type="button" class="btn" data-test="dial-up" @click="turn(1)">往前轉</button></div><button type="button" class="btn line mt-2" data-test="dial-ok" @click="num === k.n ? emit('clear') : emit('slip', `${num} 不對。`)">就是這個數字</button></div>
    </template>
    <button v-else type="button" class="push" :class="{ in: down }" :style="{ background: WIRE_HEX[k.c] }" data-test="bomb-push" @pointerdown.prevent="press" @pointerup="release" @pointercancel="release" @contextmenu.prevent @keydown.space.prevent="e => { if (!e.repeat) press() }" @keyup.space.prevent="release()"><span>{{ WIRES[k.c] }}色</span><small>{{ k.m ? taps ? `按了 ${taps} 下` : '按對次數就停手' : '按住，時間對了才放開' }}</small></button>
    <small class="note" role="status">{{ msg }}{{ hideClock ? '' : left > 0 ? `還可以失誤 ${left} 次` : '不能再失誤了' }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { SecretDay } from '../../utils/secret'
import { DIGITS, WIRES, WIRE_HEX, allowed, type BombKey, type Boom } from '../../utils/secretBomb'
import { beep } from './sound'

/** secs 畫面上的秒數；hideClock 六個人時由另一個人報 */
const props = defineProps<{ day: SecretDay; b: Boom; k: BombKey; secs: number; msg: string; hideClock?: boolean }>()
const emit = defineEmits<{ clear: []; slip: [why: string] }>()
const left = computed(() => allowed(props.day) - props.b.m)
const cut = ref<number[]>([]), num = ref(0), taps = ref(0), down = ref(0)
const snip = (i: number) => {
  if (i !== props.k.o[cut.value.length]) { emit('slip', `不是${WIRES[i]}線。`); return }
  cut.value = [...cut.value, i]
  beep(520 + cut.value.length * 80, .08)
  if (cut.value.length === 4) emit('clear')
}
const turn = (n: number) => { num.value = (num.value + n + 10) % 10; beep(300, .04) }
let wait = 0
/** 停手一下子才算按完 */
const count = () => { const n = taps.value; taps.value = 0; if (n === props.k.d[props.k.c]) emit('clear'); else emit('slip', `按了 ${n} 下，不對。`) }
const press = (e?: PointerEvent) => {
  if (down.value) return
  down.value = Date.now()
  if (e) try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) } catch { /* 沒有這根手指就算了 */ }
  clearTimeout(wait)
  beep(330, .08)
}
const release = () => {
  if (!down.value) return
  const held = Date.now() - down.value
  down.value = 0
  if (props.k.m) { taps.value++; wait = window.setTimeout(count, 1400); return }
  if (held < 350) { emit('slip', ''); return }
  if (props.secs % 10 === props.k.d[props.k.c]) emit('clear'); else emit('slip', `在 ${props.secs} 秒放開，不對。`)
}
onBeforeUnmount(() => clearTimeout(wait))
</script>
