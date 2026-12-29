<template>
  <!-- 劇情：每天的短片、信、小遊戲和真相，隨時能重看 -->
  <div class="flex flex-col gap-3" data-test="secret-plot">
    <SecretFilm v-if="film === 'open' && day" :day="day" again @done="film = ''" />
    <EndFilm v-else-if="film === 'end' && day" :day="day" again @done="film = ''" />
    <template v-else>
      <section v-if="books.length" class="grid gap-2" data-test="plot-longs"><h2 class="font-black">長篇劇本殺</h2><button v-for="l in books" :key="l.doc" type="button" class="night rounded-[18px] min-h-[60px] px-4 flex items-center gap-3 text-left" @click="emit('long', l.doc)"><font-awesome-icon icon="fa-solid fa-book-open" class="text-[#F2C94C]" /><span><b>{{ LONG_SHELF.find(x => x.id === l.g.id)?.t || bookOf(l.g)?.t || 'Claude 寫的長篇' }}</b><small class="block opacity-80">{{ l.g.phase === 'done' ? '玩完了，影片、本子和真相都能重看' : l.g.quit ? '收起來了' : '還在玩' }}</small></span></button></section>
      <button v-if="soloGame?.film" type="button" class="night rounded-[18px] min-h-[60px] px-4 flex items-center gap-3 text-left" data-test="plot-solo" @click="emit('solo')"><font-awesome-icon icon="fa-solid fa-envelope" class="text-[#F2C94C]" /><span><b>昨天的旅人</b><small class="block opacity-80">{{ soloGame.end ? '走完了，信、明信片和郵票都能重看' : '還在玩，猜完的信和明信片都能重看' }}</small></span></button>
      <p v-if="!days.length && !books.length && !soloGame?.film">還沒有劇情。玩過第一天之後，短片、信和真相都會收在這裡。</p>
      <div v-else-if="days.length" class="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="哪一天"><button v-for="d in days" :key="d.date" type="button" class="shrink-0 min-h-[52px] px-4 rounded-2xl border-2 leading-tight" :class="d === day ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8] bg-white'" :aria-pressed="d === day" @click="at = d.date"><b>{{ short(d.date) }}</b><small class="block">{{ dayTitle(d) }}</small></button></div>
      <template v-if="day">
        <button type="button" class="night rounded-[18px] min-h-[64px] px-4 flex items-center gap-3 text-left" data-test="plot-open" @click="film = 'open'"><font-awesome-icon icon="fa-solid fa-play" class="text-[#F2C94C]" /><span><small class="block opacity-80">開場短片</small><b>{{ storyFor(day).film.title }}</b></span></button>
        <section v-for="l in letters" :key="l.id" class="box"><small class="text-[#A5312A]">第 {{ letterNo(day, l.id) }} 封信</small><p v-for="t in l.t" :key="t">{{ t }}</p></section>
        <section v-if="day.games.length" class="box"><small class="text-[#A5312A]">小遊戲</small><p v-for="(g, i) in day.games" :key="i">{{ GAMES.find(x => x.id === g.id)?.n }}：{{ g.win.length === day.players.length ? g.id === 'mime' ? '全隊過關' : '大家都贏' : g.win.length ? `${g.win.map(u => day!.names[u] || '旅伴').join('、')}贏` : '沒有人贏' }}</p></section>
        <details v-if="day.mode === 'script'" class="fold"><summary>案件板和公用文件</summary><div class="pt-2 grid gap-3"><BoardPosts :day="day" /><DocList :day="day" /></div></details>
        <section v-if="notes.length" class="box" data-test="plot-notes"><small class="text-[#A5312A]">我的筆記，只有這支手機看得到</small><p v-for="(t, i) in notes" :key="i" class="whitespace-pre-line [overflow-wrap:anywhere]">{{ t }}</p></section>
        <template v-if="day.end">
          <section v-if="hasTasks(day)" class="night rounded-[18px] px-4 py-3.5" data-test="plot-truth"><small class="text-[#F2C94C]">今晚的真相</small>
            <p v-for="(t, u) in day.end.tasks" :key="u" class="mt-1.5"><b>{{ day.names[u] }}{{ day.mode === 'spy' ? '是臥底' : '' }}</b>：{{ t }}<span class="block text-sm opacity-80">{{ day.end.done[u] ? '有做到' : '沒做到' }}，{{ day.end.hit[u] ? day.mode === 'spy' ? '被抓到' : '被猜中' : day.mode === 'spy' ? '沒被抓到' : '沒被猜中' }}</span></p></section>
          <details v-else class="fold" data-test="plot-truth"><summary>{{ goesOn(day) ? '那天晚上確認的事' : hasBoard(day) ? '真相和每一題的說明' : '那天晚上的真相' }}</summary><component :is="day.mode === 'pin' ? PinReveal : day.mode === 'bomb' ? BombReveal : StoryReveal" class="pt-2" :day="day" again /></details>
          <button v-if="!goesOn(day)" type="button" class="night rounded-[18px] min-h-[64px] px-4 flex items-center gap-3 text-left" data-test="plot-end" @click="film = 'end'"><font-awesome-icon icon="fa-solid fa-play" class="text-[#F2C94C]" /><span><small class="block opacity-80">結局</small><b>{{ storyFor(day).end(won(day), day.players.length).title }}</b></span></button>
          <AwardCard :key="day.date" :day="day" />
          <DayStars :day="day" />
        </template>
        <p v-else class="text-[15px] text-[#6A645A]">今晚揭曉後，真相和結局才會放進來。</p>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { EVENTS, FEELS, GAMES } from '../../data/secretTasks'
import { LONG_SHELF, bookOf, inLong, loadBook, longList } from '../../services/longGame'
import { soloGame } from '../../services/solo'
import { clueLines, loadDay, notesDay, pastDays, readNotes } from '../../services/secret'
import { dayTitle, fillN, hasBoard, hasTasks, letterNo } from '../../utils/secret'
import { goesOn } from '../../utils/secretScript'
import AwardCard from './award/AwardCard.vue'
import BombReveal from './BombReveal.vue'
import BoardPosts from './BoardPosts.vue'
import DayStars from './DayStars.vue'
import DocList from './DocList.vue'
import EndFilm from './EndFilm.vue'
import PinReveal from './PinReveal.vue'
import SecretFilm from './SecretFilm.vue'
import StoryReveal from './StoryReveal.vue'
import { storyFor } from './films'
import { won } from './outcome'

const emit = defineEmits<{ long: [doc: string]; solo: [] }>()
const books = computed(() => longList.value.filter(l => inLong(l.g)))
watch(books, l => l.forEach(x => { if (x.g.id === 'w') void loadBook(x.g).catch(() => undefined) }), { immediate: true })
const days = computed(() => pastDays()), at = ref(''), film = ref<'' | 'open' | 'end'>('')
const day = computed(() => days.value.find(d => d.date === at.value) || days.value[days.value.length - 1])
watch(() => day.value?.date, d => { if (d) void loadDay(d) }, { immediate: true })
const short = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`
const notes = computed(() => {
  const d = day.value
  if (!d) return []
  const n = readNotes(notesDay(d))
  return [...d.players.flatMap(u => { const x = n.x[u], t = [x?.feel === undefined ? '' : FEELS[x.feel], x?.t?.trim()].filter(Boolean).join('，'); return t ? [`${d.names[u] || '旅伴'}：${t}`] : [] }), ...(n.seq.length ? [`先後順序：\n${n.seq.map((t, i) => `${i + 1}. ${t}`).join('\n')}`] : []), ...(n.free.trim() ? [n.free.trim()] : [])]
})
const letters = computed(() => { const d = day.value; return !d ? [] : d.letters.filter(l => l.k !== 'game' && d.shown.includes(l.id)).map(l => ({ id: l.id, t: l.k === 'event' ? [`突發事件：${EVENTS[l.ev!].n}`, fillN(EVENTS[l.ev!].t, d.players.length)] : clueLines(d, l.id) })).filter(l => l.t.length) })
</script>
