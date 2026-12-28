<template>
  <template v-if="state === 'ready'">
    <h3 class="text-xl font-black">燈一亮，搶按自己的格子</h3><p>手機放中間，每個人的手指先離開螢幕。太早按就出局。</p>
    <button type="button" class="btn" @click="arm">準備好了</button>
  </template>
  <template v-else-if="state === 'on'">
    <p class="lamp" :class="{ go }" aria-live="assertive">{{ lamp }}</p>
    <div class="pads" :class="{ many: players.length > 3 }">
      <button v-for="p in players" :key="p.uid" type="button" :disabled="out.includes(p.uid)" @pointerdown="tap(p.uid)" @keydown.enter="tap(p.uid)"><i v-html="doll(p.look)"></i>{{ out.includes(p.uid) ? '太早了' : p.name }}</button>
    </div>
  </template>
  <template v-else>
    <h3 class="text-xl font-black">{{ winner!.name }}最快！</h3><p>{{ ms ? `只花了 ${(ms / 1000).toFixed(2)} 秒。` : '其他人都太早按了。' }}</p>
    <GameRank :rows="players.map(p => ({ p, win: p === winner, t: p.name + (out.includes(p.uid) ? '，太早按' : '') }))" />
  </template>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { doll } from '../art'
import type { Player } from '../players'
import { beep } from '../sound'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
/** 長得很像「按！」的假字 */
const TRICK = ['接！', '桉！', '安！', '還沒…', '搜！']
const state = ref<'ready' | 'on' | 'over'>('ready'), lamp = ref('還沒…'), go = ref(false), out = ref<string[]>([]), win = ref(''), ms = ref(0)
const winner = computed(() => props.players.find(p => p.uid === win.value))
let timer = 0, at = 0
const arm = () => {
  state.value = 'on'
  const wait = 2500 + Math.random() * 4500
  let left = wait
  const step = () => {
    if (left <= 700) { timer = window.setTimeout(() => { lamp.value = '按！'; go.value = true; at = performance.now(); beep(880) }, left); return }
    if (props.how) lamp.value = TRICK[Math.floor(Math.random() * TRICK.length)]
    left -= 700
    timer = window.setTimeout(() => { if (left <= 700) lamp.value = '還沒…'; step() }, 700)
  }
  timer = window.setTimeout(step, 400)
}
const over = (u: string) => { clearTimeout(timer); win.value = u; state.value = 'over'; emit('end', [u]) }
const tap = (u: string) => {
  if (state.value !== 'on' || out.value.includes(u)) return
  if (go.value) { ms.value = performance.now() - at; over(u); return }
  out.value.push(u)
  beep(180, .3)
  if (out.value.length === props.players.length - 1) over(props.players.find(p => !out.value.includes(p.uid))!.uid)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>
