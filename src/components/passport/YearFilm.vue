<template>
  <!-- 年度回顧的動畫：打開就播，可以做成影片分享 -->
  <Teleport to="body">
    <div ref="panel" role="dialog" aria-modal="true" :aria-label="`${yearTitle(art.r)}，動畫`" tabindex="-1" class="fixed inset-0 bg-[#122C28] text-white flex flex-col items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-[max(14px,env(safe-area-inset-bottom))] outline-none" :style="{ zIndex }" data-test="year-film-player" @keydown="onKey">
      <div class="w-full max-w-[560px] flex items-center gap-1">
        <button type="button" class="tool" aria-label="關掉動畫" data-test="film-close" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
        <div class="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden" aria-hidden="true"><div ref="bar" class="h-full w-full origin-left bg-[#E6B422]" style="transform: scaleX(0)"></div></div>
        <button type="button" class="tool" :aria-label="muted ? '打開聲音' : '靜音'" data-test="film-mute" @click="toggleMute"><font-awesome-icon :icon="muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high'" /></button>
      </div>

      <div class="relative flex-1 min-h-0 w-full flex items-center justify-center">
        <canvas ref="screen" :width="720" :height="1280" class="block max-w-full max-h-full rounded-2xl shadow-2xl" role="img" :aria-label="label" data-test="film-screen" @click="toggle"></canvas>
        <p v-if="state === 'loading'" class="absolute inset-0 grid place-items-center text-sm" role="status"><span><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-2" />正在準備動畫…</span></p>
        <p v-else-if="state === 'failed'" class="absolute inset-0 grid place-items-center text-sm" role="alert"><span>動畫沒做出來。<button type="button" class="h-11 px-2 font-bold underline" @click="build(true)">再試一次</button></span></p>
        <button v-else-if="state !== 'playing' && !making" type="button" class="absolute w-20 h-20 rounded-full bg-black/55 text-3xl" :aria-label="state === 'done' ? '重播' : '繼續播'" data-test="film-play" @click="toggle"><font-awesome-icon :icon="state === 'done' ? 'fa-solid fa-rotate-left' : 'fa-solid fa-play'" /></button>
      </div>

      <div class="w-full max-w-[400px]">
        <p v-if="error" class="mb-2 text-sm text-center text-[#FFC9BF]" role="alert">{{ error }}</p>
        <label v-if="art.r.spendTwd && !making" class="flex items-center gap-2.5 h-11 text-sm"><input v-model="money" type="checkbox" class="w-5 h-5 accent-[#E6B422]" data-test="film-money" />最後一幕放旅費（每人 NT${{ art.r.spendTwd.toLocaleString() }}）</label>
        <div v-if="making" class="flex gap-2">
          <div class="flex-1 h-13 rounded-2xl bg-white/15 relative overflow-hidden" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100" aria-label="影片製作進度">
            <div class="absolute inset-y-0 left-0 bg-[#E6B422]/60" :style="{ width: `${progress}%` }"></div>
            <span class="absolute inset-0 grid place-items-center text-sm font-bold">製作中 {{ progress }}%，請留在這一頁</span>
          </div>
          <button type="button" class="h-13 px-4 rounded-2xl bg-white/15 font-bold" data-test="film-cancel" @click="cancel">取消</button>
        </div>
        <template v-else-if="file">
          <button type="button" class="w-full h-13 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="film-share" @click="send"><font-awesome-icon :icon="native ? 'fa-solid fa-share-nodes' : 'fa-solid fa-download'" class="mr-2" />{{ native ? '分享' : '下載' }}影片（{{ (file.size / 1048576).toFixed(1) }} MB）</button>
          <p v-if="!sound" class="mt-1.5 text-xs text-center text-white/75">這個瀏覽器做的影片沒有聲音，音樂可以在 IG 或剪映加。</p>
        </template>
        <button v-else type="button" class="w-full h-13 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-50" :disabled="!seconds || state === 'loading'" data-test="film-make" @click="make"><font-awesome-icon icon="fa-solid fa-film" class="mr-2" />做成 {{ seconds || '' }} 秒影片</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useStayAwake } from '../../composables/useStayAwake'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { canShareType, shareFiles } from '../../utils/shareFiles'
import type { Music } from '../intro/music'
import { yearTitle, type YearArt } from './yearDraw'
import { makeYearFilm, type YearFilm } from './yearFilm'

const props = defineProps<{ art: YearArt; music: Music }>()
const emit = defineEmits<{ close: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))

/** 播放用 720 寬，手機夠清楚也跑得動；做成影片另外用原尺寸 */
const PLAY = 720 / 1080
const panel = ref<HTMLElement>(), screen = ref<HTMLCanvasElement>(), bar = ref<HTMLElement>()
const state = ref<'loading' | 'playing' | 'paused' | 'done' | 'failed'>('loading'), money = ref(false), seconds = ref(0), muted = ref(false), error = ref('')
const label = computed(() => { const { totals: t } = props.art.r; return `${yearTitle(props.art.r)}：出門 ${t.trips} 趟，一共 ${t.days} 天，去了 ${t.spots} 個地方。每一幕的內容和圖卡一樣` })

let film: YearFilm | null = null, now = 0, last = 0, raf = 0, turn = 0
function paint() {
  const c = screen.value?.getContext('2d', { alpha: false })
  if (!c || !film) return
  c.setTransform(PLAY, 0, 0, PLAY, 0, 0)
  film.draw(c, now)
  if (bar.value) bar.value.style.transform = `scaleX(${now / film.seconds})`
}
function tick(ms: number) {
  if (state.value !== 'playing' || !film) return
  // 手機卡了一下就從停住的地方接著播，不要一次跳很多
  now = Math.min(film.seconds, now + Math.min(0.1, (ms - (last || ms)) / 1000))
  last = ms
  paint()
  props.music.sync(now)
  if (now >= film.seconds) { state.value = 'done'; props.music.stop(); return }
  raf = requestAnimationFrame(tick)
}
function play() { props.music.unlock(); state.value = 'playing'; last = 0; raf = requestAnimationFrame(tick) }
function pause() { if (state.value !== 'playing') return; state.value = 'paused'; cancelAnimationFrame(raf); props.music.stop() }
function toggle() {
  if (making.value || !film) return
  if (state.value === 'playing') return pause()
  if (state.value === 'done') now = 0
  play()
}
function toggleMute() { muted.value = !muted.value; props.music.mute(muted.value) }

async function build(go: boolean) {
  const mine = ++turn
  pause()
  if (go) state.value = 'loading'
  try {
    const f = await makeYearFilm(props.art, { scale: PLAY, money: money.value })
    await f.prepare()
    if (mine !== turn) return f.destroy()
    film?.destroy()
    film = f
    seconds.value = f.seconds
    if (go) play()
    else paint()
  } catch (e) { console.warn('[year] 動畫', e); if (mine === turn) state.value = 'failed' }
}
watch(money, () => { file.value = null; void build(false) })

// ---- 做成影片：先做好，再按一次才叫得出手機的分享選單 ----
const making = ref(false), progress = ref(0), file = shallowRef<File | null>(null), sound = ref(false)
const native = computed(() => canShareType('a.mp4', 'video/mp4'))
let job: AbortController | null = null
useStayAwake(making)
async function make() {
  pause()
  const mine = job = new AbortController()
  let full: YearFilm | null = null
  making.value = true
  progress.value = 0
  error.value = ''
  try {
    const [{ renderRecapVideo }, { filmMusic }, made] = await Promise.all([import('../recap/recapVideo'), import('./filmMusic'), makeYearFilm(props.art, { scale: 1, money: money.value })])
    full = made
    const audio = await filmMusic('/intro/bgm.mp3', made.seconds)
    mine.signal.throwIfAborted()
    const blob = await renderRecapVideo({
      cards: 0, sec: 0, draw: () => document.createElement('canvas'), seconds: made.seconds, audio, frame: (c, t) => made.draw(c, t), signal: mine.signal,
      onSound: on => { sound.value = on }, onProgress: r => { if (job === mine) progress.value = Math.round(r * 100) },
    })
    if (job === mine) file.value = new File([blob], `easytrip-${props.art.r.year}.mp4`, { type: 'video/mp4' })
  } catch (e) {
    if (job !== mine) return
    console.warn('[year] 影片', e)
    error.value = (e as Error)?.name === 'VideoUnsupportedError' ? '這個瀏覽器做不了影片，請更新瀏覽器，或改用圖卡分享。' : '影片沒做完，可能是中途切走了。請留在這一頁再按一次。'
  } finally {
    full?.destroy()
    if (job === mine) { job = null; making.value = false }
  }
}
function cancel() { job?.abort(); job = null; making.value = false }
async function send() { if (file.value) error.value = await shareFiles([file.value], yearTitle(props.art.r)) }

// ---- 鍵盤、切到別的 App ----
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.stopPropagation(); emit('close') }
  if (e.key === 'Tab') {
    // 焦點留在視窗裡
    const all = [...panel.value!.querySelectorAll<HTMLElement>('button:not(:disabled), input')], first = all[0], end = all[all.length - 1], on = document.activeElement
    if (e.shiftKey && (on === first || on === panel.value)) { e.preventDefault(); end.focus() } else if (!e.shiftKey && on === end) { e.preventDefault(); first.focus() }
  }
}
const onHide = () => { if (document.hidden) pause() }
let from: HTMLElement | null = null
onMounted(async () => {
  from = document.activeElement as HTMLElement
  document.addEventListener('visibilitychange', onHide)
  await nextTick()
  panel.value?.focus()
  void build(true)
})
onBeforeUnmount(() => {
  turn++
  cancelAnimationFrame(raf)
  cancel()
  film?.destroy()
  document.removeEventListener('visibilitychange', onHide)
  from?.focus()
})
</script>

<style scoped>
.tool { width: 44px; height: 44px; flex: none; border-radius: 999px; font-size: 18px; }
.h-13 { height: 52px; }
</style>
