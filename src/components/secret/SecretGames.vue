<template>
  <!-- 串場小遊戲：都只要一支手機。前兩個算星星，贏的人敲蛋 -->
  <div class="flex flex-col gap-3">
    <div class="flex items-center"><button type="button" class="min-h-11 pr-3 underline text-[#6A645A]" data-test="games-back" @click="game ? game = undefined : emit('close')">{{ game ? '全部遊戲' : '回到今天' }}</button><b class="flex-1 text-right">{{ game?.n }}</b><SoundButton /></div>
    <template v-if="!game">
      <h2 class="text-xl font-black">等一下的空檔，玩一個</h2>
      <p class="text-[15px] text-[#6A645A]">都只要一支手機，沒網路也能玩。{{ day && day.phase === 'play' ? '今天前兩個，贏的人敲蛋拿 1 到 4 顆星，有參加的拿 1 顆。' : '現在玩的不算星星。' }}</p>
      <button type="button" class="btn" data-test="games-luck" @click="luck">幫我們挑一個</button>
      <div class="grid grid-cols-2 gap-2">
        <button v-for="g in GAMES" :key="g.id" type="button" class="box text-left flex flex-col gap-0.5" :class="done(g.id) ? '!bg-[#FBF0CB]' : ''" :disabled="!fits(g)" :data-test="`game-${g.id}`" @click="open(g)">
          <b class="text-[17px]">{{ g.n }}</b><span class="text-sm leading-snug text-[#6A645A]">{{ g.d }}</span><span class="mt-auto text-[13px] text-[#A5312A]">{{ !fits(g) ? `${CN(g.min!)}個人以上` : done(g.id) ? '玩過' : g.when }}</span>
        </button>
      </div>
    </template>
    <template v-else>
      <PhoneNeed :kind="over ? 'table' : game.hands" :note="over ? '看誰贏了' : undefined" />
      <p v-if="!over" class="rounded-2xl bg-[#F3ECDA] px-4 py-2"><small class="block text-[13px] text-[#A5312A]">這次的玩法</small>{{ game.how[how] }}</p>
      <component :is="VIEWS[game.id]" :key="round" :players="players" :how="how" @end="finish" />
      <EggPots v-if="over && counted >= 0 && day" :day="day" :at="counted" />
      <p v-if="prize" class="rounded-2xl bg-[#FBF0CB] px-4 py-3" data-test="games-prize"><template v-if="day && crimeOf(day)"><b>{{ prize }}可以多逼問一句。</b>打開「我的本子」，選一個已經回答過的人，另一句也要說出來。</template><template v-else><b>{{ prize }}贏到一條線索。</b>打開「我的本子」看，要不要公開自己決定。也可能是空的。</template></p>
      <button v-if="over" type="button" class="btn line" @click="open(game)">再玩一次</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, type Component } from 'vue'
import { GAMES, type GameId } from '../../data/secretTasks'
import { addGame } from '../../services/secret'
import { useNotificationStore } from '../../stores/notification'
import { crimeOf, extraOf } from '../../utils/secretCrime'
import { prizes } from '../../utils/secretScript'
import { CN, eggs, gameCounts, type SecretDay } from '../../utils/secret'
import EggPots from './EggPots.vue'
import PhoneNeed from './PhoneNeed.vue'
import SoundButton from './SoundButton.vue'
import type { Player } from './players'

type Game = (typeof GAMES)[number]
const props = defineProps<{ players: Player[]; day?: SecretDay }>()
const emit = defineEmits<{ close: [] }>()
const VIEWS: Record<GameId, Component> = {
  price: defineAsyncComponent(() => import('./games/PriceGame.vue')), match: defineAsyncComponent(() => import('./games/MatchGame.vue')), bomb: defineAsyncComponent(() => import('./games/BombGame.vue')),
  ten: defineAsyncComponent(() => import('./games/TenGame.vue')), fast: defineAsyncComponent(() => import('./games/FastGame.vue')), mime: defineAsyncComponent(() => import('./games/MimeGame.vue')),
  hunt: defineAsyncComponent(() => import('./games/HuntGame.vue')), odd: defineAsyncComponent(() => import('./games/OddGame.vue')), memo: defineAsyncComponent(() => import('./games/MemoGame.vue')),
}
const game = ref<Game>(), how = ref(-1), round = ref(0), over = ref(false), counted = ref(-1)
const fits = (g: Game) => (g.min || 2) <= props.players.length
const done = (id: GameId) => !!props.day?.games.some(g => g.id === id)
/** 劇本殺：這一場算星星，贏的人拿到一條線索，兇手劇本是一次追問 */
const prize = computed(() => { const d = props.day; if (!over.value || counted.value < 0 || d?.mode !== 'script') return ''; const at = d.games.slice(0, counted.value).filter(g => g.c).length, p = crimeOf(d) ? { uid: extraOf(d, at) } : prizes(d).find(x => x.i === at); return p ? d.names[p.uid] || '' : '' })
/** 每次換一種玩法 */
const open = (g: Game) => {
  how.value = game.value?.id === g.id ? (how.value + 1) % g.how.length : Math.floor(Math.random() * g.how.length)
  game.value = g
  round.value++
  over.value = false
  counted.value = -1
}
const luck = () => { const l = GAMES.filter(g => fits(g) && !done(g.id)), all = l.length ? l : GAMES.filter(fits); open(all[Math.floor(Math.random() * all.length)]) }
const finish = async (win: string[]) => {
  over.value = true
  const d = props.day, id = game.value!.id
  if (!d || d.phase !== 'play' || d.games.length >= 12) return
  const c = gameCounts(d, id), at = d.games.length
  try {
    await addGame(d.date, { id, win, pot: c && win.length ? eggs(win.length) : [], got: {}, c })
    if (c) counted.value = at
  } catch (e) { useNotificationStore().add(`${(e as Error).message}。這一場沒有算到星星`, 'error', 6000) }
}
</script>
