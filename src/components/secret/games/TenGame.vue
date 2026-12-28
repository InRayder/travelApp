<template>
  <template v-if="times.length < players.length">
    <h3 class="text-xl font-black">換{{ players[times.length].name }}，停在剛好 {{ goal }} 秒</h3>
    <p class="text-center text-7xl font-black tabular-nums py-6" aria-hidden="true">{{ clock }}</p>
    <div class="hold"><i v-html="doll(players[times.length].look)"></i></div>
    <button type="button" class="btn !min-h-[88px] text-2xl" @click="press">{{ from ? '停！' : '開始' }}</button>
  </template>
  <template v-else><h3 class="text-xl font-black">{{ rows.filter(r => r.win).map(r => r.p.name).join('、') }}最接近 {{ goal }} 秒</h3><GameRank :rows="rows" /></template>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { doll } from '../art'
import type { Player } from '../players'
import { beep } from '../sound'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const goal = 7 + Math.floor(Math.random() * 7)
const times = ref<number[]>([]), from = ref(0), shown = ref(0)
/** 三秒後（或從一開始）就把數字藏起來 */
const clock = computed(() => !from.value ? (props.how ? '？' : '0.0') : props.how || shown.value >= 3 ? '？' : shown.value.toFixed(1))
const off = (t: number) => Math.round(Math.abs(t - goal) * 100)
const rows = computed(() => { const best = Math.min(...times.value.map(off)); return props.players.map((p, i) => ({ p, win: off(times.value[i]) === best, t: `${p.name}停在 ${times.value[i].toFixed(2)} 秒` })) })
let timer = 0
const press = () => {
  if (!from.value) { from.value = performance.now(); shown.value = 0; beep(660, .08); timer = window.setInterval(() => { shown.value = (performance.now() - from.value) / 1000 }, 60); return }
  clearInterval(timer)
  times.value.push((performance.now() - from.value) / 1000)
  from.value = 0
  beep(440, .12)
  if (times.value.length === props.players.length) emit('end', rows.value.filter(r => r.win).map(r => r.p.uid))
}
onBeforeUnmount(() => clearInterval(timer))
</script>
