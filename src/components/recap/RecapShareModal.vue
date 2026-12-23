<template>
  <!-- 分享回顧：產生 IG 限動／貼文尺寸的圖卡或直式影片，勾選要哪幾張，手機用系統分享送出，電腦改成下載 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="recap-share">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-2xl max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-share-nodes" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">分享回顧</h3>
            <p class="text-xs text-[#6E695F]">做成圖卡、影片，或把內容拿給其他 AI</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-2 flex flex-col gap-4 [&>*]:shrink-0">
          <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1EADB]" role="radiogroup" aria-label="做成什麼">
            <button v-for="m in MODES" :key="m.id" type="button" role="radio" :aria-checked="mode === m.id"
              class="h-10 rounded-lg text-sm font-bold" :class="mode === m.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'"
              :data-test="`recap-share-mode-${m.id}`" @click="mode = m.id">{{ m.label }}</button>
          </div>

          <RecapExport v-if="mode === 'text'" v-model:showOthers="showOthers" :recap="recap" :travelers="travelers" :dateRange="dateRange" :city="city" :money="money" :myUid="myUid" />

          <template v-else>
          <!-- 做好的影片：先看過再分享 -->
          <section v-if="mode === 'video' && video" ref="videoBox" class="flex flex-col items-center gap-2" data-test="recap-video-done">
            <video :src="video.url" class="w-full max-w-[240px] rounded-2xl bg-black" :style="{ aspectRatio: '9 / 16' }" controls playsinline muted autoplay loop></video>
            <p class="text-xs text-[#6E695F]">{{ Math.round(video.seconds) }} 秒・{{ (video.file.size / 1048576).toFixed(1) }} MB・沒有聲音，可以在 IG 或剪映加音樂</p>
          </section>

          <!-- 版型 -->
          <section>
            <h4 class="text-sm font-bold mb-2">版型</h4>
            <div class="grid grid-cols-6 gap-2" role="radiogroup" aria-label="圖卡版型">
              <button v-for="t in CARD_THEMES" :key="t.id" type="button" role="radio" :aria-checked="theme.id === t.id"
                class="rounded-xl border-2 p-2 text-left bg-white" :class="[theme.id === t.id ? 'border-[#E6B422]' : 'border-[#EDE6D3]', t.art ? 'col-span-3' : 'col-span-2']"
                :data-test="`recap-share-theme-${t.id}`" @click="themeId = t.id">
                <span class="flex h-6 rounded-md overflow-hidden mb-1.5" aria-hidden="true">
                  <span class="flex-[6]" :style="{ background: t.bg }"></span>
                  <span class="flex-[3]" :style="{ background: t.text }"></span>
                  <span class="flex-1" :style="{ background: t.accent }"></span>
                </span>
                <span class="block text-xs font-bold">{{ t.name }}</span>
                <span class="block text-[10px] leading-snug text-[#6E695F]">{{ t.desc }}</span>
              </button>
            </div>
          </section>

          <!-- 封面 -->
          <section v-if="coverChoices.length > 1 && theme.art !== 'railway'">
            <h4 class="text-sm font-bold mb-2">封面用</h4>
            <div class="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="封面用哪張">
              <button v-for="c in coverChoices" :key="c" type="button" role="radio" :aria-checked="coverPick === c"
                class="relative shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 bg-white"
                :class="coverPick === c ? 'border-[#E6B422]' : 'border-[#EDE6D3]'"
                :aria-label="c === 'map' ? '地圖' : '照片'" :data-test="c === 'map' ? 'recap-share-cover-map' : 'recap-share-cover-photo'" @click="coverPick = c">
                <span v-if="c === 'map'" class="w-full h-full flex flex-col items-center justify-center text-[#6E695F] text-xs font-bold gap-0.5"><font-awesome-icon icon="fa-solid fa-map-location-dot" class="text-lg" />地圖</span>
                <img v-else :src="c" alt="" class="w-full h-full object-cover" />
              </button>
            </div>
          </section>

          <RecapLandmarks v-if="theme.art && !preparing" v-model="landmarks" :recap="recap" :tripId="tripId" :city="city" :aiConfig="aiConfig" />

          <!-- 尺寸 -->
          <div v-if="mode === 'cards'" class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="圖卡尺寸">
            <button v-for="(s, key) in CARD_SIZES" :key="key" type="button" role="radio" :aria-checked="size === key"
              class="h-11 rounded-xl border text-sm font-bold" :class="size === key ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
              :data-test="`recap-share-size-${key}`" @click="pickedSize = key">{{ s.label }}</button>
          </div>

          <!-- 影片速度 -->
          <section v-if="mode === 'video'">
            <h4 class="text-sm font-bold mb-2">速度</h4>
            <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="影片速度">
              <button v-for="s in VIDEO_SPEEDS" :key="s.id" type="button" role="radio" :aria-checked="speed === s.id"
                class="h-12 rounded-xl border text-sm font-bold leading-tight" :class="speed === s.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`recap-video-speed-${s.id}`" @click="speed = s.id">{{ s.label }}<span class="block text-[11px] font-normal opacity-80">每張 {{ s.sec }} 秒</span></button>
            </div>
          </section>

          <!-- 圖卡 -->
          <section>
            <div class="flex items-center mb-2">
              <h4 class="flex-1 text-sm font-bold">要哪幾張 <span class="font-normal text-[#6E695F]">已選 {{ chosen.length }} 張</span></h4>
              <button type="button" class="text-xs font-bold text-[#C99A12]" @click="toggleAll">{{ chosen.length === specs.length ? '全部取消' : '全選' }}</button>
            </div>
            <p v-if="status" class="mb-2 px-3 py-2.5 rounded-xl bg-[#F1EADB] text-sm text-[#33312D]" role="status" data-test="recap-share-status"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-1.5" />{{ status }}</p>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
              <button v-for="s in specs" :key="s.id" type="button" class="relative rounded-xl overflow-hidden border-2 text-left bg-white"
                :class="selected.has(s.id) ? 'border-[#E6B422]' : 'border-transparent opacity-60'"
                :aria-pressed="selected.has(s.id)" :aria-label="`${s.label}圖卡`" :data-test="`recap-share-card-${s.id}`" @click="toggle(s.id)">
                <img v-if="thumbs[s.id]" :src="thumbs[s.id]" :alt="`${s.label}圖卡預覽`" class="w-full block" :style="{ aspectRatio: `${CARD_SIZES[size].w} / ${CARD_SIZES[size].h}` }" />
                <span v-else class="w-full block bg-[#F1EADB] animate-pulse" :style="{ aspectRatio: `${CARD_SIZES[size].w} / ${CARD_SIZES[size].h}` }"></span>
                <span class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px]"
                  :class="selected.has(s.id) ? 'bg-[#E6B422] text-[#2E2C29]' : 'bg-black/40 text-white'">
                  <font-awesome-icon :icon="selected.has(s.id) ? 'fa-solid fa-check' : 'fa-solid fa-plus'" />
                </span>
                <span class="block px-2 py-1 text-[11px] font-bold truncate">{{ s.label }}</span>
              </button>
            </div>
          </section>

          <p v-if="mode === 'video'" class="text-xs text-[#6E695F]" data-test="recap-video-hint">
            直式 9:16。{{ chosen.length > videoMax ? `這個速度最多 ${videoMax} 張（IG 限動一段 60 秒），會從你選的 ${chosen.length} 張平均挑。` : '' }}製作時請留在這一頁。
          </p>

          <label v-if="theme.art !== 'railway'" class="flex items-start gap-2 text-sm">
            <input v-model="showMap" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" data-test="recap-share-map" />
            <span>顯示路線地圖<span class="block text-xs text-[#6E695F]">「數字與路線」卡放真的地圖加上每天的路線；關掉就只放數字。</span></span>
          </label>

          <!-- 隱私 -->
          <label v-if="hasOthers" class="flex items-start gap-2 text-sm">
            <input v-model="showOthers" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" data-test="recap-share-others" />
            <span>也放旅伴寫的日記和語錄<span class="block text-xs text-[#6E695F]">預設只放你自己寫的，分享前問過旅伴比較好。</span></span>
          </label>
          <p class="text-xs text-[#6E695F]">花費圖卡只有總額、每人、每天和類別占比，不會列出每一筆。</p>
          <p v-if="missingPhotos" class="text-xs text-[#B5473A]" data-test="recap-share-missing">
            有 {{ missingPhotos }} 張雲端照片沒辦法畫進圖卡，需要管理者先設定照片的跨網域讀取（CORS），圖卡其他內容照常。
          </p>
          <p v-if="error" class="text-sm text-[#B5473A]">{{ error }}</p>
          </template>
        </div>

        <footer v-if="mode !== 'text'" class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <template v-if="mode === 'video'">
            <div v-if="making" class="flex items-center gap-3">
              <div class="flex-1 h-12 rounded-xl bg-[#F1EADB] relative overflow-hidden" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100" aria-label="影片製作進度" data-test="recap-video-progress">
                <div class="absolute inset-y-0 left-0 bg-[#E6B422]" :style="{ width: `${progress}%` }"></div>
                <span class="absolute inset-0 flex items-center justify-center font-black tabular-nums">製作中 {{ progress }}%</span>
              </div>
              <button type="button" class="h-12 px-4 rounded-xl border border-[#EDE6D3] bg-white font-bold" data-test="recap-video-cancel" @click="stopVideo">取消</button>
            </div>
            <button v-else-if="video" type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="sharing" data-test="recap-video-share" @click="send([video.file])">
              <font-awesome-icon :icon="canShareVideo ? 'fa-solid fa-share-nodes' : 'fa-solid fa-download'" class="mr-2" />{{ canShareVideo ? '分享影片' : '下載影片' }}
            </button>
            <button v-else type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="!chosen.length || preparing" data-test="recap-video-make" @click="makeVideo">
              <font-awesome-icon icon="fa-solid fa-film" class="mr-2" />做成 {{ Math.round(videoSeconds(chosen.length, cardSec)) }} 秒影片
            </button>
          </template>
          <button v-else type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40"
            :disabled="!chosen.length || preparing || building || sharing" data-test="recap-share-go" @click="go">
            <font-awesome-icon :icon="building || sharing ? 'fa-solid fa-spinner' : canShareFiles ? 'fa-solid fa-share-nodes' : 'fa-solid fa-download'" :spin="building || sharing" class="mr-2" />
            {{ building ? `產生圖卡中 ${built}/${chosen.length}` : preparing ? '準備中…' : canShareFiles ? `分享 ${chosen.length} 張圖卡` : `下載 ${chosen.length} 張圖卡` }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import type { Recap } from '../../utils/recap'
import type { RecapText } from '../../services/recapAi'
import { availableCards, cardFileName, CARD_SIZES, CARD_THEMES, themeOf, type CardSize, type CardSpec } from '../../utils/recapCards'
import { canvasToBlob, COVER_MAP, coverMapKey, loadImage, mapShotKey, renderCard, statsMapBox, type CardData } from './recapCardDraw'
import { renderMapShot, type MapShot } from './recapMapShot'
import RecapExport from './RecapExport.vue'
import RecapLandmarks from './RecapLandmarks.vue'
import { loadLandmarks } from '../../services/landmarkAi'
import type { AiCallConfig } from '../../services/geminiClient'
import type { Landmark } from '../../utils/landmarkShapes'
import { maxCards, pickForVideo, secOf, videoSeconds, VIDEO_SPEEDS, type VideoSpeed } from '../../utils/recapVideoPlan'

const props = defineProps<{
  isOpen: boolean
  recap: Recap
  text: RecapText | null
  tripTitle: string
  travelers: string[]
  dateRange: string
  money: (n: number) => string
  myUid: string
  tripId: string
  city: string
  aiConfig: AiCallConfig | null
}>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const THEME_KEY = 'easy_trip_recap_theme_v1'
const SPEED_KEY = 'easy_trip_recap_speed_v1'
const MODES = [{ id: 'cards', label: '圖卡' }, { id: 'video', label: '影片' }, { id: 'text', label: '文字' }] as const
const mode = ref<'cards' | 'video' | 'text'>('cards')
const pickedSize = ref<CardSize>('post')
/** 影片固定直式 */
const size = computed<CardSize>(() => (mode.value === 'video' ? 'story' : pickedSize.value))
const themeId = ref<string>((() => { try { return localStorage.getItem(THEME_KEY) || '' } catch { return '' } })())
const theme = computed(() => themeOf(themeId.value))
watch(themeId, v => { try { localStorage.setItem(THEME_KEY, v) } catch { /* 無痕模式存不了就算了 */ } })
/** 影片速度，記住上次選的 */
const speed = ref<VideoSpeed>((() => { try { return VIDEO_SPEEDS.find(s => s.id === localStorage.getItem(SPEED_KEY))?.id } catch { return undefined } })() || 'normal')
watch(speed, v => { try { localStorage.setItem(SPEED_KEY, v) } catch { /* 無痕模式存不了就算了 */ } })
const cardSec = computed(() => secOf(speed.value))
const videoMax = computed(() => maxCards(cardSec.value))
const showOthers = ref(false)
const showMap = ref(true)
/** 封面：'map' 或照片網址；空字串代表用預設（第一張日記照片） */
const coverPick = ref('')
/** AI 畫的景點（只有拼貼、鐵路用得到） */
const landmarks = shallowRef<Landmark[]>([])
const selected = reactive(new Set<string>())
const thumbs = reactive<Record<string, string>>({})
const images = new Map<string, HTMLImageElement | null>()
const maps = new Map<string, MapShot | null>()
const mapPending = new Map<string, Promise<void>>()
const preparing = ref(false)
const building = ref(false)
/** 正式圖卡做好幾張了 */
const built = ref(0)
const photosDone = ref(0)
const photosTotal = ref(0)
const fontLoading = ref(false)
const drawing = ref(0)
/** 現在在等什麼，讓人知道不是當掉 */
const status = computed(() => {
  if (preparing.value && photosDone.value < photosTotal.value) return `載入照片 ${photosDone.value}/${photosTotal.value}…`
  if (fontLoading.value) return '下載這個版型的字型，第一次比較久…'
  if (drawing.value) return `畫預覽 ${drawing.value}/${specs.value.length}…`
  return ''
})
const sharing = ref(false)
const error = ref('')
const missingPhotos = ref(0)
/** 已經產生好的檔案（分享要在按下去的當下呼叫，所以先做好） */
let ready: { key: string; files: File[] } | null = null

const specs = computed(() => availableCards(props.recap, props.text, { myUid: props.myUid, showOthers: showOthers.value }))
const chosen = computed(() => specs.value.filter(s => selected.has(s.id)))
const hasOthers = computed(() => props.recap.quotes.some(q => q.uid !== props.myUid) || props.recap.days.some(d => d.entries.some(e => e.uid !== props.myUid)))

function canShare(name: string, type: string) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
  try {
    return navigator.canShare({ files: [new File([new Blob()], name, { type })] })
  } catch {
    return false
  }
}
const canShareFiles = computed(() => canShare('a.png', 'image/png'))
const canShareVideo = computed(() => canShare('a.mp4', 'video/mp4'))

const cardData = (): CardData => ({
  recap: props.recap, text: props.text, tripTitle: props.tripTitle, travelers: props.travelers,
  dateRange: props.dateRange, money: props.money, myUid: props.myUid, showOthers: showOthers.value, showMap: showMap.value, maps, images, cover: coverPick.value || undefined, landmarks: landmarks.value,
})

/** 封面可以選的：地圖＋每天前幾張照片（最多 8 張） */
const coverChoices = computed(() => {
  const urls = new Set<string>()
  props.recap.days.forEach(d => d.photos.slice(0, 3).forEach(p => urls.add(p.url)))
  return ['map', ...[...urls].slice(0, 8)]
})

function photoUrls(): string[] {
  const urls = new Set<string>()
  if (props.recap.cover) urls.add(props.recap.cover)
  props.recap.days.forEach(d => d.photos.slice(0, 3).forEach(p => urls.add(p.url)))
  return [...urls]
}

/** 準備途中畫好了地圖 */
let mapArrived = false

async function prepare() {
  preparing.value = true
  landmarks.value = loadLandmarks(props.tripId, props.recap)
  error.value = ''
  try {
    const urls = photoUrls().filter(u => !images.has(u))
    if (!coverPick.value && props.recap.cover) coverPick.value = props.recap.cover
    photosDone.value = 0
    photosTotal.value = urls.length
    // 地圖不等：先畫預覽，地圖好了再補畫；字型和照片一起抓
    ensureMap()
    const [loaded] = await Promise.all([
      Promise.all(urls.map(u => loadImage(u).finally(() => { photosDone.value++ }))),
      ensureArt(),
    ])
    urls.forEach((u, i) => images.set(u, loaded[i]))
    missingPhotos.value = [...images.entries()].filter(([u, im]) => !im && !u.startsWith('data:')).length
    if (!selected.size) specs.value.forEach(s => selected.add(s.id))
    // 頁碼、左右相連都照「要分享的那一疊」算；沒勾的照全部的順序
    await drawThumbs()
  } finally {
    preparing.value = false
  }
  // 畫預覽的途中地圖才好：前面畫過的補上地圖
  if (mapArrived) { mapArrived = false; drawThumbs() }
  scheduleBuild()
}

/** 數字卡的地圖底圖：每種尺寸＋地圖樣式畫一次，畫好再重畫縮圖 */
function ensureMap(): Promise<void> {
  const jobs: Promise<void>[] = []
  if (theme.value.art === 'railway') return Promise.resolve() // 鐵路不放地圖
  if (showMap.value && specs.value.some(s => s.kind === 'stats')) jobs.push(mapJob(mapShotKey(size.value, theme.value), statsMapBox(size.value, theme.value)))
  const coverIsMap = coverPick.value === 'map' || (!coverPick.value && !props.recap.cover && showMap.value)
  if (coverIsMap && theme.value.art) jobs.push(mapJob(mapShotKey(size.value, theme.value), statsMapBox(size.value, theme.value)))
  else if (coverIsMap) jobs.push(mapJob(coverMapKey(theme.value), COVER_MAP))
  return Promise.all(jobs).then(() => undefined)
}

function mapJob(key: string, box: { w: number; h: number }): Promise<void> {
  if (maps.has(key)) return Promise.resolve()
  if (!mapPending.has(key)) {
    mapPending.set(key, renderMapShot(props.recap.days.map(d => d.stops), box.w, box.h, theme.value.map).then(shot => {
      maps.set(key, shot)
      mapPending.delete(key)
      if (preparing.value) mapArrived = true
      else if (props.isOpen) {
        drawThumbs()
        // 正在做的那一疊本來就會等地圖，不用重來
        if (!building.value) scheduleBuild()
      }
    }))
  }
  return mapPending.get(key)!
}

/** 「桌上拼貼」「一條鐵路」的畫法與字型，選到才載入 */
let art: typeof import('./styles') | null = null
const artFonts = new Set<string>()
async function ensureArt() {
  const t = theme.value
  if (!t.art) return
  art = await import('./styles')
  // 字型照這趟的字抓；AI 文字更新過就再抓一次
  const key = `${t.id}:${props.text?.updatedAt || ''}`
  if (artFonts.has(key)) return
  fontLoading.value = true
  try {
    await art.loadArtFonts(t, [props.recap, props.text, props.travelers, props.tripTitle])
    artFonts.add(key)
  } finally {
    fontLoading.value = false
  }
}

/** 畫 list 裡的第 i 張；鐵路那種左右相連的要知道整疊有哪些 */
function drawOne(list: CardSpec[], i: number, d: CardData, scale = 1): HTMLCanvasElement {
  const t = theme.value
  if (t.art && art) return art.renderArtCard(list, i, size.value, d, t, scale)
  return renderCard(list[i], size.value, d, { theme: t, page: i, total: list.length, scale })
}

let thumbRun = 0
async function drawThumbs() {
  const run = ++thumbRun
  await ensureArt()
  const d = cardData()
  for (const [n, s] of specs.value.entries()) {
    if (run !== thumbRun) return
    if (theme.value.art) drawing.value = n + 1
    const list = chosen.value.length && selected.has(s.id) ? chosen.value : specs.value
    thumbs[s.id] = drawOne(list, list.findIndex(x => x.id === s.id), d, 0.25).toDataURL('image/jpeg', 0.8)
    // 這兩種畫起來比較久，一張一張讓畫面有空更新
    if (theme.value.art) await new Promise(r => setTimeout(r))
  }
  if (run === thumbRun) drawing.value = 0
}

const buildKey = () => JSON.stringify([size.value, theme.value.id, showOthers.value, showMap.value, coverPick.value, chosen.value.map(s => s.id), props.text?.updatedAt || '', theme.value.art ? landmarks.value : 0])

let timer: ReturnType<typeof setTimeout> | null = null
function scheduleBuild() {
  ready = null
  if (timer) clearTimeout(timer)
  if (mode.value === 'video') return
  timer = setTimeout(() => { build().catch(e => { console.warn(e); error.value = '圖卡產生失敗，再試一次' }) }, 300)
}

async function build(): Promise<File[]> {
  const key = buildKey()
  if (ready?.key === key) return ready.files
  building.value = true
  built.value = 0
  try {
    await Promise.all([ensureArt(), ensureMap()])
    const d = cardData()
    const files: File[] = []
    const list = chosen.value
    for (const [i, s] of list.entries()) {
      const blob = await canvasToBlob(drawOne(list, i, d))
      files.push(new File([blob], cardFileName(i, s), { type: 'image/png' }))
      built.value = i + 1
    }
    if (buildKey() === key) ready = { key, files }
    return files
  } finally {
    building.value = false
  }
}

// ── 影片 ──
const video = shallowRef<{ url: string; file: File; seconds: number } | null>(null)
const videoBox = ref<HTMLElement | null>(null)
const making = ref(false)
const progress = ref(0)
let job: AbortController | null = null

function stopVideo() {
  job?.abort()
  job = null
  making.value = false
}
/** 選項改了、關掉視窗：做到一半的停掉，做好的丟掉 */
function clearVideo() {
  stopVideo()
  if (video.value) URL.revokeObjectURL(video.value.url)
  video.value = null
}

async function makeVideo() {
  clearVideo()
  error.value = ''
  const mine = new AbortController()
  job = mine
  making.value = true
  progress.value = 0
  try {
    await Promise.all([ensureMap(), ensureArt()])
    const { renderRecapVideo } = await import('./recapVideo')
    const list = pickForVideo(chosen.value, videoMax.value)
    const sec = cardSec.value
    const d = cardData()
    const t = theme.value
    // total: 1 → 不畫頁碼和「往左滑」的提示
    const blob = await renderRecapVideo({
      cards: list.length, sec, signal: mine.signal,
      ...(t.art && art ? { frame: art.artFrames(list, d, t, sec) } : {}),
      draw: i => renderCard(list[i], 'story', d, { theme: t, page: 0, total: 1 }),
      onProgress: r => { if (job === mine) progress.value = Math.round(r * 100) },
    })
    if (job !== mine) return
    const file = new File([blob], 'easytrip-recap.mp4', { type: 'video/mp4' })
    video.value = { url: URL.createObjectURL(blob), file, seconds: videoSeconds(list.length, sec) }
    await nextTick()
    videoBox.value?.scrollIntoView?.({ block: 'center' })
  } catch (e) {
    if (job !== mine) return
    console.warn('回顧影片製作失敗', e)
    error.value = (e as Error)?.name === 'VideoUnsupportedError'
      ? '這個瀏覽器做不了影片，請更新瀏覽器，或改用「圖卡」。'
      : '影片沒做完，可能是中途切走了。請留在這一頁再按一次，或少選幾張。'
  } finally {
    if (job === mine) { job = null; making.value = false }
  }
}
onBeforeUnmount(clearVideo)

watch(() => props.isOpen, open => { if (open) prepare(); else clearVideo() })
watch([size, themeId, speed, showOthers, showMap, coverPick, landmarks, () => chosen.value.map(s => s.id).join()], clearVideo)
watch([size, themeId, showOthers, showMap, coverPick, landmarks], () => { if (props.isOpen && !preparing.value) { drawThumbs(); scheduleBuild(); ensureMap() } })
watch(() => chosen.value.map(s => s.id).join(), () => { if (props.isOpen && !preparing.value) { drawThumbs(); scheduleBuild() } })
// 勾了／取消「也放旅伴的」時，語錄卡會出現或消失：新出現的預設勾選
watch(specs, (now, before) => {
  const old = new Set((before || []).map(s => s.id))
  now.forEach(s => { if (!old.has(s.id)) selected.add(s.id) })
})

function toggle(id: string) {
  if (selected.has(id)) selected.delete(id)
  else selected.add(id)
}
function toggleAll() {
  if (chosen.value.length === specs.value.length) selected.clear()
  else specs.value.forEach(s => selected.add(s.id))
}

function download(files: File[]) {
  files.forEach((f, i) => {
    const url = URL.createObjectURL(f)
    const a = document.createElement('a')
    a.href = url
    a.download = f.name
    document.body.appendChild(a)
    setTimeout(() => { a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000) }, i * 250)
  })
}

async function go() {
  error.value = ''
  // 手機分享：檔案要已經做好，才能在按下去的當下叫出系統分享（等太久瀏覽器會拒絕）
  const files = ready?.key === buildKey() ? ready.files : await build()
  if (!files.length) return
  await send(files)
}

async function send(files: File[]) {
  error.value = ''
  if (canShare(files[0].name, files[0].type) && navigator.canShare({ files })) {
    sharing.value = true
    try {
      await navigator.share({ files, title: props.tripTitle })
    } catch (e) {
      const name = (e as Error)?.name
      if (name === 'NotAllowedError') error.value = '分享視窗沒打開，請再按一次'
      else if (name !== 'AbortError') error.value = '分享失敗，改成下載試試'
    } finally {
      sharing.value = false
    }
    return
  }
  download(files)
}

function close() {
  emit('close')
}
</script>
