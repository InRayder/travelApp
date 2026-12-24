<template>
  <!-- 開場影片：封面（按了才能出聲）→ 影片 → 出發前三件事 → 進 App。第一次打開自動出現，設定和使用說明可以重看 -->
  <div ref="root" class="intro-film fixed inset-0" :class="{ 'if-paused': step === 'film' && !playing, 'if-still': still }" :style="{ zIndex }"
    role="dialog" aria-modal="true" aria-label="Easy Trip 開場影片" tabindex="-1" data-test="intro-film" @keydown.esc="escape">
    <div class="if-stage">
      <div v-show="step === 'film'" ref="filmEl" class="absolute inset-0" @click="onFilmClick"></div>

      <div v-if="step === 'cover'" class="if-scene if-cover">
        <svg class="if-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true" v-html="cover"></svg>
        <div class="if-txt">
          <div class="if-pass" :class="{ 'if-tear': tearing }">
            <div class="if-pass-main"><small>登機證</small><b>Easy Trip</b><span>跟阿琵走一趟，{{ TOTAL }} 秒</span></div>
            <button type="button" class="if-stub" data-test="intro-go" @click="depart(false)">出發</button>
          </div>
          <div class="if-alt">
            <button v-if="!still" type="button" data-test="intro-quiet" @click="depart(true)"><font-awesome-icon icon="fa-solid fa-volume-xmark" />靜音看</button>
            <button type="button" data-test="intro-close" @click="finish">{{ replay ? '關閉' : '直接進 App' }}</button>
          </div>
        </div>
      </div>

      <div v-if="step === 'film'" class="if-bar" :class="{ 'if-light': light }">
        <div class="if-seg" aria-hidden="true"><i v-for="(s, i) in SCENES" :key="s.id"><u :ref="el => { segs[i] = el as HTMLElement }"></u></i></div>
        <div class="if-tools">
          <button v-if="!still" type="button" :aria-label="muted ? '打開聲音' : '靜音'" data-test="intro-mute" @click="toggleMute"><font-awesome-icon :icon="muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high'" /></button>
          <button type="button" data-test="intro-skip" @click="afterFilm">略過</button>
        </div>
      </div>
      <!-- 開了「減少動態效果」：一張一張自己翻 -->
      <div v-if="step === 'film' && still" class="if-flip">
        <button type="button" :disabled="page === 0" @click="flip(-1)">上一張</button>
        <button v-if="page < SCENES.length - 1" type="button" data-test="intro-next" @click="flip(1)">下一張</button>
      </div>

      <div v-if="step === 'sheet'" class="if-scene if-sheet">
        <div class="if-card">
          <svg class="if-peek" viewBox="0 0 220 120" aria-hidden="true" v-html="AP_FOUND"></svg>
          <h2>出發前，{{ '零一兩三'[rows.length] }}件事</h2>
          <p class="if-card-sub">現在不做也沒關係</p>
          <div v-for="r in rows" :key="r.id" class="if-row">
            <span class="if-ico" :style="{ background: r.bg }"><font-awesome-icon :icon="r.icon" /></span>
            <p><b>{{ r.name }}</b><span>{{ r.note }}</span></p>
            <button type="button" :disabled="r.done" :data-test="`intro-${r.id}`" @click="r.run">{{ r.done ? r.doneText : r.action }}</button>
          </div>
          <button type="button" class="if-enter" data-test="intro-enter" @click="finish">{{ onExample ? '進 App，先看範例行程' : '進 App' }}</button>
          <p v-if="onExample" class="if-foot">範例可以隨便點，之後排好自己的行程就能刪掉</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { AP_FOUND } from '../mascot/apei'
import { SCENES, TOTAL, coverArt } from './scenes'
import { makeFilm, type Film } from './film'
import '@fontsource/huninn/400.css'
import '../mascot/mascot.css'
import '../today/bento.css'
import './intro.css'

/** replay：從設定或使用說明重看，播完直接關掉，不再問三件事 */
const props = defineProps<{ replay?: boolean }>()
/** settings：關掉後打開設定的哪一項 */
const emit = defineEmits<{ close: [settings?: string]; started: [] }>()

const store = useTripStore()
const tripList = useTripListStore()
const auth = useAuthStore()
const aiAvailable = useAiAvailable()
const { zIndex } = useDynamicZIndex(ref(true))

const step = ref<'cover' | 'film' | 'sheet'>('cover')
const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const root = ref<HTMLElement | null>(null)
const filmEl = ref<HTMLElement | null>(null)
const film = shallowRef<Film | null>(null)
const segs: (HTMLElement | null)[] = []
const cover = coverArt()
const tearing = ref(false)
const playing = ref(false)
const muted = ref(false)
const light = ref(false)
const page = ref(0)

let t = 0
let last = 0
let raf = 0
let timer: ReturnType<typeof setTimeout> | undefined
let music: HTMLAudioElement | null = null
let starved = false

function draw() {
  film.value?.at(t, playing.value)
  const now = SCENES.findIndex(s => t >= s.t && t < s.t + s.d)
  const i = now < 0 ? SCENES.length - 1 : now
  segs.forEach((u, n) => { if (u) u.style.transform = `scaleX(${still ? Number(n <= i) : Math.max(0, Math.min(1, (t - SCENES[n].t) / SCENES[n].d))})` })
  // 深色底的那幾幕，進度和按鈕改成白的（等換幕的圈擴開再換）
  if (still || t - SCENES[i].t > .3) light.value = SCENES[i].ink !== '#2E2C29'
}

function tick(now: number) {
  if (!playing.value) return
  t += Math.min(.25, (now - last) / 1000)
  last = now
  if (t >= TOTAL) {
    // 停在最後一幕等人按；插圖自己繼續動，音樂讓尾音自己收完
    t = TOTAL
    draw()
    return
  }
  syncMusic()
  draw()
  raf = requestAnimationFrame(tick)
}

/** 從現在的畫面往後，音樂已經下載好幾秒；整首都好了就是 Infinity */
function musicAhead(m: HTMLAudioElement) {
  for (let i = 0; i < m.buffered.length; i++) {
    if (m.buffered.start(i) <= t + .1 && m.buffered.end(i) > t) return m.buffered.end(i) >= m.duration - .5 ? Infinity : m.buffered.end(i) - t
  }
  return 0
}
/** 畫面的時間為準，音樂跑掉就跳過去。網路慢到斷掉時先安靜，存夠 4 秒再接回來，不要一直斷斷續續 */
function syncMusic() {
  if (!music || music.paused || music.seeking) return
  if (music.readyState < 3) starved = true
  if (starved) {
    if (musicAhead(music) < 4) {
      music.muted = true
      return
    }
    starved = false
    music.muted = muted.value
  }
  if (Math.abs(music.currentTime - t) > .2) music.currentTime = t
}
function playMusic() {
  // 沒網路或瀏覽器不給播，就安靜地播完
  music?.play().catch(() => {})
}

function run() {
  playing.value = true
  last = performance.now()
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(tick)
}

/** 撕票根。音樂要在按下去的當下就啟動，瀏覽器才准出聲，所以先播再等動畫 */
function depart(quiet: boolean) {
  if (tearing.value) return
  tearing.value = true
  muted.value = quiet
  emit('started')
  if (still) return startFilm()
  if (music) music.muted = true
  playMusic()
  timer = setTimeout(startFilm, 600)
}
function startFilm() {
  step.value = 'film'
  if (filmEl.value && !film.value) film.value = makeFilm(filmEl.value)
  if (still) return flip(0)
  t = 0
  if (music) {
    music.currentTime = 0
    music.muted = muted.value
  }
  draw()
  run()
}
function flip(by: number) {
  page.value += by
  t = SCENES[page.value].t + SCENES[page.value].key
  draw()
}

function toggleMute() {
  muted.value = !muted.value
  if (!music) return
  music.muted = muted.value || starved
  if (music.paused && playing.value && t < TOTAL) playMusic()
}

function stop() {
  clearTimeout(timer)
  cancelAnimationFrame(raf)
  playing.value = false
  music?.pause()
}
function afterFilm() {
  stop()
  if (props.replay) return finish()
  step.value = 'sheet'
}
function finish() {
  stop()
  emit('close')
}
function escape() {
  if (step.value === 'film') afterFilm()
  else finish()
}
const onFilmClick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('.if-btn')) afterFilm() }

/** 切到別的 App 或鎖螢幕就停，回來接著播 */
let resume = false
function onVisibility() {
  if (document.hidden) {
    resume = playing.value
    if (!resume) return
    playing.value = false
    cancelAnimationFrame(raf)
    draw()
    music?.pause()
  } else if (resume && step.value === 'film') {
    resume = false
    run()
    if (t < TOTAL) playMusic()
  }
}

// ---- 出發前三件事 ----
const onExample = tripList.isPristineExample(tripList.activeTripId)
const ua = navigator.userAgent.toLowerCase()
const isIOS = /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1)
const installed = ref(!!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)
const installHelp = ref('')

async function install() {
  const e = store.installPromptEvent
  if (!e) {
    installHelp.value = isIOS ? '按瀏覽器的「分享」，再選「加入主畫面」' : '打開瀏覽器選單，選「安裝」或「加入主畫面」'
    return
  }
  e.prompt()
  const { outcome } = await e.userChoice
  store.clearInstallPrompt()
  if (outcome === 'accepted') installed.value = true
}

const rows = computed(() => [
  ...(auth.configured ? [{
    id: 'login', name: '用 Google 登入', note: auth.error || '換手機也在，還能跟旅伴一起改', icon: 'fa-solid fa-cloud', bg: '#5B84B1',
    action: auth.busy ? '登入中' : '登入', done: auth.isSignedIn, doneText: '已登入', run: () => { void auth.signInWithGoogle() }
  }] : []),
  {
    id: 'install', name: '加到主畫面', note: installHelp.value || '像 App 一樣打開，沒網路也能看', icon: 'fa-solid fa-download', bg: '#5E7A3E',
    action: '加入', done: installed.value, doneText: '已加入', run: () => { void install() }
  },
  {
    id: 'ai', name: '開通 AI', note: '輸入邀請碼，或用自己的金鑰', icon: 'fa-solid fa-ticket', bg: '#B8860B',
    action: '開通', done: aiAvailable.value, doneText: '已開通', run: () => { stop(); emit('close', 'ai') }
  }
])

onMounted(() => {
  root.value?.focus({ preventScroll: true })
  if (!still) {
    music = new Audio('/intro/bgm.mp3')
    music.preload = 'auto'
  }
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  document.removeEventListener('visibilitychange', onVisibility)
  film.value?.destroy()
  if (music) music.src = ''
})
</script>
