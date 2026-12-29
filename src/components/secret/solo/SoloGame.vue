<template>
  <!-- 昨天的旅人：整頁。開始、短片、每天的信和小挑戰、晚上猜、見面、紀念品 -->
  <div class="flex flex-col gap-3 -mx-4 px-4 pb-[120px] -mb-[120px] min-h-[calc(100dvh-60px)]" :class="{ 'solo-dark': dark }" data-test="solo-game">
    <div class="flex items-center justify-between"><button type="button" class="min-h-12 pr-4 font-bold" data-test="solo-back" @click="back"><font-awesome-icon icon="fa-solid fa-chevron-left" class="mr-1.5" />{{ sub ? '回去' : '離開' }}</button><SoundButton v-if="g?.film" /></div>
    <p v-if="secret.kind === 'demo' && !g" class="rounded-2xl bg-[#E3ECD6] text-[#2E2C29] px-4 py-2.5 text-[15px]">這是試玩：不用等時間，離開範例行程後不會留下紀錄。</p>

    <SoloStart v-if="!g" :now="now" />
    <SoloFilm v-else-if="!g.film" @done="touchSolo(x => { x.film = true })" />
    <SoloBook v-else-if="sub === 'book'" :g="g" />
    <template v-else-if="g.mail && !g.mailed">
      <h2 class="text-2xl font-black">先等一下，有你的信</h2>
      <SoloEnvelope v-if="!mail" hint="上一趟寫的，他送到了。點一下蠟封打開。" note="上一趟的你寫的信" @open="mail = true" />
      <template v-else><div class="paperbox"><p class="whitespace-pre-line [overflow-wrap:anywhere]" data-test="solo-mail">{{ g.mail.t }}</p><p class="by">{{ g.mail.from }}，{{ +g.mail.d.slice(0, 4) }}/{{ +g.mail.d.slice(5, 7) }}/{{ +g.mail.d.slice(8) }}</p></div><button type="button" class="btn" data-test="solo-mail-ok" @click="openMail(now)">收好，出發</button></template>
    </template>
    <SoloMeet v-else-if="sub === 'meet'" :g="g" @meet="t => meetSolo(t, now)" @done="fresh = true; sub = ''" />
    <SoloGifts v-else-if="g.end" :g="g" :fresh="fresh" />
    <SoloReveal v-else-if="sub === 'reveal' && last" :g="g" :d="last" @done="sub = ''" />
    <SoloNight v-else-if="sub === 'night' && d && !d.done" :d="d" :now="now" @step="emit('top')" @done="sub = 'reveal'" />
    <component :is="TASK[d.l[at].k as keyof typeof TASK]" v-else-if="sub === 'task' && d && d.l[at]" :key="`${at}${d.l[at].k}`" :l="d.l[at]" :gap="gapOf(d, at)" @done="done" @none="none" />
    <TaskFrame v-else-if="sub === 'film' && d" :key="`film${pickN}`" :l="{ o: 0, k: 'shoot', n: pickN }" extra @done="filmed" @other="nextFilm" />
    <SoloLetter v-else-if="d && open >= 0" :key="open" :d="d" :i="open" :now="now" @go="at = open; sub = 'task'" @skipped="emit('top')" />
    <template v-else-if="last && (d?.done || !d) && (soloMeet(now) || d?.done)">
      <h2 class="text-2xl font-black">{{ d?.done ? '今天的明信片' : '最後一張明信片' }}</h2>
      <SoloPostcard :key="last.d" :g="g" :d="last" write />
      <button v-if="soloMeet(now)" type="button" class="btn" data-test="solo-go-meet" @click="sub = 'meet'">他來了，去見他</button>
      <template v-else><p>明天再到第一個地方，就會收到下一封信。{{ ask }}</p><button v-if="secret.kind === 'demo'" type="button" class="btn" data-test="solo-tomorrow" @click="secret.demoDate = tomorrow">玩下一天</button></template>
    </template>
    <p v-else-if="!soloToday(now) && !d" class="box">旅途中才會收到信。{{ g.days.length ? '以前的信在下面。' : '' }}</p>
    <SoloRoad v-else :g="g" :d="d" :date="soloToday(now)" :dark="!!d && soloDark(d, now)" @collect="collect" @night="allLetters(now); sub = 'night'" />

    <section v-if="g?.film && !sub && open < 0 && canFilm(g, d)" class="box !text-left grid gap-2"><p><b>他還有 {{ filmLeft(g).length }} 張照片沒拍好。</b>想拍就繼續拍，沒有星星，照片會接進底片。</p><button type="button" class="btn line" data-test="solo-more" @click="nextFilm(); sub = 'film'">再補拍一張</button></section>
    <p v-if="msg" class="note n" role="status">{{ msg }}</p>
    <div v-if="g?.film && !sub && g.days.some(x => x.done)" class="grid gap-1 pt-2 justify-items-center"><button type="button" class="min-h-11 font-bold underline underline-offset-4" data-test="solo-open-book" @click="sub = 'book'">翻以前的信和明信片</button></div>
    <button v-if="g?.film && !sub && open < 0" type="button" class="min-h-11 text-[15px] underline underline-offset-4 opacity-80" data-test="solo-quit" @click="quit">{{ sure ? `信、照片和進度都會刪掉，真的要${g.end ? '重新開始' : '不玩了'}？再按一次` : g.end ? '從頭再玩一次' : '不玩了' }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { soloPart, type SoloTaskId } from '../../../data/soloClues'
import { secret } from '../../../services/secret'
import { allLetters, finishTask, gapOf, meetSolo, moreFilm, nextLetter, openMail, putShot, quitSolo, soloDark, soloDay, soloGame, soloMeet, soloToday, stopHere, soloBox, swapTask, touchSolo } from '../../../services/solo'
import { canFilm, filmLeft, slotsFor, type SoloDone } from '../../../utils/solo'
import SoundButton from '../SoundButton.vue'
import SoloBook from './SoloBook.vue'
import SoloEnvelope from './SoloEnvelope.vue'
import SoloFilm from './SoloFilm.vue'
import SoloGifts from './SoloGifts.vue'
import SoloLetter from './SoloLetter.vue'
import SoloMeet from './SoloMeet.vue'
import SoloNight from './SoloNight.vue'
import SoloPostcard from './SoloPostcard.vue'
import SoloReveal from './SoloReveal.vue'
import SoloRoad from './SoloRoad.vue'
import SoloStart from './SoloStart.vue'
import TaskEyes from './TaskEyes.vue'
import TaskFrame from './TaskFrame.vue'
import TaskPhoto from './TaskPhoto.vue'
import TaskSense from './TaskSense.vue'
import TaskShot from './TaskShot.vue'
import TaskSketch from './TaskSketch.vue'
import TaskWord from './TaskWord.vue'
import './solo.css'

const TASK: Record<Exclude<SoloTaskId, 'tea'>, Component> = { color: TaskPhoto, flip: TaskPhoto, where: TaskPhoto, hide: TaskShot, puzzle: TaskShot, shoot: TaskFrame, sketch: TaskSketch, eyes: TaskEyes, point: TaskSense, far: TaskWord, coin: TaskWord, say: TaskWord }
const props = defineProps<{ now: Date }>()
const emit = defineEmits<{ close: []; top: [] }>()
const g = soloGame, sub = ref<'' | 'task' | 'film' | 'night' | 'reveal' | 'meet' | 'book'>(''), at = ref(0), sure = ref(false), mail = ref(false), fresh = ref(false), msg = ref('')
const d = computed(() => soloDay(props.now)), open = computed(() => d.value && !d.value.done ? d.value.l.findIndex(l => l.star === undefined) : -1)
if (soloBox.go && open.value >= 0) { at.value = open.value; sub.value = 'task' }
soloBox.go = false
/** 最近猜完的那一天 */
const last = computed(() => [...g.value?.days || []].reverse().find(x => x.done))
const DAY = 864e5, tomorrow = computed(() => new Date(Date.parse(soloToday(props.now)) + DAY).toISOString().slice(0, 10))
const ask = computed(() => { const s = g.value ? slotsFor(g.value, tomorrow.value) : []; return s.length ? `明晚猜：${s.map(x => soloPart(x).n).join('、')}。` : '' })
const dark = computed(() => sub.value === 'reveal' || sub.value === 'meet' || (!!g.value && !g.value.film) || (!sub.value && open.value >= 0))
watch(() => [sub.value, open.value, g.value?.film, g.value?.mailed, d.value?.done, secret.demoDate], () => { sure.value = false; if (sub.value) msg.value = ''; emit('top') })
function back() { if (sub.value) sub.value = ''; else emit('close') }
function collect() { msg.value = nextLetter(props.now, stopHere(props.now)) < 0 ? '現在沒有新的信。' : '' }
async function done(star: number, r: SoloDone, pic?: string) {
  if (pic) await putShot(d.value!.d, at.value, pic)
  finishTask(at.value, props.now, star, r)
  sub.value = ''
}
/** 再補拍一張：從還沒拍過的題目挑，換題目時不挑同一張 */
const pickN = ref(0)
function nextFilm() { const l = filmLeft(g.value!), o = l.filter(n => n !== pickN.value), from = o.length ? o : l; pickN.value = from[Math.floor(Math.random() * from.length)] }
async function filmed(_: number, r: SoloDone, pic: string) {
  await moreFilm(d.value!.d, pickN.value, r, pic)
  sub.value = ''
  msg.value = '收進底片了。旅程回顧裡看得到整捲。'
}
function none() {
  swapTask(at.value, props.now, true)
  sub.value = ''
  msg.value = '這支手機感應不到方向，幫你換了一個，不算次數。'
}
function quit() {
  if (!sure.value) { sure.value = true; return }
  sure.value = false
  quitSolo()
}
</script>
