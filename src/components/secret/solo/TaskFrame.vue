<template>
  <!-- 構圖練習：看示範 → 對著輔助線拍 → 調整 → 點主角，看有沒有在線上 -->
  <div class="flex flex-col gap-3" data-test="solo-frame">
    <h2 class="text-2xl font-black">構圖練習：{{ f.t }}</h2>
    <template v-if="step === 'learn'">
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的示範 -->
      <div class="grid grid-cols-[42%_1fr] gap-4 items-center"><div class="demo" v-html="frameDemo(f.id)"></div><div class="grid gap-2"><p class="font-bold text-lg leading-snug">{{ f.why }}</p><p>{{ f.how }}</p></div></div>
      <button v-if="live" type="button" class="btn" data-test="solo-cam" @click="openCam">對著輔助線拍</button>
      <p v-if="error" class="note n" role="alert">{{ error }}</p>
      <SoloSnap :album="live" @pic="use" />
    </template>

    <template v-else>
      <p>{{ step === 'cam' ? f.how : step === 'fit' ? '拖一下照片，或放大一點，讓它對上輔助線。' : off < 0 ? `點一下照片裡${f.mark}的位置。` : '這張很有感覺，留作紀念。' }}</p>
      <div ref="box" class="view" :class="{ move: step === 'fit' }" :style="{ aspectRatio: `${ar}`, maxWidth: `calc(46dvh * ${ar})` }" :role="step === 'mark' ? 'button' : undefined" data-test="solo-view" @pointerdown="down" @pointermove="move" @pointerup="grab = null" @pointercancel="grab = null" @click="mark">
        <video v-if="step === 'cam'" ref="cam" autoplay playsinline muted></video>
        <img v-else :src="src" alt="你拍的照片" :style="place">
        <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的線 -->
        <svg v-if="lines" :viewBox="wide ? '0 0 400 300' : '0 0 300 400'" aria-hidden="true" v-html="wide ? guide(f.id, 400, 300) : guide(f.id, 300, 400)"></svg>
        <span v-if="off >= 0" class="dot" :style="{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }"></span>
      </div>
      <template v-if="step === 'cam'"><button type="button" class="btn" data-test="solo-shutter" @click="snap">拍下來</button></template>
      <template v-else-if="step === 'fit'">
        <label class="grid gap-1 font-bold">放大<input v-model.number="z" type="range" min="1" max="3" step=".05" class="w-full h-10 accent-[#E6B422]" data-test="solo-zoom" @input="keep"></label>
        <button type="button" class="btn" data-test="solo-fit" @click="step = 'mark'; off = -1">對好了</button>
        <button type="button" class="btn line" @click="again">重拍</button>
      </template>
      <template v-else-if="off >= 0">
        <p class="note y">{{ off <= FRAME_OK ? '對得很準，拿 2 顆星。' : `拿 1 顆星。${f.tip}` }}</p>
        <button type="button" class="btn" :disabled="busy" data-test="solo-done" @click="finish">收好這張</button>
        <button type="button" class="btn line" data-test="solo-refit" @click="step = 'fit'; off = -1">再調一下</button>
      </template>
      <div v-if="step !== 'mark'" class="opt grid grid-cols-2 gap-2 !flex-none"><button v-for="[v, t] in WAYS" :key="t" type="button" class="text-center font-bold" :aria-pressed="wide === v" @click="wide = v; keep()">{{ t }}</button></div>
      <button v-if="step === 'cam'" type="button" class="min-h-11 underline underline-offset-4 font-bold" @click="closeCam(); step = 'learn'">先不拍，回去看示範</button>
      <button v-if="step === 'mark'" type="button" class="min-h-11 underline underline-offset-4 font-bold" @click="lines = !lines">{{ lines ? '不看輔助線' : '看輔助線' }}</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { SOLO_FRAMES } from '../../../data/soloClues'
import type { SoloDone, SoloLetter } from '../../../utils/solo'
import { FRAME_OK, cropOf, frameOff } from '../../../utils/soloFrame'
import { beep } from '../sound'
import SoloSnap from './SoloSnap.vue'
import { loadImg } from './photo'
import { frameDemo, guide } from './soloArt'

const props = defineProps<{ l: SoloLetter }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone, pic: string] }>()
const WAYS = [[false, '直的'], [true, '橫的']] as const
const f = SOLO_FRAMES[props.l.n] || SOLO_FRAMES[0], step = ref<'learn' | 'cam' | 'fit' | 'mark'>('learn'), error = ref(''), busy = ref(false), lines = ref(true)
/** 能不能在 App 裡開相機；不行就用手機的相機 */
const live = ref(!!navigator.mediaDevices?.getUserMedia), box = ref<HTMLElement>(), cam = ref<HTMLVideoElement>()
const src = ref(''), size = ref([3, 4]), wide = ref(false), ar = computed(() => wide.value ? 4 / 3 : 3 / 4), z = ref(1), mid = ref([.5, .5]), at = ref([0, 0]), off = ref(-1), grab = ref<{ x: number; y: number; mid: number[] } | null>(null)
const crop = computed(() => cropOf(size.value[0], size.value[1], ar.value, z.value, mid.value[0], mid.value[1]))
const place = computed(() => { const c = crop.value, [w, h] = size.value; return { width: `${w / c.w * 100}%`, height: `${h / c.h * 100}%`, left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%` } })
const keep = () => { mid.value = [crop.value.cx, crop.value.cy] }
let stream: MediaStream | null = null, url = '', gone = false
function closeCam() { stream?.getTracks().forEach(t => t.stop()); stream = null }
function drop() { if (url) URL.revokeObjectURL(url); url = '' }
onBeforeUnmount(() => { gone = true; closeCam(); drop() })
async function openCam() {
  error.value = ''
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } })
    if (gone) { s.getTracks().forEach(t => t.stop()); return }
    closeCam()
    stream = s
    step.value = 'cam'
    await nextTick()
    if (cam.value) cam.value.srcObject = s
  } catch { live.value = false; error.value = '打不開相機。改用手機的相機拍，拍完再對輔助線。' }
}
async function snap() {
  const v = cam.value
  if (!v?.videoWidth) return
  const c = document.createElement('canvas')
  c.width = v.videoWidth; c.height = v.videoHeight
  c.getContext('2d')!.drawImage(v, 0, 0)
  closeCam()
  beep(1175, .1)
  await use(c.toDataURL('image/jpeg', .92))
}
async function use(p: Blob | string) {
  error.value = ''
  drop()
  try {
    const s = typeof p === 'string' ? p : url = URL.createObjectURL(p), im = await loadImg(s)
    size.value = [im.naturalWidth || 720, im.naturalHeight || 720]
    z.value = 1; mid.value = [.5, .5]; off.value = -1
    src.value = s
    step.value = 'fit'
  } catch { step.value = 'learn'; error.value = '這張照片打不開，換一張試試。' }
}
function again() { step.value = 'learn'; src.value = ''; drop() }
function down(e: PointerEvent) {
  if (step.value !== 'fit') return
  try { box.value!.setPointerCapture(e.pointerId) } catch { /* 抓不住也能拖 */ }
  grab.value = { x: e.clientX, y: e.clientY, mid: [crop.value.cx, crop.value.cy] }
}
function move(e: PointerEvent) {
  const g = grab.value
  if (!g || step.value !== 'fit') return
  const r = box.value!.getBoundingClientRect(), c = crop.value
  mid.value = [g.mid[0] - (e.clientX - g.x) / r.width * c.w / size.value[0], g.mid[1] - (e.clientY - g.y) / r.height * c.h / size.value[1]]
}
function mark(e: MouseEvent) {
  if (step.value !== 'mark' || !e.clientX) return
  const r = box.value!.getBoundingClientRect()
  at.value = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  off.value = frameOff(f.id, at.value[0], at.value[1])
  beep(off.value <= FRAME_OK ? 988 : 659, .3)
}
async function finish() {
  busy.value = true
  const c = document.createElement('canvas'), k = crop.value
  c.width = wide.value ? 1440 : 1080; c.height = wide.value ? 1080 : 1440
  c.getContext('2d')!.drawImage(await loadImg(src.value), k.x, k.y, k.w, k.h, 0, 0, c.width, c.height)
  emit('done', off.value <= FRAME_OK ? 2 : 1, { pic: true, ...(wide.value ? { wide: true } : {}) }, c.toDataURL('image/jpeg', .88))
}
</script>
