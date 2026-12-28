<template>
  <h3 class="text-xl font-black">{{ q }}</h3>
  <template v-if="!end">
    <p class="rounded-2xl bg-[#2E2C29] text-white px-4 py-3 flex"><b class="flex-1">現在是{{ players[votes.length].name }}選</b>{{ votes.length + 1 }} / {{ players.length }}</p>
    <FacePick :people="players" label="選一個人" @update:model-value="pick" />
  </template>
  <template v-else><p>{{ win.length ? how ? '有人想的不一樣。' : '有默契！' : '這次沒有人贏。' }}</p><GameRank :rows="rows" /></template>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { QS } from '../../../data/secretTasks'
import type { Player } from '../players'
import FacePick from '../FacePick.vue'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const q = QS[Math.floor(Math.random() * QS.length)]
const votes = ref<string[]>([]), end = computed(() => votes.value.length >= props.players.length)
const count = (u: string) => votes.value.filter(v => v === u).length
const win = computed(() => { const top = Math.max(...votes.value.map(count)); return props.players.filter((_, i) => props.how ? count(votes.value[i]) === 1 : top > 1 && count(votes.value[i]) === top) })
const rows = computed(() => props.players.map((p, i) => ({ p, win: win.value.includes(p), t: `${p.name}選了${props.players.find(x => x.uid === votes.value[i])?.name}` })))
const pick = (u: string) => { votes.value.push(u); if (end.value) emit('end', win.value.map(p => p.uid)) }
</script>
