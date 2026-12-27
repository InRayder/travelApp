<template>
  <template v-if="i < 3">
    <h3 class="text-xl font-black">找到…</h3><div class="wordbox red"><small>{{ i + 1 }} / 3</small><p>{{ list[i] }}</p></div>
    <p>誰先指到？站在原地找，別跑到馬路上。</p><FacePick :people="players" label="誰先指到" @update:model-value="found" />
    <button type="button" class="btn line" @click="i++; done()">沒有人找到，換下一個</button>
  </template>
  <template v-else><h3 class="text-xl font-black">{{ win.length === 1 ? `${win[0].name}眼睛最利` : win.length ? '眼睛一樣利' : '這次都沒找到' }}</h3><GameRank :rows="players.map(p => ({ p, win: win.includes(p), t: `${p.name}先找到 ${n(p.uid)} 個` }))" /></template>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { FIND } from '../../../data/secretTasks'
import { shuffle } from '../../../utils/secret'
import type { Player } from '../players'
import FacePick from '../FacePick.vue'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const list = shuffle(FIND).slice(0, 3), i = ref(0), got = ref<string[]>([])
const n = (u: string) => got.value.filter(x => x === u).length
const win = computed(() => { const top = Math.max(...props.players.map(p => n(p.uid))); return top ? props.players.filter(p => n(p.uid) === top) : [] })
const done = () => { if (i.value === 3) emit('end', win.value.map(p => p.uid)) }
const found = (u: string) => { got.value.push(u); i.value++; done() }
</script>
