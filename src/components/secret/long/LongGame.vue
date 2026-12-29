<template>
  <!-- 長篇劇本殺：整個畫面都是遊戲，照順序一頁一頁看 -->
  <div class="lg full flex flex-col" data-test="long-game">
    <header class="sticky top-0 z-[2] bg-[#22394B] md:rounded-t-3xl px-3 pt-1">
      <div class="flex items-center gap-1.5 min-h-12"><button type="button" class="min-h-11 px-1 mr-auto font-bold text-[#F2B91D] whitespace-nowrap" data-test="long-back" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-chevron-left" class="mr-1.5" />離開</button>
        <template v-if="book && at > 0"><button type="button" class="tool" data-test="long-log-open" @click="over = 'log'">翻記錄</button><button type="button" class="tool" data-test="long-note-open" @click="over = 'note'">筆記</button></template><SoundButton /></div>
      <div class="h-[3px] mt-1 rounded bg-[#17293A]" role="progressbar" aria-label="讀到哪裡" :aria-valuenow="Math.round(at / steps.length * 100)" aria-valuemin="0" aria-valuemax="100"><i class="block h-full rounded bg-[#F2B91D] transition-[width]" :style="{ width: `${at / Math.max(1, steps.length) * 100}%` }"></i></div>
      <p class="py-1 text-sm text-[#C3D0D6]">{{ where }}</p>
    </header>

    <div class="flex-1 px-4 pt-3 pb-8">
      <p v-if="!book" class="gate">{{ error || '本子下載中…' }}</p>
      <LongPage v-else-if="step" :key="at" :doc="doc" :book="book" :g="g" :step="step" :here="here" :marks="local.marks" :notes="notesFor(turn ?? here[0] ?? 0)" :fact="fact!" @next="next" @mark="mark" />

      <!-- 今天的看完了 -->
      <div v-else-if="at < steps.length && nextPack" class="gate" data-test="long-rest">
        <h2>{{ early ? '還沒開始' : '先看到這裡' }}</h2>
        <p v-if="secret.kind === 'demo'">真的旅行時，要等時間到，或到下一站按「到了」。試玩不用等。</p>
        <p v-else>下一包{{ opensAt }}會自己打開{{ nextPack.k !== 'night' && !early ? '。到下一站按「到了」，會提早打開' : '' }}。</p>
        <p class="text-[#C3D0D6]">裡面有{{ inside }}。</p>
        <button type="button" class="go" :disabled="busy" data-test="long-open-next" @click="run(() => openNext(doc, new Date()))">{{ secret.kind === 'demo' ? '打開下一包' : '不等了，現在打開' }}</button>
        <p v-if="g.players.length > 1 && !onePhone" class="m">大家的手機會一起打開。</p>
      </div>
      <div v-else-if="at >= steps.length && book" class="flow" data-test="long-over-all">
        <h2>「{{ book.t }}」玩完了</h2>
        <LongAwards :fact="fact!" :chapter-six="wonLong(book, g)" />
        <div class="grid gap-2.5 mt-2"><button type="button" class="tg" @click="replay('open')">再看開場影片</button><button type="button" class="tg" @click="replay(wonLong(book, g) ? 'win' : 'lose')">再看結尾影片</button><button type="button" class="tg" @click="back">從揭曉再看一次</button></div>
        <LongFilm v-if="film" :book="book" :id="film" :label="`${book.t}的影片`" @done="film = ''" />
      </div>
    </div>

    <LongOver v-if="over && book" :book="book" :g="g" :here="here" :done="read" :local="local" :first="over" :chapter="step?.c ?? lastRead?.c ?? 0" :last="read.some(s => s.k === 'final') || step?.k === 'final'" :turn="turn" :notes-for="notesFor" @close="over = ''" @mark="mark" @save="saveLongHere(doc)" />
  </div>
</template>

<script setup lang="ts">
import '@fontsource/lxgw-wenkai-tc/400.css'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { computed, nextTick, ref, watch } from 'vue'
import { clocked, bookOf, loadBook, longHere, openNext, rolesHere, saveLongHere, type LongNotes } from '../../../services/longGame'
import { onePhone, secret } from '../../../services/secret'
import { CHAPTERS as Z, clock, dayIndex, openCount, packsOf, readable, stepsOf, wonLong, type LongGame } from '../../../utils/longGame'
import { longFactOf } from '../../../utils/secretAward'
import { localIsoDate } from '../../../utils/today'
import SoundButton from '../SoundButton.vue'
import { useAct } from '../useAct'
import LongAwards from './LongAwards.vue'
import LongFilm from './LongFilm.vue'
import LongOver from './LongOver.vue'
import LongPage from './LongPage.vue'
import { preload } from './images'
import './long.css'

const props = defineProps<{ doc: string; g: LongGame; now: Date }>()
const emit = defineEmits<{ close: []; top: [] }>()
const { busy, run } = useAct(), error = ref('')
const book = computed(() => bookOf(props.g)), here = computed(() => rolesHere(props.g)), local = longHere(props.doc)
// 整本的圖先下載好，旅途中沒有網路也看得到
watch(() => props.doc, () => { loadBook(props.g).then(preload).catch(e => { error.value = (e as Error).message }) }, { immediate: true })
const steps = computed(() => book.value ? stepsOf(book.value, props.g, here.value) : [])
const open = computed(() => openCount(props.g, props.now, clocked())), limit = computed(() => readable(steps.value, open.value, props.g.phase))
const at = computed(() => Math.min(local.i, steps.value.length)), step = computed(() => at.value < limit.value ? steps.value[at.value] : undefined)
/** 看過的，加上現在這一頁（要遮住的本子等看完才算） */
const read = computed(() => steps.value.slice(0, at.value + (step.value && !['book', 'role'].includes(step.value.k) ? 1 : 0))), lastRead = computed(() => steps.value[at.value - 1])
const turn = computed(() => step.value && 'r' in step.value ? step.value.r : undefined)
const where = computed(() => { const s = step.value || lastRead.value; return !s || s.p < 0 ? book.value?.t || '' : at.value >= steps.value.length ? book.value!.t : `第 ${s.d + 1} 天，第${Z[s.c]}章 ${book.value!.ch[s.c].t}` })
const fact = computed(() => book.value ? longFactOf(book.value, props.g, localIsoDate(props.now), read.value.flatMap(s => s.k === 'stamp' ? s.cs : [])) : undefined)

// ---- 還沒打開的 ----
const nextPack = computed(() => packsOf(props.g.days)[open.value]), early = computed(() => clocked() && dayIndex(props.g, props.now) < 0)
const opensAt = computed(() => { const p = nextPack.value; if (!p) return ''; const d = p.d - dayIndex(props.g, props.now); return `${d < 1 ? '今天' : d === 1 ? '明天' : `${d} 天後的`} ${clock(p.at)} ` })
const inside = computed(() => { const p = nextPack.value; return !p ? '' : p.k === 'book' ? `第${Z[p.cs[0]]}章的影片、信和本子` : p.k === 'find' ? '文件，還有兩件路上找到的東西' : p.d === props.g.days - 1 ? '最後一晚的檢查和大問題' : '晚上的聊天、檢查題和郵票' })

const go = async (i: number) => { local.i = i; saveLongHere(props.doc); await nextTick(); emit('top') }
const next = () => go(at.value + 1)
const back = () => go(steps.value.findIndex(s => s.k === 'end'))
const over = ref<'' | 'log' | 'note'>(''), film = ref('')
const replay = (id: string) => { film.value = id }
function mark(id: string) { const i = local.marks.indexOf(id); if (i < 0) local.marks.push(id); else local.marks.splice(i, 1); saveLongHere(props.doc) }
function notesFor(r: number): LongNotes { return local.notes[r] ||= { who: {}, time: [], cut: {}, free: '' } }
</script>
