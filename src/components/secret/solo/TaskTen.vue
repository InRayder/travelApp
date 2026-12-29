<template>
  <!-- 湊成十：四個數字從路上找，每個都要用到一次 -->
  <div class="flex flex-col gap-3" data-test="solo-ten">
    <h2 class="text-2xl font-black">湊成十</h2>
    <template v-if="!ready">
      <p>在附近找四個 1 到 9 的數字，招牌、門牌、車牌、時刻表都可以。找到就按下去。</p>
      <div class="cards"><button v-for="i in 4" :key="i" type="button" :disabled="!num[i - 1]" :aria-label="num[i - 1] ? `拿掉 ${num[i - 1]}` : '還沒找到'" @click="keep(num.filter((_, k) => k !== i - 1))">{{ num[i - 1] || '？' }}</button></div>
      <div class="grid grid-cols-5 gap-2"><button v-for="n in 9" :key="n" type="button" class="min-h-12 rounded-xl bg-[#F3ECDA] font-black text-xl" :disabled="num.length > 3" :data-test="`solo-num-${n}`" @click="keep([...num, n])">{{ n }}</button></div>
      <p v-if="num.length === 4 && !answer" class="note n">這四個湊不出 10。點一個數字拿掉，再找一個。</p>
      <button type="button" class="btn" :disabled="!answer" data-test="solo-ten-go" @click="reset(); ready = true">就用這四個</button>
      <p class="text-[15px] text-[#6A645A]">可以邊走邊找，關掉再打開，數字還在。</p>
    </template>
    <template v-else>
      <p>{{ won ? '湊出來了！' : '點一個數字、一個符號、再一個數字，兩個就會合成一個。四個都用完，剛好是 10。' }}</p>
      <div class="cards"><button v-for="(f, i) in hand" :key="i" type="button" :aria-pressed="a === i" :class="{ won }" :disabled="won" :data-test="`solo-card-${i}`" @click="tap(i)">{{ fracText(f) }}</button></div>
      <div v-if="!won" class="cards ops"><button v-for="o in OPS" :key="o" type="button" :aria-pressed="op === o" :disabled="a < 0" :aria-label="{ '+': '加', '−': '減', '×': '乘', '÷': '除' }[o]" :data-test="`solo-op-${OPS.indexOf(o)}`" @click="op = o">{{ o }}</button></div>
      <p v-if="log.length" class="text-center text-lg font-bold tabular-nums">{{ log.join('　') }}</p>
      <p v-if="hand.length === 1 && !won" class="note n">是 {{ fracText(hand[0]) }}，不是 10。再試一次。</p>
      <p v-if="hint && !won" class="note">先算 {{ fracText(answer![0][0]) }} {{ answer![0][1] }} {{ fracText(answer![0][2]) }} 看看。</p>
      <template v-if="won"><p class="note y">{{ hint ? '拿 1 顆星。不看提示有 2 顆。' : '沒看提示，拿 2 顆星。' }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', hint ? 1 : 2, { num })">收好，繼續走</button></template>
      <template v-else>
        <button type="button" class="btn line" :disabled="!log.length" data-test="solo-ten-reset" @click="reset">從頭算</button>
        <button v-if="!hint" type="button" class="min-h-11 underline underline-offset-4 font-bold" @click="hint = true; reset()">給我第一步的提示</button>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { touchSolo } from '../../../services/solo'
import type { SoloDone, SoloLetter } from '../../../utils/solo'
import { OPS, calc, fracText, solveTen, type Frac, type Op } from '../../../utils/soloPlay'
import { beep } from '../sound'

const props = defineProps<{ l: SoloLetter }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const num = computed(() => props.l.r?.num || []), all = computed(() => num.value.map((n): Frac => ({ n, d: 1 }))), answer = computed(() => num.value.length === 4 ? solveTen(all.value) : null)
const ready = ref(false), hand = ref<Frac[]>([]), a = ref(-1), op = ref<Op | ''>(''), log = ref<string[]>([]), hint = ref(false), won = ref(false)
function keep(n: number[]) { const l = props.l; touchSolo(() => { l.r = { num: n } }) }
function reset() { hand.value = [...all.value]; a.value = -1; op.value = ''; log.value = [] }
function tap(i: number) {
  if (a.value < 0 || !op.value || a.value === i) { a.value = a.value === i ? -1 : i; op.value = ''; return }
  const x = hand.value[a.value], y = hand.value[i], r = calc(x, op.value, y)
  if (!r.d) { beep(262, .3); return }
  log.value.push(`${fracText(x)} ${op.value} ${fracText(y)} = ${fracText(r)}`)
  const rest = hand.value.filter((_, k) => k !== i && k !== a.value)
  hand.value = [r, ...rest]
  op.value = ''; a.value = rest.length ? 0 : -1
  won.value = !rest.length && r.n === 10 && r.d === 1
  beep(won.value ? 988 : rest.length ? 659 : 262, .2)
}
</script>
