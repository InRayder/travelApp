<template>
  <template v-if="!end">
    <h3 class="text-xl font-black">{{ asking ? '收據是多少？' : ask }}</h3>
    <p class="text-[15px] text-[#6A645A]">{{ asking ? '結帳後，把真的金額打進來。還沒結帳可以先放著。' : `${p.name}偷偷猜，猜好交給下一位。` }}</p>
    <form class="grid gap-3" @submit.prevent="next">
      <label class="block"><span class="text-[13px] text-[#6A645A]">{{ asking ? '真的金額' : '你猜' }}（{{ unit }}）</span>
        <input v-model="text" type="text" inputmode="numeric" maxlength="9" autocomplete="off" class="mt-1 w-full h-16 rounded-2xl border-2 border-[#E6DDC8] bg-white text-center text-3xl font-black tabular-nums" data-test="price-input" />
      </label>
      <button type="submit" class="btn" :disabled="!value">{{ asking ? '看誰最接近' : at < players.length - 1 ? `猜好了，傳給${players[at + 1].name}` : '猜好了' }}</button>
    </form>
  </template>
  <template v-else><h3 class="text-xl font-black">一共 {{ unit }} {{ real.toLocaleString() }}</h3><GameRank :rows="rows" /></template>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { PRICE_ASK } from '../../../data/secretTasks'
import { useTripStore } from '../../../stores/trip'
import type { Player } from '../players'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const unit = useTripStore().currentCurrency.symbol
const ask = PRICE_ASK[Math.floor(Math.random() * PRICE_ASK.length)]
const text = ref(''), guess = ref<number[]>([]), real = ref(0), end = ref(false)
const at = computed(() => guess.value.length), p = computed(() => props.players[at.value]), asking = computed(() => at.value >= props.players.length)
const value = computed(() => Number(text.value.replace(/[^\d.]/g, '')) || 0)
/** 不能超過的玩法：超過的排到最後面 */
const off = (g: number) => Math.abs(g - real.value) + (props.how && g > real.value ? 1e12 : 0)
const best = computed(() => Math.min(...guess.value.map(off)))
const rows = computed(() => props.players.map((q, i) => ({ p: q, win: off(guess.value[i]) === best.value, t: `${q.name}猜 ${guess.value[i].toLocaleString()}，${props.how && guess.value[i] > real.value ? '超過了' : `差 ${Math.abs(guess.value[i] - real.value).toLocaleString()}`}` })).sort((a, b) => Number(b.win) - Number(a.win)))
const next = () => {
  if (!value.value) return
  if (!asking.value) guess.value.push(value.value)
  else { real.value = value.value; end.value = true; emit('end', rows.value.filter(r => r.win).map(r => r.p.uid)) }
  text.value = ''
}
</script>
