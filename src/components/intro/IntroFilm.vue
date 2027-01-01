<template>
  <!-- 第一次打開：第一個畫面（三個選項、想看才看的影片）。設定和使用說明重看時，封面是登機證，按了才能出聲 -->
  <div ref="root" class="intro-film fixed inset-0" :class="{ 'if-paused': step === 'film' && !playing, 'if-still': still }" :style="{ zIndex }"
    role="dialog" aria-modal="true" aria-label="阿琵出發開場影片" tabindex="-1" data-test="intro-film" @keydown.esc="escape">
    <div class="if-stage">
      <div v-show="step === 'film'" ref="filmEl" class="absolute inset-0" @click="onFilmClick"></div>

      <FirstScreen v-if="step === 'cover' && !replay" :still="still" :busy="leaving" :watched="watched" @go="choose" @film="depart(false)" />
      <div v-else-if="step === 'cover'" class="if-scene if-cover">
        <svg class="if-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true" v-html="cover"></svg>
        <div class="if-txt">
          <div class="if-pass" :class="{ 'if-tear': tearing }">
            <div class="if-pass-main"><small>登機證</small><b>阿琵出發</b><span>揪朋友走一趟，{{ TOTAL }} 秒</span></div>
            <button type="button" class="if-stub" data-test="intro-go" @click="depart(false)">出發</button>
          </div>
          <div class="if-alt">
            <button v-if="!still" type="button" data-test="intro-quiet" @click="depart(true)"><font-awesome-icon icon="fa-solid fa-volume-xmark" />靜音看</button>
            <button type="button" data-test="intro-close" @click="finish">關閉</button>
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

    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import type { FirstChoice } from '../../services/firstRun'
import FirstScreen from './FirstScreen.vue'
import { coverArt } from './scenes'
import { SCENES, TOTAL } from './films'
import { makeFilm, type Film } from './film'
import { makeMusic, type Music } from './music'
import '@fontsource/huninn/400.css'
import '../mascot/mascot.css'
import '../today/bento.css'
import './intro.css'

/** replay：從設定或使用說明重看，播完直接關掉；第一次看完會回到第一個畫面 */
const props = defineProps<{ replay?: boolean }>()
/** go：第一個畫面選了什麼 */
const emit = defineEmits<{ close: [go?: FirstChoice] }>()

const { zIndex } = useDynamicZIndex(ref(true))

const step = ref<'cover' | 'film'>('cover')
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
let music: Music | null = null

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
  music?.sync(t)
  draw()
  raf = requestAnimationFrame(tick)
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
  if (still) return startFilm()
  music?.mute(quiet)
  music?.unlock()
  if (props.replay) timer = setTimeout(startFilm, 600)
  else startFilm()
}
function startFilm() {
  step.value = 'film'
  if (filmEl.value && !film.value) film.value = makeFilm(filmEl.value, SCENES)
  if (still) return flip(0)
  t = 0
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
  music?.mute(muted.value)
  // 被電話之類的打斷過，再按一次就能救回來
  music?.unlock()
}

function stop() {
  clearTimeout(timer)
  cancelAnimationFrame(raf)
  playing.value = false
  music?.stop()
}
function afterFilm() {
  stop()
  if (props.replay) return finish()
  watched.value = true
  // 影片下次再看就從頭來
  film.value?.destroy()
  film.value = null
  page.value = 0
  tearing.value = false
  step.value = 'cover'
  root.value?.focus({ preventScroll: true })
}
const leaving = ref(false)
/** 看過影片回來：換一句話，不會像又回到原點 */
const watched = ref(false)
function choose(go: FirstChoice) {
  leaving.value = true
  emit('close', go)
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
    music?.stop()
  } else if (resume && step.value === 'film') {
    resume = false
    run()
    music?.unlock()
  }
}

onMounted(() => {
  root.value?.focus({ preventScroll: true })
  if (!still) {
    music = makeMusic('/intro/bgm.mp3')
  }
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stop()
  document.removeEventListener('visibilitychange', onVisibility)
  film.value?.destroy()
  music?.destroy()
})
</script>
