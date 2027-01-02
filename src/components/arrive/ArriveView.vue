<template>
  <!-- 抵達動畫：照片（或鏡頭）上升起那座城市的模型，浮出地名 -->
  <div ref="root" class="arrive" :class="{ ar: show.ar, full: show.full, spot: !show.full }" :data-step="step" role="dialog" aria-modal="true" :aria-label="`抵達${show.title}`" tabindex="-1" data-test="arrive-view"
    @keydown.esc="close" @keydown="key" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <div class="bg" :style="{ background: `linear-gradient(${sky},#d9d2bd)` }">
      <img v-if="show.photo && !show.ar" :src="show.photo" alt="" />
      <video v-if="show.ar" ref="video" playsinline muted></video>
    </div>
    <div class="grade"></div>
    <canvas v-if="show.full" ref="canvas" aria-hidden="true"></canvas>

    <div v-if="step === 'play' || step === 'end'" :key="run" class="ttl" aria-live="polite">
      <div class="rg">{{ show.region }}</div>
      <h2 class="nm" :class="{ long: name.length > 8 }" :style="{ fontSize: `${fontSize}px` }" :aria-label="show.title"><span v-for="(c, i) in name" :key="i" aria-hidden="true" :style="{ '--i': i }">{{ c === ' ' ? '\u00a0' : c }}</span></h2>
      <div class="ln" aria-hidden="true"><i></i><svg viewBox="0 0 38 22"><path d="M0 6c5-1 10 0 14 4 1-5 5-9 12-10-3 3-4 6-4 9l8 1c2-1 5-1 8 0-2 2-5 2-8 2l-8 2c-2 4-6 6-11 7 2-2 3-4 3-6C9 15 4 12 0 6z" /></svg><i></i></div>
      <div v-if="show.note" class="nt">{{ show.note }}</div>
    </div>

    <!-- 鏡頭 AR：先對準再按 -->
    <template v-if="step === 'aim'">
      <div class="cor" aria-hidden="true"></div>
      <div class="aim">
        <p class="tip" role="status" data-test="arrive-tip">{{ tip }}</p>
        <div class="bar">
          <button type="button" class="dark" data-test="arrive-back" @click="close">{{ show.ask ? '改用拍照' : '關掉' }}</button>
          <button type="button" class="shut" aria-label="拍一下" :disabled="!live" data-test="arrive-shutter" @click="shoot"></button>
          <button type="button" class="dark" @click="toggleMute">聲音：{{ mute ? '關' : '開' }}</button>
        </div>
      </div>
    </template>

    <template v-if="step === 'play'">
      <button type="button" class="dark mute" @click="toggleMute">聲音：{{ mute ? '關' : '開' }}</button>
      <button type="button" class="dark skip" data-test="arrive-skip" @click="skip">跳過</button>
    </template>

    <div v-if="step === 'end'" class="end" data-test="arrive-end">
      <div class="r">
        <StickerArt v-if="show.full" :info="{ id: townId(show.town), name: show.town.label, date: show.date }" class="stk" />
        <div><b>{{ headline }}</b><span>{{ detail }}</span></div>
      </div>
      <div class="b">
        <button type="button" data-test="arrive-again" @click="again">再看一次</button>
        <button v-if="toBook" type="button" class="go" data-test="arrive-book" @click="book">看圖鑑</button>
        <button v-else type="button" class="go" data-test="arrive-done" @click="close">好</button>
      </div>
    </div>
    <div v-if="step === 'play'" :key="`f${run}`" class="fl" aria-hidden="true"></div>
  </div>
</template>

<script setup lang="ts">
import '@fontsource/noto-serif-tc/700.css'
import '@fontsource/noto-serif-tc/900.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import type { Arrive } from '../../city3d/arrive'
import { arrive, saveShot, type Show } from '../../services/arrive'
import { brightness, hourOf, townId } from '../../utils/arrive'
import { cityModel } from '../../data/cityModels'
import StickerArt from '../collect/StickerArt.vue'
import { motion } from './motion'
import { hush, mute, play, thump, toggleMute, unlock } from './sound'

const show = computed(() => arrive.show as Show)
const router = useRouter()
const root = ref<HTMLElement | null>(null), canvas = ref<HTMLCanvasElement | null>(null), video = ref<HTMLVideoElement | null>(null)
/** wait 模型載入中 → (aim 鏡頭對準) → play → end */
const step = ref<'wait' | 'aim' | 'play' | 'end'>('wait'), run = ref(0), sky = ref('#BFE0EC'), width = ref(390)
const live = ref(false), tip = ref('正在開鏡頭…')
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const name = computed(() => [...show.value.title])
const fontSize = computed(() => {
  const n = name.value.length
  return n > 8 ? 34 : Math.min(show.value.full ? 76 : 54, (Math.min(width.value, 900) - 44) / n / 1.15)
})
const hasModel = computed(() => !!cityModel(show.value.town.name))
const when = computed(() => { const [, m, d] = show.value.date.split('-').map(Number), s = show.value; return s.date ? `${s.replay ? `${s.date.slice(0, 4)}/` : ''}${m}/${d}${s.time ? ` ${s.time}` : ''}` : '' })
const headline = computed(() => { const s = show.value; return s.replay ? s.town.label : s.full && s.ask?.visit === 'back' ? `又來到${s.town.label}了` : s.full ? `拿到${s.town.label}的貼紙${hasModel.value ? '和模型' : ''}` : `${when.value} 到${s.title}` })
const detail = computed(() => {
  const s = show.value
  if (s.demo) return '現在是範例，不會存起來'
  if (s.replay) return when.value ? `${when.value} 抵達` : '左右滑可以轉'
  return s.full ? `${when.value} 抵達。寫今天的日記時，照片會自動帶進去` : '寫今天的日記時，照片會自動帶進去'
})
const toBook = computed(() => show.value.full && !show.value.replay && !show.value.demo)

// ---- 模型 ----
const stage = shallowRef<Arrive | null>(null)
let gone = false, frame = 0, last = 0, speed = 0, spinning = false, slow = 0, lite = false
let timer: ReturnType<typeof setTimeout> | undefined, size: ResizeObserver | undefined
function fit() {
  const b = root.value
  if (!b) return
  width.value = b.clientWidth
  stage.value?.resize(b.clientWidth, b.clientHeight)
}
function light() { const s = show.value; if (stage.value) sky.value = stage.value.set({ hour: s.hour, wx: s.wx }).sky }
async function loadStage() {
  if (!show.value.full || !('WebGL2RenderingContext' in window)) return
  try {
    const m = await import('../../city3d/arrive')
    if (gone || !canvas.value) return
    const s = new m.Arrive(canvas.value, { dpr: Math.min(2, devicePixelRatio || 1) }), t = show.value.town
    s.calm = calm
    s.ar = show.value.ar
    s.setCity(t.name, t.base, t.country, t.label)
    stage.value = s
    light()
    fit()
  } catch (e) { console.warn('[arrive] 模型畫不出來，只放照片和地名', e) }
}
function loop(ms: number) {
  frame = requestAnimationFrame(loop)
  const s = stage.value
  if (!s || s.t === null || document.hidden || ms - last < (drag || show.value.ar ? 15 : 30)) return
  const gap = ms - last, n = Math.min(4, gap / 33)
  last = ms
  if (spinning) spinning = s.spin(ms / 1000 - s.t)
  else if (!drag && speed) { s.rot += speed * n; speed *= .92 ** n; if (Math.abs(speed) < .0005) speed = 0 }
  s.frame(ms / 1000)
  // 連續跑不動就把畫質降一級，只降一次
  slow = gap > 60 && gap < 500 ? slow + 1 : Math.max(0, slow - 1)
  if (!lite && slow > 12) { lite = true; s.lite() }
}

// ---- 播放 ----
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
let loading: Promise<unknown> = Promise.resolve()
async function start() {
  // 網路慢就不等模型，先把照片和地名放出來
  const s = show.value, fonts = document.fonts?.load ? Promise.all([document.fonts.load('900 76px "Noto Serif TC"', s.title), document.fonts.load('700 17px "Noto Serif TC"', s.region + s.note)]).catch(() => {}) : null
  await Promise.all([Promise.race([loading, wait(6000)]), Promise.race([fonts, wait(900)])])
  if (gone) return
  clearTimeout(timer)
  const g = stage.value
  if (g) {
    light()
    speed = 0
    spinning = !calm
    g.rot = calm ? 0 : -5.2
    g.start(performance.now() / 1000)
  }
  run.value++
  step.value = 'play'
  play(s.full)
  timer = setTimeout(finish, calm ? 300 : s.full ? 6600 : 3200)
}
function finish() {
  clearTimeout(timer)
  if (step.value !== 'play') return
  step.value = 'end'
  // 「跳過」不見了，焦點留在這裡，按 Esc 才關得掉
  root.value?.focus({ preventScroll: true })
  if (spinning && stage.value) { spinning = false; stage.value.rot = 0 }
  if (show.value.full) timer = setTimeout(thump, 280)
}
const skip = () => { hush(); finish() }
const again = () => { unlock(); void start() }
/** 還沒按快門就關：回到選怎麼拍的視窗 */
const close = () => { arrive.show = null }
function book() {
  const id = townId(show.value.town)
  close()
  void router.push({ path: '/passport', query: { tab: 'collect', card: id } })
}

// ---- 鏡頭 AR ----
let stream: MediaStream | null = null, turned = false
function camOff() { stream?.getTracks().forEach(t => t.stop()); stream = null; live.value = false }
function onTurn(e: DeviceOrientationEvent) {
  if (e.alpha == null && e.beta == null) return
  turned = true
  stage.value?.turn(e.alpha || 0, e.beta || 0, e.gamma || 0, screen.orientation?.angle ?? 0)
}
async function camOn() {
  step.value = 'aim'
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
    if (gone) return s.getTracks().forEach(t => t.stop())
    stream = s
    await nextTick()
    if (video.value) { video.value.srcObject = s; await video.value.play().catch(() => {}) }
  } catch (e) {
    tip.value = (e as Error)?.name === 'NotFoundError' ? '找不到鏡頭，改用拍照' : '鏡頭打不開。到瀏覽器設定允許相機，或改用拍照'
    return
  }
  await motion
  if (gone) return
  addEventListener('deviceorientation', onTurn)
  live.value = true
  tip.value = '手機拿直，鏡頭稍微朝下，按一下快門'
  setTimeout(() => { if (!turned && step.value === 'aim' && live.value) tip.value = '抓不到手機的轉動，模型會停在畫面中間，可以用手指轉' }, 1500)
}
/** 鏡頭現在的畫面存成照片，背景繼續是活的 */
function shoot() {
  const v = video.value, s = show.value
  if (!v?.videoWidth || step.value !== 'aim') return
  unlock()
  const c = document.createElement('canvas'), k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight))
  c.width = v.videoWidth * k; c.height = v.videoHeight * k
  c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height)
  s.photo = c.toDataURL('image/jpeg', .82)
  s.hour = hourOf(brightness(c), s.hour)
  arrive.ask = null
  void saveShot(s)
  void start()
}
// 切到別的 App 就關鏡頭，回來看到的是剛拍的那張
function hidden() {
  if (!document.hidden || !show.value.ar) return
  if (step.value === 'aim') return close()
  camOff()
  removeEventListener('deviceorientation', onTurn)
  show.value.ar = false
  if (stage.value) { stage.value.ar = false; fit() }
}

// ---- 用手指轉；AR 兩指放大縮小 ----
let drag: { x: number; rot: number; at: number } | null = null, pinch = 0
const fingers = new Map<number, PointerEvent>()
const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
function down(e: PointerEvent) {
  const s = stage.value
  if (step.value !== 'end' || !s || (e.target as HTMLElement).closest('.end')) return
  fingers.set(e.pointerId, e)
  root.value?.setPointerCapture?.(e.pointerId)
  speed = 0
  if (fingers.size === 2) { pinch = gap() / s.zoom; drag = null } else drag = { x: e.clientX, rot: s.rot, at: 0 }
}
function move(e: PointerEvent) {
  const s = stage.value
  if (!s || !fingers.has(e.pointerId)) return
  fingers.set(e.pointerId, e)
  if (fingers.size === 2 && s.ar) { s.zoom = Math.min(2.2, Math.max(.45, gap() / pinch)); return }
  if (!drag) return
  const rot = drag.rot + (e.clientX - drag.x) * .009
  speed = (rot - s.rot) * .6
  s.rot = rot
  drag.at = e.timeStamp
}
function up(e: PointerEvent) {
  fingers.delete(e.pointerId)
  if (calm || (drag && e.timeStamp - drag.at > 90)) speed = 0
  drag = null
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
  if (!d || step.value !== 'end' || !stage.value) return
  if (calm) stage.value.rot += d * .25
  else speed = d * .022
}

onMounted(() => {
  root.value?.focus({ preventScroll: true })
  fit()
  size = new ResizeObserver(fit)
  if (root.value) size.observe(root.value)
  document.addEventListener('visibilitychange', hidden)
  frame = requestAnimationFrame(loop)
  loading = loadStage()
  if (show.value.ar) void camOn()
  else void start()
})
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
  cancelAnimationFrame(frame)
  size?.disconnect()
  document.removeEventListener('visibilitychange', hidden)
  removeEventListener('deviceorientation', onTurn)
  camOff()
  hush()
  stage.value?.dispose()
})
</script>

<style scoped>
.arrive { --lit: #FFFBEF; --ease: cubic-bezier(.2, .7, .2, 1); position: fixed; inset: 0; z-index: 30000; overflow: hidden; background: #1d2633; color: var(--lit); touch-action: none; user-select: none; -webkit-user-select: none; outline: none; }
.bg, .bg > *, canvas, .grade, .fl { position: absolute; inset: 0; width: 100%; height: 100%; }
.bg > * { object-fit: cover; }
.grade { opacity: 0; background: linear-gradient(#0b1220a6 0, #0b122080 28%, #0b12201a 46%, #0b122000 64%, #0b122099 100%); }
canvas { pointer-events: none; transition: transform .6s cubic-bezier(.3, .8, .3, 1); }
.fl { background: #fff; pointer-events: none; animation: fl .5s ease-out both; }
button { font-weight: 700; }
button:focus-visible { outline: 3px solid #E6B422; outline-offset: 2px; }
.dark { min-height: 48px; padding: 0 16px; border-radius: 16px; background: #15130fcc; font-size: 14px; }

.ttl { position: absolute; inset: calc(7.5% + env(safe-area-inset-top)) 0 auto; text-align: center; font-family: "Noto Serif TC", "Songti TC", serif; text-shadow: 0 2px 18px #000a, 0 0 2px #0006; pointer-events: none; }
.rg { min-height: 1.5em; font-size: 17px; font-weight: 700; letter-spacing: .3em; padding-left: .3em; }
.nm { padding: 0 22px; line-height: 1.25; font-weight: 900; white-space: nowrap; }
.nm.long { white-space: normal; text-wrap: balance; }
.nm span { display: inline-block; margin: 0 .07em; }
.nm.long span { margin: 0 .03em; }
.ln { display: flex; align-items: center; justify-content: center; gap: 12px; height: 26px; margin: 4px 0 6px; }
.ln i { height: 2px; width: 104px; background: linear-gradient(90deg, #FFFBEF00, var(--lit)); transform-origin: 100% 50%; }
.ln i:last-child { background: linear-gradient(90deg, var(--lit), #FFFBEF00); transform-origin: 0 50%; }
.ln svg { width: 38px; height: 22px; fill: #E6B422; }
.nt { padding: 0 24px; font-size: 16px; line-height: 1.5; font-weight: 700; letter-spacing: .06em; text-wrap: balance; }

.cor { position: absolute; inset: 96px 26px 216px; opacity: .85; pointer-events: none; background: linear-gradient(var(--lit) 0 0) 0 0/28px 3px, linear-gradient(var(--lit) 0 0) 0 0/3px 28px, linear-gradient(var(--lit) 0 0) 100% 0/28px 3px, linear-gradient(var(--lit) 0 0) 100% 0/3px 28px, linear-gradient(var(--lit) 0 0) 0 100%/28px 3px, linear-gradient(var(--lit) 0 0) 0 100%/3px 28px, linear-gradient(var(--lit) 0 0) 100% 100%/28px 3px, linear-gradient(var(--lit) 0 0) 100% 100%/3px 28px; background-repeat: no-repeat; }
.aim { position: absolute; inset: auto 0 0; padding: 48px 16px calc(22px + env(safe-area-inset-bottom)); background: linear-gradient(#0000, #000a 60%); }
.tip { max-width: 20em; margin: 0 auto 14px; text-align: center; font-size: 15px; text-shadow: 0 1px 6px #000; text-wrap: balance; }
.bar { display: grid; grid-template-columns: 1fr 84px 1fr; gap: 12px; align-items: center; max-width: 420px; margin: auto; }
.shut { width: 84px; height: 84px; display: grid; place-items: center; border-radius: 50%; border: 5px solid var(--lit); }
.shut::before { content: ""; width: 62px; height: 62px; border-radius: 50%; background: #E6B422; transition: transform .15s; }
.shut:active::before { transform: scale(.88); }
.shut:disabled { opacity: .4; }
.skip { position: absolute; right: 14px; bottom: calc(18px + env(safe-area-inset-bottom)); }
.mute { position: absolute; left: 14px; bottom: calc(18px + env(safe-area-inset-bottom)); }

.end { position: absolute; inset: auto 14px calc(16px + env(safe-area-inset-bottom)); max-width: 440px; margin: auto; padding: 12px; border-radius: 24px; background: var(--lit); color: #2E2C29; animation: sh .5s cubic-bezier(.2, .9, .3, 1); }
.r { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 4px; }
.stk { flex: none; width: 66px; animation: st .5s .25s cubic-bezier(.3, 1.4, .5, 1) both; }
.end b { display: block; font-size: 17px; line-height: 1.3; font-weight: 900; }
.end .r span:not(.stk) { display: block; font-size: 14px; line-height: 1.45; color: #55504A; }
.b { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.b button { min-height: 48px; border-radius: 15px; background: #F3ECDA; }
.b .go { background: #E6B422; font-weight: 900; }

[data-step=end]:not(.ar) canvas { transform: translateY(-52px); }
[data-step=play]:not(.ar) .bg { animation: zo 8s cubic-bezier(.2, .6, .3, 1) both; }
[data-step=end]:not(.ar) .bg { transform: scale(1.1); }
[data-step=play] .grade { animation: in 1.3s .25s both; }
[data-step=end] .grade { opacity: 1; }
[data-step=play] .rg { animation: up .9s 1.75s both; }
[data-step=play] .nm span { animation: ch 1.1s calc(1.95s + var(--i) * .24s) var(--ease) both; }
[data-step=play] .ln i { animation: li 1.1s 2.9s var(--ease) both; }
[data-step=play] .ln svg { animation: bi .7s 2.7s cubic-bezier(.3, 1.5, .5, 1) both; }
[data-step=play] .nt { animation: up .9s 3.3s both; }
.spot .ttl { top: 16%; }
.spot[data-step=play] .rg { animation-delay: .6s; }
.spot[data-step=play] .nm span { animation-delay: calc(.75s + var(--i) * .08s); animation-duration: .8s; }
.spot[data-step=play] .ln * { animation-delay: 1.1s; }
@keyframes fl { 0% { opacity: .95; } to { opacity: 0; } }
@keyframes zo { from { transform: scale(1); } to { transform: scale(1.1); } }
@keyframes in { from { opacity: 0; } to { opacity: 1; } }
@keyframes up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes ch { from { opacity: 0; filter: blur(14px); transform: scale(1.35); } to { opacity: 1; filter: blur(0); transform: none; } }
@keyframes li { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes bi { from { opacity: 0; transform: translateY(12px) scale(.5); } to { opacity: 1; transform: none; } }
@keyframes sh { from { opacity: 0; transform: translateY(40px); } to { opacity: 1; transform: none; } }
@keyframes st { from { opacity: 0; transform: scale(2) rotate(-14deg); } to { opacity: 1; transform: rotate(-4deg); } }
@media (prefers-reduced-motion: reduce) { .arrive, .arrive * { animation-duration: .01s !important; animation-delay: 0s !important; } }
</style>
