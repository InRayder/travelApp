<template>
  <!-- 補拍他的底片：讀紙條 → 取景 → 調整 → 點主角 → 用手指把照片洗出來。構圖的名字洗出來才說 -->
  <div class="flex flex-col gap-3" data-test="solo-frame">
    <h2 class="text-2xl font-black">補拍他的底片</h2>
    <template v-if="step === 'learn'">
      <p class="-mt-1">他昨天拍壞了一張照片，主角不見了。你挑一個眼前的東西當主角，路燈、雕像、一杯飲料都行，幫他重拍。</p>
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的示範 -->
      <div class="grid grid-cols-[44%_1fr] gap-3 items-center"><div class="demo" v-html="frameDemo(f.id)"></div><div class="paperbox note-in"><b class="block text-[#A5312A]">{{ f.t }}</b>{{ f.say }}</div></div>
      <p class="note"><b>小撇步：</b>{{ f.pro }}</p>
      <button v-if="live" type="button" class="btn" data-test="solo-cam" @click="openCam">開始補拍</button>
      <button v-if="extra" type="button" class="btn line" data-test="solo-other" @click="emit('other')">換一張題目</button>
      <p v-if="error" class="note n" role="alert">{{ error }}</p>
      <SoloSnap :cam="live" @pic="use" />
    </template>

    <template v-else>
      <p>{{ said }}</p>
      <div ref="box" class="view" :class="{ move: step === 'fit' || ringing || step === 'wash' && !washed, wash: step === 'wash' }" :style="{ aspectRatio: `${ar}`, maxWidth: `calc(${step === 'fit' ? 36 : step === 'wash' ? 40 : 46}dvh * ${ar})` }" :role="step === 'mark' ? 'button' : undefined" data-test="solo-view" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="grab = null; path = []" @click="mark">
        <video v-if="step === 'cam'" ref="cam" autoplay playsinline muted></video>
        <img v-else-if="step === 'wash'" :src="after" alt="洗好的照片" class="inset-0 w-full h-full" :style="{ filter: tone }">
        <div v-else class="absolute overflow-hidden" :style="place"><img :src="src" alt="你拍的照片" class="w-full h-full" :style="{ transform: `rotate(${deg}deg) scale(${turnScale(size[0], size[1], deg)})` }"></div>
        <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的線 -->
        <svg v-if="step !== 'wash' && off < 0" :viewBox="wide ? '0 0 400 300' : '0 0 300 400'" aria-hidden="true" v-html="wide ? guide(f.id, 400, 300) : guide(f.id, 300, 400)"></svg>
        <template v-if="step === 'cam'"><i v-if="tilt !== null && !slant" class="level" :class="{ ok: Math.abs(tilt) < 1.5 }" :style="{ transform: `translate(-50%, -50%) rotate(${-tilt}deg)` }" aria-hidden="true"></i><span class="hint" :class="{ ok: !warn }" data-test="solo-hint">{{ warn || '很好，拍吧' }}</span></template>
        <span v-if="step === 'mark' && loop" class="loop" :class="{ lit: hit }" :style="{ left: `${loop[0] * 100}%`, top: `${loop[1] * 100}%`, width: `${(loop[2] - loop[0]) * 100}%`, height: `${(loop[3] - loop[1]) * 100}%` }" data-test="solo-loop"></span>
        <template v-if="step === 'mark'"><span v-show="i || !ring" v-for="(p, i) in pts" :key="i" class="dot" :class="{ lit: hit }" :style="{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }"></span></template>
      </div>
      <template v-if="step === 'cam'"><button type="button" class="btn" :disabled="busy" data-test="solo-shutter" @click="snap">{{ busy ? '拿穩，別動…' : '拍下來' }}</button></template>
      <template v-else-if="step === 'fit'">
        <p v-if="blur" class="note n" data-test="solo-blur">這張好像糊了。手肘靠緊身體，或把手機靠在牆上，再拍一張。</p>
        <div class="grid grid-cols-[auto_1fr] items-center gap-x-3 font-bold"><label :for="`${id}z`">放大</label><input :id="`${id}z`" v-model.number="z" type="range" min="1" max="3" step=".05" class="w-full h-10 accent-[#E6B422]" data-test="solo-zoom" @input="keep"><label :for="`${id}d`">轉正</label><input :id="`${id}d`" v-model.number="deg" type="range" min="-10" max="10" step=".5" class="w-full h-10 accent-[#E6B422]" data-test="solo-turn"></div>
        <button type="button" class="btn" data-test="solo-fit" @click="step = 'mark'; clear()">對好了</button>
        <button type="button" class="btn line" @click="again">重拍</button>
      </template>
      <template v-else-if="step === 'wash'">
        <template v-if="washed">
          <div class="films" role="group" aria-label="選一種底片"><button v-for="x in SOLO_FILMS" :key="x.id" type="button" :aria-pressed="film === x.id" :disabled="busy" @click="pick(x.id)">{{ x.t }}</button></div>
          <p class="note y">{{ extra ? hit ? '站對位置了。' : '補拍成功。' : hit ? '站對位置，拿 2 顆星。' : '補拍成功，拿 1 顆星。' }}攝影師叫這招「{{ f.real }}」：{{ f.why }}</p>
          <button type="button" class="btn" :disabled="busy" data-test="solo-done" @click="finish">放進底片</button>
        </template>
        <template v-else><div class="meter" aria-hidden="true"><i class="bg-[#B8432F] !transition-none" :style="{ width: `${wash}%` }"></i></div><button type="button" class="min-h-11 underline underline-offset-4 font-bold" data-test="solo-washed" @click="wash = 100">不擦了，直接洗好</button></template>
      </template>
      <template v-else-if="off >= 0">
        <p v-if="advice" class="note" data-test="solo-advice">{{ advice }}</p>
        <p v-if="!hit" class="note">{{ f.tip }}{{ help ? '可以幫你裁到剛好。' : extra ? '現在洗也可以。' : '現在洗也可以，會拿 1 顆星。' }}</p>
        <button v-if="!hit && help" type="button" class="btn" data-test="solo-help" @click="align">幫我對準</button>
        <button type="button" class="btn" :class="{ line: !hit && help }" :disabled="busy" data-test="solo-wash" @click="toWash">拿去洗</button>
        <button type="button" class="btn line" data-test="solo-refit" @click="step = 'fit'; clear()">再調一下</button>
      </template>
      <div v-if="step === 'cam' || step === 'fit'" class="opt grid grid-cols-2 gap-2 !flex-none"><button v-for="[v, t] in WAYS" :key="t" type="button" class="text-center font-bold" :aria-pressed="wide === v" @click="wide = v; keep()">{{ t }}</button></div>
      <button v-if="step === 'cam'" type="button" class="min-h-11 underline underline-offset-4 font-bold" @click="closeCam(); step = 'learn'">先不拍，再看一次紙條</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue'
import { SOLO_FRAMES } from '../../../data/soloClues'
import type { SoloDone, SoloLetter } from '../../../utils/solo'
import { FRAME_OK, bestCrop, cropOf, frameOff, ringIn, ringTip, rollOf, turnScale, type Ring } from '../../../utils/soloFrame'
import { BLUR, SOLO_FILMS, develop, lightOf, sharpOf, type Light, type SoloFilm } from '../../../utils/soloTone'
import { beep } from '../sound'
import SoloSnap from './SoloSnap.vue'
import { loadImg } from './photo'
import { frameDemo, guide } from './soloArt'

/** extra：拍完今天的還想拍，沒有星星，可以換題目 */
const props = defineProps<{ l: SoloLetter; extra?: boolean }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone, pic: string]; other: [] }>()
const WAYS = [[false, '直的'], [true, '橫的']] as const, id = useId()
const f = SOLO_FRAMES[props.l.n] || SOLO_FRAMES[0], step = ref<'learn' | 'cam' | 'fit' | 'mark' | 'wash'>('learn'), error = ref(''), busy = ref(false)
/** 斜的那一題本來就要歪，不管水平 */
const slant = f.id === 'diag'
/** 能不能在 App 裡開相機；不行就用手機的相機 */
const live = ref(!!navigator.mediaDevices?.getUserMedia), box = ref<HTMLElement>(), cam = ref<HTMLVideoElement>()
const src = ref(''), size = ref([3, 4]), wide = ref(false), ar = computed(() => wide.value ? 4 / 3 : 3 / 4), z = ref(1), mid = ref([.5, .5]), deg = ref(0), blur = ref(false), grab = ref<{ x: number; y: number; mid: number[] } | null>(null)
const pts = ref<number[][]>([]), off = ref(-1), helped = ref(false), hit = computed(() => off.value >= 0 && off.value <= FRAME_OK), help = ref<ReturnType<typeof bestCrop>>(null)
/** 主角圈在哪裡（畫面上的 0 到 1）。path 是手指正在畫的 */
const ring = ref<Ring>(), path = ref<number[][]>([]), ringing = computed(() => !!f.ring && step.value === 'mark' && !pts.value.length)
const boxOf = (l: number[][]): Ring => { const a = l.map(p => p[0]), b = l.map(p => p[1]); return [Math.min(...a), Math.min(...b), Math.max(...a), Math.max(...b)] }
const loop = computed(() => path.value.length > 1 ? boxOf(path.value) : ring.value), advice = computed(() => off.value >= 0 && ring.value ? ringTip(f.id, ring.value) : '')
const crop = computed(() => cropOf(size.value[0], size.value[1], ar.value, z.value, mid.value[0], mid.value[1]))
const place = computed(() => { const c = crop.value, [w, h] = size.value; return { width: `${w / c.w * 100}%`, height: `${h / c.h * 100}%`, left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%` } })
/** 洗到幾成；還沒洗好時是暗房的紅色 */
const wash = ref(0), washed = computed(() => wash.value >= 100), film = ref<SoloFilm>('plain'), after = ref(''), tone = computed(() => { const k = 1 - Math.min(100, wash.value) / 100; return k ? `sepia(${k}) saturate(${1 + 4 * k}) hue-rotate(${-48 * k}deg) brightness(${1 - .5 * k}) contrast(${1 - .4 * k})` : 'none' })
const said = computed(() => {
  if (step.value === 'cam') return `${f.how}拍寬一點沒關係，等一下可以裁。`
  if (step.value === 'fit') return '拖照片、放大一點，調到對的位置。'
  if (step.value === 'wash') return washed.value ? '洗出來了。換一種底片看看，喜歡哪個就留哪個。' : '用手指在照片上來回擦，把它洗出來。'
  if (ringing.value) return `用手指把${f.mark}整個圈起來。只點一下也可以。`
  if (off.value < 0) return `${[f.mark, ...(f.more || [])][pts.value.length]}在哪裡？點一下。`
  return hit.value ? helped.value ? ring.value ? '幫你裁好了，主角都還在。' : '幫你裁好了。主角有被切到的話，退後幾步再拍一張會更好看。' : '亮了，就是這個位置。' : '差一點點。'
})
const keep = () => { mid.value = [crop.value.cx, crop.value.cy] }
function clear() { off.value = -1; pts.value = []; ring.value = undefined; path.value = []; help.value = null; helped.value = false }
let stream: MediaStream | null = null, url = '', gone = false, img: HTMLImageElement | null = null, peek = 0
function closeCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; clearInterval(peek) }
function drop() { if (url) URL.revokeObjectURL(url); url = '' }

// ---- 拍的時候：歪不歪、亮不亮 ----
const tilt = ref<number | null>(null), light = ref<Light | null>(null)
let roll: number | null = null
function feel(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return
  const r = rollOf(e.beta, e.gamma, screen.orientation?.angle || 0)
  // 慢慢跟上，線才不會抖
  roll = r === null ? null : roll === null || Math.abs(r - roll) > 20 ? r : roll + (r - roll) * .3
  tilt.value = roll === null ? null : roll - Math.round(roll / 90) * 90
}
// Android 要一開始就聽才收得到，iPhone 按「開始補拍」才會問
window.addEventListener('deviceorientation', feel)
onBeforeUnmount(() => { gone = true; closeCam(); drop(); window.removeEventListener('deviceorientation', feel) })
const warn = computed(() => {
  const t = tilt.value, l = light.value
  if (!slant && t !== null && Math.abs(t) >= 1.5 && Math.abs(t) < 25) return `手機往${t > 0 ? '左' : '右'}轉一點點，把線轉平`
  if (l && l.mid < 38) return '有點暗。手肘靠緊，拍的時候停一秒'
  if (l && l.blown > .16) return '太亮了。換個方向，讓光從你背後來'
  return ''
})
const small = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })! }
function look() {
  const v = cam.value
  if (!v?.videoWidth) return
  const g = small(64, 64)
  g.drawImage(v, 0, 0, 64, 64)
  light.value = lightOf(g.getImageData(0, 0, 64, 64).data)
}
async function openCam() {
  error.value = ''
  // 不給感應也能拍，只是沒有水平線
  const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission
  if (ask && !slant) await ask.call(window.DeviceOrientationEvent).catch(() => '')
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } })
    if (gone) { s.getTracks().forEach(t => t.stop()); return }
    closeCam()
    stream = s
    light.value = null
    step.value = 'cam'
    await nextTick()
    if (cam.value) cam.value.srcObject = s
    peek = window.setInterval(look, 500)
  } catch { live.value = false; error.value = '打不開相機。改用手機的相機拍，拍完再回來調位置。' }
}
/** 能拍完整畫質的照片就拍，不行再用預覽的那一格 */
async function still(): Promise<Blob | string> {
  const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { takePhoto: () => Promise<Blob> } }).ImageCapture, t = stream?.getVideoTracks()[0]
  if (IC && t) {
    const b = await Promise.race([new IC(t).takePhoto().catch(() => null), new Promise<null>(r => { setTimeout(() => r(null), 3500) })])
    if (b?.size) return b
  }
  const v = cam.value!, g = small(v.videoWidth, v.videoHeight)
  g.drawImage(v, 0, 0)
  return g.canvas.toDataURL('image/jpeg', .94)
}
async function snap() {
  if (!cam.value?.videoWidth || busy.value) return
  busy.value = true
  // 按下去那一刻歪幾度，拍完幫忙轉正
  const r = roll, tall = cam.value.videoHeight > cam.value.videoWidth
  beep(1175, .1)
  try {
    const p = await still()
    if (gone || step.value !== 'cam') return
    closeCam()
    await use(p, r, tall)
  } catch { closeCam(); step.value = 'learn'; error.value = '沒拍到，再試一次。' } finally { busy.value = false }
}
async function use(p: Blob | string, r: number | null = null, tall = true) {
  error.value = ''
  drop()
  try {
    let s = typeof p === 'string' ? p : url = URL.createObjectURL(p), im = await loadImg(s)
    const lean = r === null ? 0 : Math.round(r / 90), rest = r === null ? 0 : r - lean * 90
    // 有的手機會自己把照片轉正：直橫跟預覽不一樣，就是轉過了
    const own = lean % 2 !== 0 && im.naturalHeight > im.naturalWidth !== tall, turn = own ? 0 : lean
    // 手機橫著拿，但畫面鎖直的：照片先轉回來
    if (turn && im.naturalWidth) {
      const w = im.naturalWidth, h = im.naturalHeight, odd = turn % 2 !== 0, g = small(odd ? h : w, odd ? w : h)
      g.translate(g.canvas.width / 2, g.canvas.height / 2); g.rotate(turn * Math.PI / 2); g.drawImage(im, -w / 2, -h / 2)
      s = g.canvas.toDataURL('image/jpeg', .94); im = await loadImg(s)
    }
    if (lean % 2) wide.value = !wide.value
    img = im
    size.value = [im.naturalWidth || 720, im.naturalHeight || 720]
    z.value = 1; mid.value = [.5, .5]; clear(); film.value = 'plain'
    deg.value = !slant && Math.abs(rest) >= .5 && Math.abs(rest) <= 8 ? Math.round(rest * 2) / 2 : 0
    const w = 480, h = Math.max(1, Math.round(w * size.value[1] / size.value[0])), g = small(w, h)
    g.drawImage(im, 0, 0, w, h)
    blur.value = sharpOf(g.getImageData(0, 0, w, h).data, w) < BLUR
    src.value = s
    step.value = 'fit'
  } catch { step.value = 'learn'; error.value = '這張照片打不開，換一張試試。' }
}
function again() { step.value = 'learn'; src.value = ''; img = null; drop(); if (live.value) void openCam() }
const spot = (e: MouseEvent) => { const r = box.value!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(v => Math.min(1, Math.max(0, v))) }
let drew = false
function down(e: PointerEvent) {
  drew = false
  if (ringing.value) { try { box.value!.setPointerCapture(e.pointerId) } catch { /* 抓不住也能畫 */ } path.value = [spot(e)]; return }
  if (step.value !== 'fit' && step.value !== 'wash') return
  try { box.value!.setPointerCapture(e.pointerId) } catch { /* 抓不住也能拖 */ }
  grab.value = { x: e.clientX, y: e.clientY, mid: [crop.value.cx, crop.value.cy] }
}
function up() {
  grab.value = null
  if (path.value.length > 1) {
    const b = boxOf(path.value), w = b[2] - b[0], h = b[3] - b[1]
    // 只抖了一下就當成點一下
    if (Math.max(w, h) > .06) { drew = true; ring.value = b; put([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) }
  }
  path.value = []
}
function move(e: PointerEvent) {
  if (path.value.length && ringing.value) { path.value = [...path.value, spot(e)]; return }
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
/** 畫面上的點換成在整張照片的哪裡 */
const onPhoto = () => { const k = crop.value, [w, h] = size.value; return pts.value.map(([x, y]) => [(k.x + x * k.w) / w, (k.y + y * k.h) / h]) }
/** 圈起來的換成在整張照片的哪裡 */
const whole = (): Ring | undefined => { const k = crop.value, [w, h] = size.value, b = ring.value; return b && [(k.x + b[0] * k.w) / w, (k.y + b[1] * k.h) / h, (k.x + b[2] * k.w) / w, (k.y + b[3] * k.h) / h] }
function mark(e: MouseEvent) {
  // 圈完放手也會來一次 click，不算
  if (drew) { drew = false; return }
  if (step.value !== 'mark' || !e.clientX || off.value >= 0) return
  put(spot(e))
}
function put(p: number[]) {
  pts.value = [...pts.value, p]
  if (pts.value.length <= (f.more?.length || 0)) { beep(784, .15); return }
  off.value = frameOff(f.id, pts.value, ring.value)
  if (!hit.value) help.value = bestCrop(f.id, onPhoto(), size.value[0], size.value[1], ar.value, whole())
  beep(hit.value ? 988 : 659, .3)
}
function align() {
  const h = help.value, at = onPhoto(), b = whole(), [w, y] = size.value
  if (!h) return
  z.value = h.z; mid.value = [h.cx, h.cy]
  const k = crop.value
  pts.value = at.map(p => [(p[0] * w - k.x) / k.w, (p[1] * y - k.y) / k.h])
  if (b) ring.value = ringIn(b, w, y, k)
  off.value = frameOff(f.id, pts.value, ring.value)
  helped.value = true
  beep(988, .3)
}

// ---- 洗照片 ----
function print(long: number): string {
  const k = crop.value, [w, h] = size.value, n = Math.min(long, Math.max(900, Math.max(k.w, k.h))), W = Math.round(wide.value ? n : n * .75), H = Math.round(wide.value ? n * .75 : n), g = small(W, H), s = turnScale(w, h, deg.value)
  g.imageSmoothingQuality = 'high'
  g.scale(W / k.w, H / k.h); g.translate(w / 2 - k.x, h / 2 - k.y); g.rotate(deg.value * Math.PI / 180); g.scale(s, s)
  g.drawImage(img!, -w / 2, -h / 2, w, h)
  const d = g.getImageData(0, 0, W, H)
  develop(d.data, W, film.value, lightOf(d.data))
  g.putImageData(d, 0, 0)
  return g.canvas.toDataURL('image/jpeg', .9)
}
function toWash() { after.value = print(900); wash.value = 0; step.value = 'wash' }
function pick(x: SoloFilm) { film.value = x; after.value = print(900) }
async function finish() {
  busy.value = true
  await nextTick()
  emit('done', hit.value ? 2 : 1, { pic: true, ...(wide.value ? { wide: true } : {}) }, print(1600))
}
</script>
