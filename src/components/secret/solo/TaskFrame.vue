<template>
  <!-- 補拍他的底片：讀紙條 → 取景 → 調整 → 點主角 → 用手指把照片洗出來。構圖的名字洗出來才說 -->
  <div class="flex flex-col gap-3" data-test="solo-frame">
    <h2 class="text-2xl font-black">補拍他的底片</h2>
    <p v-if="step === 'learn'" class="-mt-1">他昨天拍壞了一張照片，主角不見了。你挑一個眼前的東西當主角，幫他重拍。</p>
    <template v-if="step === 'learn'">
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的示範 -->
      <div class="grid grid-cols-[44%_1fr] gap-3 items-center"><div class="demo" v-html="frameDemo(f.id)"></div><div class="paperbox note-in"><b class="block text-[#A5312A]">{{ f.t }}</b>{{ f.say }}</div></div>
      <p class="text-[15px] text-[#6A645A]">路燈、雕像、一杯飲料都可以當主角。對準了拿 2 顆星，沒對準也有 1 顆。</p>
      <button v-if="live" type="button" class="btn" data-test="solo-cam" @click="openCam">開始補拍</button>
      <p v-if="error" class="note n" role="alert">{{ error }}</p>
      <SoloSnap :album="live" @pic="use" />
    </template>

    <template v-else>
      <p>{{ step === 'cam' ? f.how : step === 'fit' ? '拖照片、放大一點，調到對的位置。' : step === 'wash' ? (washed ? '洗出來了。' : '用手指在照片上來回擦，把它洗出來。') : off < 0 ? `${[f.mark, ...(f.more || [])][pts.length]}在哪裡？點一下。` : hit ? '亮了，就是這個位置。' : '差一點點。' }}</p>
      <div ref="box" class="view" :class="{ move: step === 'fit' || step === 'wash' && !washed, wash: step === 'wash' }" :style="{ aspectRatio: `${ar}`, maxWidth: `calc(${step === 'fit' || step === 'wash' ? 40 : 46}dvh * ${ar})` }" :role="step === 'mark' ? 'button' : undefined" data-test="solo-view" @pointerdown="down" @pointermove="move" @pointerup="grab = null" @pointercancel="grab = null" @click="mark">
        <video v-if="step === 'cam'" ref="cam" autoplay playsinline muted></video>
        <img v-else :src="src" alt="你拍的照片" :style="[place, step === 'wash' ? { filter: tone } : {}]">
        <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的線 -->
        <svg v-if="step !== 'wash' && off < 0" :viewBox="wide ? '0 0 400 300' : '0 0 300 400'" aria-hidden="true" v-html="wide ? guide(f.id, 400, 300) : guide(f.id, 300, 400)"></svg>
        <template v-if="step === 'mark'"><span v-for="(p, i) in pts" :key="i" class="dot" :class="{ lit: hit }" :style="{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }"></span></template>
      </div>
      <template v-if="step === 'cam'"><button type="button" class="btn" data-test="solo-shutter" @click="snap">拍下來</button></template>
      <template v-else-if="step === 'fit'">
        <label class="grid grid-cols-[auto_1fr] items-center gap-3 font-bold">放大<input v-model.number="z" type="range" min="1" max="3" step=".05" class="w-full h-10 accent-[#E6B422]" data-test="solo-zoom" @input="keep"></label>
        <button type="button" class="btn" data-test="solo-fit" @click="step = 'mark'; off = -1; pts = []">對好了</button>
        <button type="button" class="btn line" @click="again">重拍</button>
      </template>
      <template v-else-if="step === 'wash'">
        <template v-if="washed">
          <p class="note y">{{ hit ? '站對位置，拿 2 顆星。' : '補拍成功，拿 1 顆星。' }}攝影師叫這招「{{ f.real }}」：{{ f.why }}</p>
          <button type="button" class="btn" :disabled="busy" data-test="solo-done" @click="finish">放進底片</button>
        </template>
        <template v-else><div class="meter" aria-hidden="true"><i class="bg-[#B8432F] !transition-none" :style="{ width: `${wash}%` }"></i></div><button type="button" class="min-h-11 underline underline-offset-4 font-bold" data-test="solo-washed" @click="wash = 100">不擦了，直接洗好</button></template>
      </template>
      <template v-else-if="off >= 0">
        <p v-if="!hit" class="note">{{ f.tip }}現在洗也可以，會拿 1 顆星。</p>
        <button type="button" class="btn" data-test="solo-wash" @click="wash = 0; step = 'wash'">拿去洗</button>
        <button type="button" class="btn line" data-test="solo-refit" @click="step = 'fit'; off = -1">再調一下</button>
      </template>
      <div v-if="step === 'cam' || step === 'fit'" class="opt grid grid-cols-2 gap-2 !flex-none"><button v-for="[v, t] in WAYS" :key="t" type="button" class="text-center font-bold" :aria-pressed="wide === v" @click="wide = v; keep()">{{ t }}</button></div>
      <button v-if="step === 'cam'" type="button" class="min-h-11 underline underline-offset-4 font-bold" @click="closeCam(); step = 'learn'">先不拍，再看一次紙條</button>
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
const f = SOLO_FRAMES[props.l.n] || SOLO_FRAMES[0], step = ref<'learn' | 'cam' | 'fit' | 'mark' | 'wash'>('learn'), error = ref(''), busy = ref(false)
/** 能不能在 App 裡開相機；不行就用手機的相機 */
const live = ref(!!navigator.mediaDevices?.getUserMedia), box = ref<HTMLElement>(), cam = ref<HTMLVideoElement>()
const src = ref(''), size = ref([3, 4]), wide = ref(false), ar = computed(() => wide.value ? 4 / 3 : 3 / 4), z = ref(1), mid = ref([.5, .5]), pts = ref<number[][]>([]), off = ref(-1), hit = computed(() => off.value >= 0 && off.value <= FRAME_OK), grab = ref<{ x: number; y: number; mid: number[] } | null>(null)
const crop = computed(() => cropOf(size.value[0], size.value[1], ar.value, z.value, mid.value[0], mid.value[1]))
const place = computed(() => { const c = crop.value, [w, h] = size.value; return { width: `${w / c.w * 100}%`, height: `${h / c.h * 100}%`, left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%` } })
/** 洗到幾成；還沒洗好時是暗房的紅色 */
const wash = ref(0), washed = computed(() => wash.value >= 100), tone = computed(() => { const k = 1 - Math.min(100, wash.value) / 100; return k ? `sepia(${k}) saturate(${1 + 4 * k}) hue-rotate(${-48 * k}deg) brightness(${1 - .5 * k}) contrast(${1 - .4 * k})` : 'none' })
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
  } catch { live.value = false; error.value = '打不開相機。改用手機的相機拍，拍完再回來調位置。' }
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
  if (step.value !== 'fit' && step.value !== 'wash') return
  try { box.value!.setPointerCapture(e.pointerId) } catch { /* 抓不住也能拖 */ }
  grab.value = { x: e.clientX, y: e.clientY, mid: [crop.value.cx, crop.value.cy] }
}
function move(e: PointerEvent) {
  const g = grab.value
  if (g && step.value === 'wash' && !washed.value) {
    // 大約來回擦五六趟
    wash.value = Math.min(100, wash.value + Math.hypot(e.clientX - g.x, e.clientY - g.y) / 14)
    g.x = e.clientX; g.y = e.clientY
    if (washed.value) { grab.value = null; beep(1319, .4) }
    return
  }
  if (!g || step.value !== 'fit') return
  const r = box.value!.getBoundingClientRect(), c = crop.value
  mid.value = [g.mid[0] - (e.clientX - g.x) / r.width * c.w / size.value[0], g.mid[1] - (e.clientY - g.y) / r.height * c.h / size.value[1]]
}
function mark(e: MouseEvent) {
  if (step.value !== 'mark' || !e.clientX || off.value >= 0) return
  const r = box.value!.getBoundingClientRect()
  pts.value = [...pts.value, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]
  if (pts.value.length <= (f.more?.length || 0)) { beep(784, .15); return }
  off.value = frameOff(f.id, pts.value)
  beep(hit.value ? 988 : 659, .3)
}
async function finish() {
  busy.value = true
  const c = document.createElement('canvas'), k = crop.value
  c.width = wide.value ? 1440 : 1080; c.height = wide.value ? 1080 : 1440
  c.getContext('2d')!.drawImage(await loadImg(src.value), k.x, k.y, k.w, k.h, 0, 0, c.width, c.height)
  emit('done', hit.value ? 2 : 1, { pic: true, ...(wide.value ? { wide: true } : {}) }, c.toDataURL('image/jpeg', .88))
}
</script>
