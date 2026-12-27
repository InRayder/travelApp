<template>
  <!-- 不印也能玩：阿琵當棋子 -->
  <section data-test="book-play">
    <div class="flex items-center gap-3">
      <button type="button" class="shrink-0 h-12 px-5 rounded-2xl bg-[#E6B422] font-black disabled:opacity-60" :disabled="busy" data-test="book-roll" @click="roll">{{ game.winner === null ? '走走看' : '再玩一次' }}</button>
      <p class="flex-1 min-w-0 text-[15px] leading-snug" role="status" data-test="book-log">{{ log || `換${names[game.turn]}。` }}</p>
    </div>
    <div ref="box" class="mt-3 overflow-x-auto rounded-2xl bg-[#2F5D50] p-2.5">
      <FitBox :w="1188" :h="840" :scale="scale">
        <BookBoard :squares="book.board" :name="name" :players="names.length" :at="game.at[game.turn]">
          <template #default="{ spot }">
            <div v-for="(at, i) in game.at" :key="i" class="pawn" :style="pawn(spot(at), i)" :aria-label="`${names[i]}在${book.board[at]?.name}`" v-html="dolls[i]"></div>
          </template>
        </BookBoard>
      </FitBox>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { boardAt, newGame, playTurn } from '../../utils/booklet'
import { dollArt } from './bookArt'
import BookBoard from './BookBoard.vue'
import FitBox from './FitBox.vue'
import { BOOK } from './useBook'

const props = defineProps<{ name: string; width: number }>()
const book = inject(BOOK)!
const names = computed(() => (book.value.people.length ? book.value.people.map(p => p.name) : ['我']))
const dolls = computed(() => book.value.people.map(p => dollArt(p.outfit)))
/** 手機上不縮太小，字才看得到，左右捲就好 */
const scale = computed(() => Math.max(0.62, (props.width - 20) / 1188))
const game = ref(newGame(names.value.length)), log = ref(''), busy = ref(false), box = ref<HTMLElement>()
const pawn = (at: { left: string; top: string }, i: number) => ({ left: `calc(${at.left} + ${i * Math.min(38, 84 / Math.max(1, names.value.length - 1)) - 8}px)`, top: `calc(${at.top} - 34px)` })

let gone = false
onBeforeUnmount(() => { gone = true })
const reset = () => { game.value = newGame(names.value.length); log.value = '' }
watch(() => [book.value.tripId, book.value.board.length, names.value.length].join(), reset)
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function follow() {
  const el = box.value
  if (el && el.scrollWidth > el.clientWidth) el.scrollTo?.({ left: (102 + boardAt(game.value.at[game.value.turn]).col * 164) * scale.value - el.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' })
}
onMounted(follow)

async function roll() {
  if (busy.value) return
  if (game.value.winner !== null) { reset(); follow(); return }
  busy.value = true
  const me = game.value.turn, steps = 1 + Math.floor(Math.random() * 3), r = playTurn(game.value, book.value.board, steps), sq = book.value.board[r.landed]
  // 先走到那格，停一下再照格子上寫的走
  game.value = { ...game.value, at: game.value.at.map((n, i) => (i === me ? r.landed : n)) }
  follow()
  if (!calm()) await new Promise(ok => setTimeout(ok, 500))
  if (gone) return
  game.value = r.game
  log.value = r.game.winner !== null ? `${names.value[me]}先到家，贏了！`
    : `${names.value[me]}走 ${steps} 格，到「${sq.name}」。${sq.say ? `${sq.say}。` : ''}${r.skipped.map(i => `${names.value[i]}停一次。`).join('')}換${names.value[r.game.turn]}。`
  follow()
  busy.value = false
}
</script>

<style scoped>
.pawn { position: absolute; width: 62px; height: 68px; transition: left 0.35s, top 0.35s; pointer-events: none; } .pawn :deep(svg) { width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) { .pawn { transition: none; } }
</style>
