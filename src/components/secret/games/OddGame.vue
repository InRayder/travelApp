<template>
  <template v-if="step === 'see'">
    <h3 class="text-xl font-black">{{ players[at].name }}看自己的詞</h3><p>只有一個人的詞不一樣。手機不會說你是哪一種。</p>
    <button type="button" class="long rounded-[20px] min-h-[240px] w-full text-white text-3xl font-black" :class="peek ? 'bg-[#241B2E]' : 'bg-[#A5312A]'" @pointerdown="peek = seen = true" @pointerup="peek = false" @pointerleave="peek = false" @pointercancel="peek = false" @keydown.space.prevent="peek = seen = true" @keyup.space="peek = false" @contextmenu.prevent>{{ peek ? word(players[at].uid) : '按住看詞' }}<small v-if="!peek" class="block text-base font-normal">放開就蓋住</small></button>
    <button type="button" class="btn" :disabled="!seen" @click="nextSee">{{ at < players.length - 1 ? `記住了，傳給${players[at + 1].name}` : '記住了，開始說' }}</button>
  </template>
  <template v-else-if="step === 'say'">
    <h3 class="text-xl font-black">輪流說自己的詞</h3><p>說跟自己的詞有關的話，讓同伴聽得懂，但不要太明顯。不能說出詞裡的字。</p>
    <ol class="rank"><li v-for="(p, i) in order" :key="p.uid"><i v-html="doll(p.look)"></i><span>{{ p.name }}</span><span class="text-sm text-[#6A645A]">第 {{ i + 1 }} 個說</span></li></ol>
    <button type="button" class="btn" @click="step = 'vote'">說完了，投票</button>
  </template>
  <template v-else-if="step === 'vote'">
    <h3 class="text-xl font-black">{{ players[votes.length].name }}，誰的詞不一樣？</h3><p>偷偷選。覺得是自己，也可以選自己。</p>
    <FacePick :people="players" :self="players[votes.length].uid" label="誰的詞不一樣" @update:model-value="vote" />
  </template>
  <template v-else-if="step === 'last'">
    <h3 class="text-xl font-black">{{ odd.name }}的詞不一樣！</h3><div class="hold"><i v-html="doll(odd.look, true)"></i></div><p>還有一次翻盤的機會：說出其他人的詞。先說完再按，按了才會公布。</p>
    <button type="button" class="btn" @click="over(true)">{{ odd.name }}說對了</button><button type="button" class="btn line" @click="over(false)">沒說對</button>
  </template>
  <template v-else><h3 class="text-xl font-black">{{ oddWon ? `${odd.name}贏了！` : `抓到${odd.name}了！` }}</h3><GameRank :rows="players.map(p => ({ p, win: (p === odd) === oddWon, t: `${p.name}的詞是「${word(p.uid)}」` }))" /></template>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { PAIRS } from '../../../data/secretTasks'
import { shuffle } from '../../../utils/secret'
import { doll } from '../art'
import type { Player } from '../players'
import FacePick from '../FacePick.vue'
import GameRank from './GameRank.vue'

const props = defineProps<{ players: Player[]; how: number }>()
const emit = defineEmits<{ end: [win: string[]] }>()
const [same, other] = shuffle(PAIRS[Math.floor(Math.random() * PAIRS.length)]), order = shuffle(props.players), odd = props.players[Math.floor(Math.random() * props.players.length)]
const step = ref<'see' | 'say' | 'vote' | 'last' | 'end'>('see'), at = ref(0), peek = ref(false), seen = ref(false), votes = ref<string[]>([]), oddWon = ref(false)
const word = (u: string) => u === odd.uid ? other : same
const nextSee = () => { peek.value = seen.value = false; if (at.value < props.players.length - 1) at.value++; else step.value = 'say' }
const over = (won: boolean) => { oddWon.value = won; step.value = 'end'; emit('end', props.players.filter(p => (p === odd) === won).map(p => p.uid)) }
const vote = (u: string) => {
  votes.value.push(u)
  if (votes.value.length < props.players.length) return
  // 過半選中才算抓到；抓到了還能猜別人的詞翻盤
  if (votes.value.filter(v => v === odd.uid).length * 2 > props.players.length) step.value = 'last'; else over(true)
}
</script>
