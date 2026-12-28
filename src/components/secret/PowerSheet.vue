<template>
  <SheetOver :title="card ? info!.n : '今天要哪個超能力？'" @close="emit('close')">
    <template v-if="!card">
      <p>每天三選一，只能用一次，別人不知道你選了什麼。</p>
      <button v-for="id in hand?.cards || []" :key="id" type="button" class="rounded-2xl bg-white text-[#2E2C29] p-4 text-left leading-snug" :disabled="busy" :data-test="`power-${id}`" @click="run(() => pickCard(day.date, uid, id))"><b class="text-xl text-[#6A3F85]">{{ of(id).n }}</b><span class="block">{{ of(id).d[mode] }}</span></button>
    </template>
    <template v-else>
      <p class="text-lg leading-relaxed">{{ info!.d[mode] }}</p>
      <div class="hold"><i v-html="doll(day.players.indexOf(uid))"></i></div>
      <!-- 時光倒流：挑一場換一顆蛋 -->
      <template v-if="card.id === 'redo'">
        <p v-if="card.egg">換好了：{{ gameName(card.egg.g) }}改成 {{ counted[card.egg.g]?.pot[card.egg.k] }} <span class="star">★</span></p>
        <template v-else-if="redos.length"><p>要換哪一顆？換了就不能再換回來。</p><button v-for="r in redos" :key="`${r.g}${r.k}`" type="button" class="btn" :disabled="busy" @click="run(() => useCard(day.date, uid, { egg: r }))">{{ gameName(r.g) }}：改選第 {{ r.k + 1 }} 顆蛋</button></template>
        <p v-else>贏了小遊戲、敲完蛋之後，再回來這裡換。</p>
      </template>
      <template v-else-if="card.on">
        <p v-if="card.id === 'xray'" class="text-lg font-bold">{{ spied ? `${name(card.who!)}選的是「${of(spied.id).n}」。` : `${name(card.who!)}還沒選，等一下再來看。` }}</p>
        <p v-else-if="card.id === 'smoke'">你放了：「{{ card.fake }}」</p>
        <p v-else>{{ counted.length > (card.at ?? 0) ? '已經用掉了。' : '生效中，下一場小遊戲就算兩倍。' }}</p>
      </template>
      <template v-else-if="card.id === 'smoke'">
        <p>放哪一條假線索？</p>
        <button v-for="f in fakes" :key="f" type="button" class="rounded-2xl bg-white text-[#2E2C29] p-4 text-left" :disabled="busy" @click="run(() => useCard(day.date, uid, { fake: f }))">{{ f }}</button>
      </template>
      <template v-else-if="card.id === 'xray'"><p>要偷看誰？</p><FacePick :people="players.filter(p => p.uid !== uid)" label="要偷看誰" @update:model-value="u => run(() => useCard(day.date, uid, { who: u }))" /></template>
      <template v-else-if="card.id === 'double'">
        <p v-if="counted.length > 1">今天算星星的兩場都玩完了，這張用不到。</p>
        <button v-else type="button" class="btn" :disabled="busy" @click="run(() => useCard(day.date, uid))">現在用</button>
      </template>
      <p v-else>已經生效，不用再按。</p>
    </template>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { CARDS, FAKES, GAMES, type CardId } from '../../data/secretTasks'
import { boxOn, pickCard, refreshDay, useCard } from '../../services/secret'
import { countedGames, shuffle, type SecretDay } from '../../utils/secret'
import FacePick from './FacePick.vue'
import SheetOver from './SheetOver.vue'
import { doll } from './art'
import { playersOf } from './players'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; uid: string }>()
const emit = defineEmits<{ close: [] }>()
const { busy, run } = useAct()
/** 只有這三種玩法有超能力 */
const mode = props.day.mode === 'spy' || props.day.mode === 'pin' ? props.day.mode : 'all'
const of = (id: CardId) => CARDS.find(c => c.id === id)!
const name = (u: string) => props.day.names[u] || '旅伴'
const players = computed(() => playersOf(props.day))
const hand = computed(() => boxOn(props.day.date).hands[props.uid]), card = computed(() => boxOn(props.day.date).cards[props.uid]), info = computed(() => card.value && of(card.value.id))
const spied = computed(() => card.value?.who ? boxOn(props.day.date).cards[card.value.who] : undefined)
const counted = computed(() => countedGames(props.day))
const gameName = (i: number) => GAMES.find(g => g.id === counted.value[i]?.id)?.n || '小遊戲'
/** 自己敲過、旁邊還有沒人選的蛋 */
const redos = computed(() => counted.value.flatMap((g, i) => g.got[props.uid] === undefined || g.win.some(u => g.got[u] === undefined) ? [] : g.pot.map((_, k) => ({ g: i, k })).filter(x => !Object.values(g.got).includes(x.k))))
const fakes = shuffle(FAKES.filter(f => !props.day.fakes.includes(f))).slice(0, 3)
onMounted(() => { if (card.value?.who && !spied.value) void refreshDay(props.day.date) })
</script>
