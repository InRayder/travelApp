<template>
  <template v-if="!over">
    <h3 class="text-xl font-black">{{ !seq.length ? '把行李收好' : showing ? '看清楚…' : `換${players[at].name}${how ? '倒著' : ''}按` }}</h3>
    <p>{{ seq.length ? `${seq.length} 樣行李${showing ? '' : `，按了 ${k} 樣`}` : '先看哪幾格亮，再按。對了就多一個，換下一個人。按錯的人停在這裡，其他人算贏。' }}</p>
    <div class="tiles"><button v-for="(t, i) in TILES" :key="i" type="button" :class="{ lit: lit === i }" :disabled="showing || !seq.length" :aria-label="`第 ${i + 1} 格`" @click="tap(i)"><i v-html="t"></i></button></div>
    <button v-if="!seq.length" type="button" class="btn" @click="more">開始</button>
  </template>
  <template v-else><h3 class="text-xl font-black">{{ players[at].name }}收錯了</h3><p>這次收到 {{ seq.length }} 樣。</p><GameRank :rows="players.map((p, i) => ({ p, win: i !== at, t: `${p.name}${i === at ? '，按錯' : '，過關'}` }))" /></template>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { TILES } from '../art'
import type { Player } from '../players'
import { beep } from '../sound'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const HZ = [392, 494, 587, 784]
const seq = ref<number[]>([]), at = ref(Math.floor(Math.random() * props.players.length)), k = ref(0), showing = ref(false), lit = ref(-1), over = ref(false)
const timers: number[] = []
const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms))
const flash = (i: number) => { lit.value = i; beep(HZ[i], .3); later(() => { if (lit.value === i) lit.value = -1 }, 330) }
const more = () => {
  seq.value.push(Math.floor(Math.random() * 4))
  k.value = 0
  showing.value = true
  seq.value.forEach((x, n) => later(() => flash(x), 500 + n * 520))
  later(() => { showing.value = false }, 600 + seq.value.length * 520)
}
const tap = (i: number) => {
  const list = props.how ? [...seq.value].reverse() : seq.value
  flash(i)
  if (i !== list[k.value]) { over.value = true; beep(120, .5); emit('end', props.players.filter((_, n) => n !== at.value).map(p => p.uid)); return }
  if (++k.value < list.length) return
  at.value = (at.value + 1) % props.players.length
  showing.value = true
  later(more, 700)
}
onBeforeUnmount(() => timers.forEach(clearTimeout))
</script>
