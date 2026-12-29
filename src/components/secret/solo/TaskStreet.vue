<template>
  <!-- 看看四周的兩種：街角賓果、猜猜多少錢 -->
  <div class="flex flex-col gap-3" data-test="solo-street">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <template v-if="l.k === 'bingo'">
      <p>在附近走走，看到哪一樣就點哪一格。連成一條線拿 1 顆星，兩條線有 2 顆。</p>
      <div class="bingo"><button v-for="(n, i) in cells" :key="n" type="button" :aria-pressed="seen.includes(i)" :class="{ line: lines.some(x => x.includes(i)) }" :data-test="`solo-cell-${i}`" @click="tick(i)">{{ SOLO_STREET[n] }}</button></div>
      <p v-if="lines.length" class="note y" role="status">{{ lines.length > 1 ? `連成 ${lines.length} 條線了！拿 2 顆星。` : '連成一條線了！要收好，還是再找一條？' }}</p>
      <p v-else class="text-center font-bold">看到 {{ seen.length }} 樣</p>
      <button v-if="lines.length" type="button" class="btn" data-test="solo-done" @click="emit('done', lines.length > 1 ? 2 : 1, { b: cells, x: seen })">收好，繼續走</button>
      <p class="text-[15px] text-[#6A645A]">可以邊走邊找，關掉再打開，點過的還在。過馬路時先收起手機。</p>
    </template>
    <template v-else>
      <p>{{ step < 1 ? '挑一樣想知道價錢的東西，先不要看標價。' : step < 2 ? '好，現在去看標價。' : '對答案！' }}</p>
      <label class="grid gap-1 font-bold">挑了什麼？<input v-model="text" maxlength="10" :disabled="step > 0" class="font-normal min-h-12 rounded-xl border-2 border-[#E6DDC8] bg-white px-3" placeholder="可以不寫，例如：烤糯米糰子" data-test="solo-text"></label>
      <label class="grid gap-1 font-bold">我猜（用當地的錢）<input v-model="guess" type="number" inputmode="decimal" min="0" :disabled="step > 0" class="w-full min-w-0 font-black text-2xl min-h-14 rounded-xl border-2 border-[#E6DDC8] bg-white px-3 tabular-nums" data-test="solo-guess-price"></label>
      <button v-if="step < 1" type="button" class="btn" :disabled="!(+guess > 0)" data-test="solo-price-lock" @click="step = 1">猜好了，不能改</button>
      <template v-else>
        <label class="grid gap-1 font-bold">標價是<input v-model="real" type="number" inputmode="decimal" min="0" :disabled="step > 1" class="w-full min-w-0 font-black text-2xl min-h-14 rounded-xl border-2 border-[#E6DDC8] bg-white px-3 tabular-nums" data-test="solo-real-price"></label>
        <button v-if="step < 2" type="button" class="btn" :disabled="!(+real > 0)" data-test="solo-price-open" @click="step = 2; beep(off <= 20 ? 988 : 523, .3)">對答案</button>
        <template v-else><p class="note y">{{ off ? `${+guess > +real ? '猜貴了' : '猜便宜了'}，差 ${off}%。` : '一塊錢都沒差！' }}{{ off <= 20 ? '好準，拿 2 顆星。' : '拿 1 顆星，差兩成以內有 2 顆。' }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', off <= 20 ? 2 : 1, { off, t: text.trim() })">收好，繼續走</button></template>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { SOLO_STREET, soloTask } from '../../../data/soloClues'
import { touchSolo } from '../../../services/solo'
import { shuffle, type SoloDone, type SoloLetter } from '../../../utils/solo'
import { bingoLines } from '../../../utils/soloPlay'
import { beep } from '../sound'

const props = defineProps<{ l: SoloLetter }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const task = soloTask(props.l.k), text = ref(''), guess = ref<number | string>(''), real = ref<number | string>(''), step = ref(0)
/** 差幾成。不到 1% 也要說有差 */
const off = computed(() => { const d = Math.abs(+guess.value / +real.value - 1) * 100; return d ? Math.max(1, Math.round(d)) : 0 })
const save = (r: SoloDone) => { const l = props.l; touchSolo(() => { l.r = r }) }
// 九格抽好就存，關掉再打開才會是同一張
if (props.l.k === 'bingo' && props.l.r?.b?.length !== 9) save({ b: shuffle(SOLO_STREET.map((_, i) => i), Math.random).slice(0, 9), x: [] })
const cells = computed(() => props.l.r?.b || []), seen = computed(() => props.l.r?.x || []), lines = computed(() => bingoLines(seen.value))
function tick(i: number) {
  const n = lines.value.length
  save({ b: cells.value, x: seen.value.includes(i) ? seen.value.filter(x => x !== i) : [...seen.value, i] })
  beep(lines.value.length > n ? 988 : 659, .15)
}
</script>
