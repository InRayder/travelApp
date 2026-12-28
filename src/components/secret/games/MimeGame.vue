<template>
  <template v-if="state === 'ready'">
    <h3 class="text-xl font-black">{{ who.name }}拿手機，放在額頭上</h3><p>螢幕朝外，其他人一起演給{{ who.name }}猜。四十五秒內，猜中五個就全隊過關。</p>
    <div class="hold"><i v-html="doll(who.look)"></i></div><button type="button" class="btn" @click="start">開始</button>
  </template>
  <template v-else-if="state === 'on'">
    <div class="wordbox"><small>{{ left }}</small><p>{{ words[log.length % words.length] }}</p></div>
    <div class="grid grid-cols-[1fr_2fr] gap-2"><button type="button" class="btn line !min-h-[76px]" @click="mark(false)">跳過</button><button type="button" class="btn !min-h-[76px] text-xl" @click="mark(true)">猜中了</button></div>
  </template>
  <template v-else>
    <h3 class="text-xl font-black">猜中 {{ n }} 個</h3><p>{{ n >= 5 ? '過關，全隊都算贏。' : '差一點，再接再厲。' }}</p>
    <ul class="grid gap-1.5"><li v-for="l in log" :key="l[0]" class="flex justify-between rounded-xl bg-[#F3ECDA] px-3.5 py-2">{{ l[0] }}<span class="text-[#6A645A]">{{ l[1] ? '猜中' : '跳過' }}</span></li></ul>
  </template>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { WORDS } from '../../../data/secretTasks'
import { shuffle } from '../../../utils/secret'
import { doll } from '../art'
import type { Player } from '../players'
import { beep } from '../sound'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const who = props.players[Math.floor(Math.random() * props.players.length)], words = shuffle(WORDS)
const state = ref<'ready' | 'on' | 'over'>('ready'), left = ref(45), log = ref<[string, boolean][]>([]), n = computed(() => log.value.filter(l => l[1]).length)
let timer = 0
const start = () => {
  state.value = 'on'
  const until = Date.now() + 45_000
  timer = window.setInterval(() => {
    left.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    if (left.value) return
    clearInterval(timer)
    state.value = 'over'
    beep(260, .5)
    emit('end', n.value >= 5 ? props.players.map(p => p.uid) : [])
  }, 200)
}
const mark = (ok: boolean) => { log.value.push([words[log.value.length % words.length], ok]); beep(ok ? 780 : 300, .1) }
onBeforeUnmount(() => clearInterval(timer))
</script>
