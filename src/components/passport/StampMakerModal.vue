<template>
  <!-- 做印章：選照片 → 裁切 → 調線條、擦掉多餘的 → 加字 → 放進印章盒 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="做一顆印章" data-test="stamp-maker" @keydown.esc="close">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">做一顆印章</h3>
            <p class="text-xs text-[#6E695F]">在你的裝置上做，照片不會上傳，不用 AI</p>
          </div>
          <button type="button" class="w-11 h-11 -mr-2 rounded-full text-[#6E695F]" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 pb-5 flex flex-col gap-5 [&>*]:shrink-0">
          <template v-if="!photo">
            <label class="rounded-2xl border-2 border-dashed border-[#E0D7BF] py-10 flex flex-col items-center gap-2 cursor-pointer focus-within:border-[#C99A12]">
              <font-awesome-icon :icon="reading ? 'fa-solid fa-spinner' : 'fa-regular fa-image'" :spin="reading" class="text-3xl text-[#C99A12]" />
              <span class="font-bold">{{ reading ? '讀取中…' : '選一張照片' }}</span>
              <input type="file" accept="image/*" class="sr-only" data-test="stamp-file" @change="onFile" />
            </label>
            <p class="text-sm text-[#6E695F]">拍到整座建築、後面是天空的照片最適合，像塔、城、鳥居。被樹葉擋住或前面很多東西的，線條會比較亂，做完可以擦掉。</p>
          </template>

          <template v-else>
            <!-- 預覽固定在上面：往下調線條、外框、顏色時都看得到結果 -->
            <div class="sticky top-0 z-10 -mx-5 px-5 pb-2 bg-[#FDFCF6] grid grid-cols-2 gap-3" data-test="stamp-stage">
              <figure>
                <canvas ref="photoEl" width="480" height="480" class="block w-full aspect-square rounded-xl cursor-grab touch-none" tabindex="0" aria-label="照片裁切：拖曳移動，方向鍵也可以" data-test="stamp-photo"
                  @pointerdown="photoDown" @pointermove="photoMove" @pointerup="photoUp" @pointercancel="photoUp" @keydown="photoKey"></canvas>
                <figcaption class="mt-1.5 text-xs text-[#6E695F]">拖曳選範圍</figcaption>
              </figure>
              <figure>
                <div class="relative">
                  <canvas ref="stampEl" width="720" height="720" class="block w-full aspect-square rounded-xl bg-white transition-opacity" :class="moving ? 'opacity-30' : ''" role="img" aria-label="印章預覽" data-test="stamp-preview"></canvas>
                  <span v-if="busy" class="absolute inset-0 flex items-center justify-center rounded-xl bg-white/60"><font-awesome-icon icon="fa-solid fa-spinner" spin class="text-xl text-[#C99A12]" /></span>
                </div>
                <figcaption class="mt-1.5 text-xs text-[#6E695F]">{{ moving ? '放開後更新' : '印章' }}</figcaption>
              </figure>
            </div>
            <p v-if="empty" class="-mt-3 text-sm text-[#B4533A]" role="alert" data-test="stamp-empty">這個範圍找不到清楚的線條。移到有輪廓的地方，或換一張照片。</p>

            <div class="-mt-3 flex flex-wrap gap-2">
              <label class="h-10 px-3 rounded-xl bg-[#F1EDE2] text-sm font-bold flex items-center cursor-pointer">換照片<input type="file" accept="image/*" class="sr-only" @change="onFile" /></label>
              <button type="button" class="h-10 px-3 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="moving || busy || !baseArt" data-test="stamp-retouch-open" @click="retouching = true"><font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5" />細修</button>
              <span class="self-center text-xs text-[#6E695F]">{{ edits.length ? `改了 ${edits.length} 筆` : '放大後畫線、塗黑、擦掉' }}</span>
            </div>

            <div>
              <div class="flex bg-[#F1EDE2] p-1 rounded-xl" role="radiogroup" aria-label="樣式">
                <button v-for="s in STYLES" :key="s.id" type="button" role="radio" :aria-checked="line.style === s.id" class="flex-1 h-10 rounded-lg text-sm font-bold" :class="line.style === s.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :data-test="`stamp-style-${s.id}`" @click="line.style = s.id">{{ s.label }}</button>
              </div>
              <div class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-sm">
                <label for="stamp-zoom">放大</label>
                <input id="stamp-zoom" v-model.number="crop.zoom" type="range" min="1" max="4" step="0.02" class="h-9 accent-[#2E2C29]" @change="nextTick(() => schedule())" />
                <!-- .lazy：手指放開才更新，拖動途中不重算 -->
                <template v-for="s in SLIDERS" :key="s.key">
                  <button type="button" class="h-9 flex items-center gap-1.5 text-left" :aria-expanded="hint === s.key" :data-test="`stamp-hint-open-${s.key}`" @click="hint = hint === s.key ? null : s.key">
                    <span class="underline decoration-dotted underline-offset-4">{{ s.label }}</span><font-awesome-icon icon="fa-regular fa-circle-question" class="text-xs text-[#6E695F]" />
                  </button>
                  <input v-model.number.lazy="line[s.key]" type="range" min="0" max="1" step="0.05" class="h-9 accent-[#2E2C29]" :aria-label="s.label" :data-test="`stamp-${s.key}`" />
                  <StampLineHint v-if="hint === s.key" :key="s.hint" :kind="s.hint" class="col-span-2 mb-2" />
                </template>
              </div>
              <label class="mt-1 h-10 flex items-center gap-2.5 text-sm"><input v-model="line.cut" type="checkbox" class="w-5 h-5 accent-[#2E2C29]" data-test="stamp-cut" />去掉天空</label>
            </div>

            <StampLookFields v-model="look" :suggestions="suggestions" @pick="pickStop" />
            <StampPlaceField v-model="place" :note="placeNote" />
            <StampTripField v-model="trip" :date="look.date" />
          </template>
          <p v-if="error" class="text-sm text-[#B4533A]" role="alert" data-test="stamp-error">{{ error }}</p>
        </div>

        <footer v-if="photo" class="px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] border-t border-[#EDE6D3] shrink-0">
          <button type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold disabled:opacity-50" :disabled="moving || busy || saving || empty || !baseArt" data-test="stamp-save" @click="save">{{ saving ? '存檔中…' : '放進印章盒' }}</button>
        </footer>
      </div>
      <StampRetouchModal v-if="retouching && baseArt" :art="baseArt" :start="artEdits" :photo="cropped" :ink="look.ink" :frame="look.frame" @cancel="retouching = false" @done="applyEdits" />
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef, toRef, watch } from 'vue'
import { withWait } from '../../composables/useWait'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { makeInk, readPhoto } from '../../services/stampMaker'
import { newStampId, saveStamp, type Stamp } from '../../services/stampBox'
import type { StampStyle } from '../../utils/stampEngine'
import { cropPhoto, cropRect, drawOps, drawStamp, inkToArt, opsToArt, opsToPhoto, stampFontReady, stampThumb, MAX_STAMP_NAME, STAMP_INKS, STAMP_SIZE, type StampLook, type StampOp } from '../../utils/stampDraw'
import { localIsoDate, tripPhase } from '../../utils/today'
import StampLineHint, { type StampHintKind } from './StampLineHint.vue'
import StampLookFields from './StampLookFields.vue'
import StampRetouchModal from './StampRetouchModal.vue'
import StampPlaceField from './StampPlaceField.vue'
import StampTripField from './StampTripField.vue'
import { readPhotoInfo } from '../../utils/photoInfo'
import { useStampTrips } from '../../composables/useStampTrips'
import { tripOfStamp, type StampTrip } from '../../utils/stampGroups'
import { placeFromPhoto, toPlace, type StampPlace, type StampStop } from '../../utils/stampPlace'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved', s: Stamp): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()

const STYLES: { id: StampStyle; label: string }[] = [{ id: 'line', label: '細線' }, { id: 'block', label: '版畫' }]
/** 版畫的第二支滑桿管的是塗黑的範圍，不是線的粗細 */
const SLIDERS = computed<{ key: 'detail' | 'thick'; label: string; hint: StampHintKind }[]>(() => [
  { key: 'detail', label: '線條多寡', hint: 'detail' },
  line.style === 'block' ? { key: 'thick', label: '塗黑多寡', hint: 'dark' } : { key: 'thick', label: '線條粗細', hint: 'thick' },
])
type Point = [number, number]

const photo = shallowRef<HTMLCanvasElement | null>(null)
const baseArt = shallowRef<HTMLCanvasElement | null>(null)
const photoEl = ref<HTMLCanvasElement | null>(null)
const stampEl = ref<HTMLCanvasElement | null>(null)
const crop = reactive({ cx: .5, cy: .5, zoom: 1 })
const line = reactive({ style: 'line' as StampStyle, detail: .25, thick: .5, cut: true })
const look = ref<StampLook>({ name: '', date: '', frame: 'round', ink: STAMP_INKS[0].id })
/** 細修，座標記在照片上 */
const edits = shallowRef<StampOp[]>([])
const retouching = ref(false)
const reading = ref(false)
const busy = ref(false)
/** 範圍正在改、手還沒放開 */
const moving = ref(false)
const hint = ref<'detail' | 'thick' | null>(null)
const saving = ref(false)
const empty = ref(false)
const error = ref('')

const phase = computed(() => tripPhase(store.startDate, store.days.length, new Date()))

/** 目前行程的站名：旅途中先列今天的 */
const suggestions = computed(() => {
  const p = phase.value, days = p.phase === 'during' ? [store.days[p.dayIndex], ...store.days] : store.days
  const stops = new Map<string, StampStop>()
  for (const e of days.flatMap(d => d?.events || [])) {
    const title = e.title.trim()
    if (e.category === 'fun' && title && !stops.has(title)) stops.set(title, { title, lat: e.lat, lng: e.lng })
  }
  return [...stops.values()].slice(0, 12)
})

// ---- 地點 ----
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const place = ref<StampPlace | null>(null)
const placeNote = ref('')
/** 屬於哪一趟；undefined 是照日期自動對 */
const trip = ref<StampTrip | null>()
const { trips, activeId } = useStampTrips()
/** 自動帶入的字，使用者沒改過的話，換照片時可以跟著換 */
let autoName = ''
const shortName = (s: string) => [...s].slice(0, MAX_STAMP_NAME).join('')
/** 從行程挑：字換成站名；地點也跟著換，但照片讀到的、自己標的比較準，不動 */
function pickStop(s: StampStop) {
  look.value = { ...look.value, name: shortName(s.title) }
  if (!place.value || place.value.source === 'time' || place.value.source === 'trip') place.value = toPlace(s, 'trip') || place.value
  // 站是從目前行程挑的，就算日期對不上也是這一趟
  const active = trips.value.find(t => t.id === activeId.value)
  if (active) trip.value = { id: active.id, title: active.title }
}
async function applyPhotoInfo(file: File) {
  const info = await readPhotoInfo(file), found = placeFromPhoto(info, store.days, store.startDate)
  place.value = found
  placeNote.value = found ? '' : info.date ? '照片裡沒有位置，只有時間，也對不上目前的行程。可以在地圖上標，或從上面挑行程的站。' : `照片裡沒有位置。${IOS ? '選照片時在「選項」打開「位置」就讀得到，也' : ''}可以在地圖上標，或從上面挑行程的站。`
  const next = { ...look.value }
  if (info.date) next.date = info.date
  if (!next.name || next.name === autoName) next.name = autoName = shortName(found?.name || '')
  look.value = next
}

watch(() => props.isOpen, open => {
  if (!open) return
  photo.value = baseArt.value = null
  edits.value = []
  retouching.value = empty.value = saving.value = busy.value = moving.value = false
  hint.value = null
  error.value = ''
  Object.assign(line, { style: 'line', detail: .25, thick: .5, cut: true })
  place.value = null
  trip.value = undefined
  placeNote.value = autoName = ''
  // 回國後補做的，日期先填那趟的第一天
  look.value = { name: '', date: phase.value.phase === 'after' && store.startDate ? store.startDate : localIsoDate(new Date()), frame: 'round', ink: STAMP_INKS[0].id }
}, { immediate: true })

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = ''
  reading.value = true
  try {
    const c = await readPhoto(file)
    await applyPhotoInfo(file)
    baseArt.value = null
    edits.value = []
    Object.assign(crop, { cx: .5, cy: .5, zoom: 1 })
    photo.value = c
    await nextTick()
    drawPhoto()
    schedule(0)
  } catch (err) {
    error.value = (err as Error).message || '這張圖片打不開，換一張試試'
  } finally {
    reading.value = false
  }
}

function drawPhoto() {
  const g = photoEl.value?.getContext('2d'), p = photo.value
  if (!g || !p) return
  const r = cropRect(p.width, p.height, crop.cx, crop.cy, crop.zoom)
  g.drawImage(p, r.x, r.y, r.size, r.size, 0, 0, 480, 480)
}

// ---- 算線條：手放開才算，只留最後一次的結果 ----
let timer: ReturnType<typeof setTimeout> | undefined
let turn = 0
function schedule(wait = 0) {
  moving.value = false
  clearTimeout(timer)
  const mine = ++turn
  busy.value = true
  timer = setTimeout(() => void compute(mine), wait)
}
async function compute(mine: number) {
  const p = photo.value
  if (!p) return
  try {
    const r = await makeInk(p, { ...crop }, { ...line })
    if (mine !== turn) return
    empty.value = r.empty
    baseArt.value = inkToArt(r)
    redraw()
  } catch (e) {
    console.warn('[stamp]', e)
    if (mine === turn) error.value = '這張照片算不出來，換一張試試'
  } finally {
    if (mine === turn) busy.value = false
  }
}
watch(line, () => { if (photo.value) schedule() })
watch(crop, () => {
  if (!photo.value) return
  // 前一次還沒算完的不要了；放開時（change、photoUp）才重算
  clearTimeout(timer)
  turn++
  busy.value = false
  moving.value = true
  drawPhoto()
})

function finalArt(): HTMLCanvasElement | null {
  const base = baseArt.value
  if (!base) return null
  const c = document.createElement('canvas')
  c.width = c.height = base.width
  c.getContext('2d')!.drawImage(base, 0, 0)
  drawOps(c, artEdits.value)
  return c
}

const cropNow = () => cropRect(photo.value!.width, photo.value!.height, crop.cx, crop.cy, crop.zoom)
/** 細修換算到現在的範圍 */
const artEdits = computed(() => (photo.value ? opsToArt(edits.value, cropNow()) : []))
/** 給細修墊底的照片，打開時才裁 */
const cropped = computed(() => (retouching.value && photo.value ? cropPhoto(photo.value, crop.cx, crop.cy, crop.zoom) : null))
function applyEdits(ops: StampOp[]) {
  edits.value = opsToPhoto(ops, cropNow())
  retouching.value = false
  redraw()
}

let frame = 0
function redraw() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const g = stampEl.value?.getContext('2d'), art = finalArt()
    if (!g || !art) return
    g.clearRect(0, 0, STAMP_SIZE, STAMP_SIZE)
    g.drawImage(drawStamp(art, look.value), 0, 0)
  })
}
watch(look, () => {
  redraw()
  void stampFontReady(look.value.name).then(redraw)
})

// ---- 照片：單指拖曳、雙指縮放、方向鍵 ----
const touches = new Map<number, Point>()
let pinch = 0
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** 移動裁切中心；停在邊界，不讓中心跑出去（不然拉回來時會有一段沒反應） */
function moveCrop(dx: number, dy: number) {
  const p = photo.value
  if (!p) return
  const half = Math.min(p.width, p.height) / crop.zoom / 2
  crop.cx = clamp(crop.cx + dx * half * 2 / p.width, half / p.width, 1 - half / p.width)
  crop.cy = clamp(crop.cy + dy * half * 2 / p.height, half / p.height, 1 - half / p.height)
}
function photoDown(e: PointerEvent) {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  if (touches.size === 2) pinch = spread()
}
function photoMove(e: PointerEvent) {
  const last = touches.get(e.pointerId)
  if (!last) return
  const w = (e.currentTarget as HTMLElement).clientWidth || 1
  touches.set(e.pointerId, [e.clientX, e.clientY])
  if (touches.size === 1) moveCrop((last[0] - e.clientX) / w, (last[1] - e.clientY) / w)
  else if (touches.size === 2) {
    const now = spread()
    if (pinch > 0) crop.zoom = clamp(crop.zoom * now / pinch, 1, 4)
    pinch = now
  }
}
function photoUp(e: PointerEvent) { 
  touches.delete(e.pointerId)
  pinch = 0
  if (!touches.size && moving.value) schedule()
}
let keyTimer: ReturnType<typeof setTimeout> | undefined
function photoKey(e: KeyboardEvent) {
  const d = ({ ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] } as Record<string, Point>)[e.key]
  if (!d) return
  e.preventDefault()
  moveCrop(d[0], d[1])
  // 等 watch(crop) 跑完再排；連按方向鍵時只算最後一次
  void nextTick(() => { if (moving.value) { clearTimeout(keyTimer); keyTimer = setTimeout(() => { if (moving.value) schedule() }, 400) } })
}

async function save() {
  const art = finalArt()
  if (!art || saving.value || busy.value) return
  saving.value = true
  error.value = ''
  try {
    const o = { ...look.value, name: look.value.name.trim() }
    await stampFontReady(o.name)
    // 對得上的行程記下來，之後行程刪了也還知道；對不上就留著，以後再照日期對
    const at = tripOfStamp({ trip: trip.value, date: o.date }, trips.value, activeId.value)
    const stamp: Stamp = { ...o, id: newStampId(), art: art.toDataURL('image/png'), image: stampThumb(art, o), createdAt: new Date().toISOString(), ...(place.value ? { place: { ...place.value } } : {}), ...(at ? { trip: { id: at.id, title: at.title } } : trip.value === null ? { trip: null } : {}) }
    await withWait('正在儲存印章', () => saveStamp(stamp))
    emit('saved', stamp)
    emit('close')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    saving.value = false
  }
}

function close() {
  clearTimeout(timer)
  clearTimeout(keyTimer)
  turn++
  emit('close')
}
</script>
