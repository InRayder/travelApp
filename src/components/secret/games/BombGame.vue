<template>
  <template v-if="state === 'ready'">
    <h3 class="text-xl font-black">題目：{{ topic }}</h3><p>說完按「傳出去」，把手機交給下一位。什麼時候爆，沒有人知道。</p>
    <i v-html="BOMB"></i><button type="button" class="btn" @click="light">點火</button>
  </template>
  <template v-else-if="state === 'on'">
    <h3 class="text-xl font-black">{{ topic }}</h3><i class="lit" v-html="BOMB.replace('bomb', 'bomb go')"></i>
    <div class="hold"><i v-html="doll(players[at].look)"></i><p class="text-xl font-bold">換{{ players[at].name }}說</p></div>
    <button type="button" class="btn !min-h-[72px] text-xl" @click="pass">傳出去</button>
  </template>
  <template v-else>
    <h3 class="text-xl font-black">在{{ players[at].name }}手上爆了！</h3><i v-html="BOOM.replace('bomb', 'bomb small')"></i>
    <GameRank :rows="players.map((p, i) => ({ p, win: i !== at, t: i === at ? `${p.name}，爆了` : p.name }))" />
  </template>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { TOPICS } from '../../../data/secretTasks'
import { BOMB, BOOM, doll } from '../art'
import type { Player } from '../players'
import { beep } from '../sound'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)]
const state = ref<'ready' | 'on' | 'over'>('ready'), at = ref(Math.floor(Math.random() * props.players.length))
let timer = 0
const light = () => {
  state.value = 'on'
  const boom = Date.now() + 14_000 + Math.random() * 22_000
  const tick = () => {
    if (Date.now() >= boom) { state.value = 'over'; beep(90, .7); navigator.vibrate?.(400); emit('end', props.players.filter((_, i) => i !== at.value).map(p => p.uid)); return }
    beep(620, .05)
    timer = window.setTimeout(tick, 800)
  }
  tick()
}
const pass = () => { at.value = (at.value + 1) % props.players.length }
onBeforeUnmount(() => clearTimeout(timer))
</script>
