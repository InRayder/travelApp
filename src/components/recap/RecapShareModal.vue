<template>
  <!-- 分享回顧：產生 IG 限動／貼文尺寸的圖卡，勾選要哪幾張，手機用系統分享一次送出，電腦改成下載 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="recap-share">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-2xl max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-share-nodes" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">分享回顧</h3>
            <p class="text-xs text-[#6E695F]">做成圖卡，傳到 IG、LINE 或存到相簿</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-2 flex flex-col gap-4 [&>*]:shrink-0">
          <!-- 版型 -->
          <section>
            <h4 class="text-sm font-bold mb-2">版型</h4>
            <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="圖卡版型">
              <button v-for="t in CARD_THEMES" :key="t.id" type="button" role="radio" :aria-checked="theme.id === t.id"
                class="rounded-xl border-2 p-2 text-left bg-white" :class="theme.id === t.id ? 'border-[#E6B422]' : 'border-[#EDE6D3]'"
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
          <section v-if="coverChoices.length > 1">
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

          <!-- 尺寸 -->
          <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="圖卡尺寸">
            <button v-for="(s, key) in CARD_SIZES" :key="key" type="button" role="radio" :aria-checked="size === key"
              class="h-11 rounded-xl border text-sm font-bold" :class="size === key ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
              :data-test="`recap-share-size-${key}`" @click="size = key">{{ s.label }}</button>
          </div>

          <!-- 圖卡 -->
          <section>
            <div class="flex items-center mb-2">
              <h4 class="flex-1 text-sm font-bold">要哪幾張 <span class="font-normal text-[#6E695F]">已選 {{ chosen.length }} 張</span></h4>
              <button type="button" class="text-xs font-bold text-[#C99A12]" @click="toggleAll">{{ chosen.length === specs.length ? '全部取消' : '全選' }}</button>
            </div>
            <div v-if="preparing" class="py-10 text-center text-sm text-[#6E695F]"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-1" />準備照片與圖卡…</div>
            <div v-else class="grid grid-cols-3 sm:grid-cols-4 gap-2">
              <button v-for="s in specs" :key="s.id" type="button" class="relative rounded-xl overflow-hidden border-2 text-left bg-white"
                :class="selected.has(s.id) ? 'border-[#E6B422]' : 'border-transparent opacity-60'"
                :aria-pressed="selected.has(s.id)" :aria-label="`${s.label}圖卡`" :data-test="`recap-share-card-${s.id}`" @click="toggle(s.id)">
                <img v-if="thumbs[s.id]" :src="thumbs[s.id]" :alt="`${s.label}圖卡預覽`" class="w-full block" :style="{ aspectRatio: `${CARD_SIZES[size].w} / ${CARD_SIZES[size].h}` }" />
                <span class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px]"
                  :class="selected.has(s.id) ? 'bg-[#E6B422] text-[#2E2C29]' : 'bg-black/40 text-white'">
                  <font-awesome-icon :icon="selected.has(s.id) ? 'fa-solid fa-check' : 'fa-solid fa-plus'" />
                </span>
                <span class="block px-2 py-1 text-[11px] font-bold truncate">{{ s.label }}</span>
              </button>
            </div>
          </section>

          <label class="flex items-start gap-2 text-sm">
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
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40"
            :disabled="!chosen.length || preparing || building || sharing" data-test="recap-share-go" @click="go">
            <font-awesome-icon :icon="building || sharing ? 'fa-solid fa-spinner' : canShareFiles ? 'fa-solid fa-share-nodes' : 'fa-solid fa-download'" :spin="building || sharing" class="mr-2" />
            {{ building ? '產生圖卡中…' : canShareFiles ? `分享 ${chosen.length} 張圖卡` : `下載 ${chosen.length} 張圖卡` }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import type { Recap } from '../../utils/recap'
import type { RecapText } from '../../services/recapAi'
import { availableCards, cardFileName, CARD_SIZES, CARD_THEMES, themeOf, type CardSize, type CardSpec } from '../../utils/recapCards'
import { canvasToBlob, COVER_MAP, coverMapKey, loadImage, mapShotKey, renderCard, statsMapBox, type CardData } from './recapCardDraw'
import { renderMapShot, type MapShot } from './recapMapShot'

const props = defineProps<{
  isOpen: boolean
  recap: Recap
  text: RecapText | null
  tripTitle: string
  travelers: string[]
  dateRange: string
  money: (n: number) => string
  myUid: string
}>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const THEME_KEY = 'easy_trip_recap_theme_v1'
const size = ref<CardSize>('post')
const themeId = ref<string>((() => { try { return localStorage.getItem(THEME_KEY) || '' } catch { return '' } })())
const theme = computed(() => themeOf(themeId.value))
watch(themeId, v => { try { localStorage.setItem(THEME_KEY, v) } catch { /* 無痕模式存不了就算了 */ } })
const showOthers = ref(false)
const showMap = ref(true)
/** 封面：'map' 或照片網址；空字串代表用預設（第一張日記照片） */
const coverPick = ref('')
const selected = reactive(new Set<string>())
const thumbs = reactive<Record<string, string>>({})
const images = new Map<string, HTMLImageElement | null>()
const maps = new Map<string, MapShot | null>()
const mapPending = new Map<string, Promise<void>>()
const preparing = ref(false)
const building = ref(false)
const sharing = ref(false)
const error = ref('')
const missingPhotos = ref(0)
/** 已經產生好的檔案（分享要在按下去的當下呼叫，所以先做好） */
let ready: { key: string; files: File[] } | null = null

const specs = computed(() => availableCards(props.recap, props.text, { myUid: props.myUid, showOthers: showOthers.value }))
const chosen = computed(() => specs.value.filter(s => selected.has(s.id)))
const hasOthers = computed(() => props.recap.quotes.some(q => q.uid !== props.myUid) || props.recap.days.some(d => d.entries.some(e => e.uid !== props.myUid)))

const canShareFiles = computed(() => {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
  try {
    return navigator.canShare({ files: [new File([new Blob()], 'a.png', { type: 'image/png' })] })
  } catch {
    return false
  }
})

const cardData = (): CardData => ({
  recap: props.recap, text: props.text, tripTitle: props.tripTitle, travelers: props.travelers,
  dateRange: props.dateRange, money: props.money, myUid: props.myUid, showOthers: showOthers.value, showMap: showMap.value, maps, images, cover: coverPick.value || undefined,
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

async function prepare() {
  preparing.value = true
  error.value = ''
  try {
    const urls = photoUrls().filter(u => !images.has(u))
    if (!coverPick.value && props.recap.cover) coverPick.value = props.recap.cover
    const mapReady = ensureMap()
    const loaded = await Promise.all(urls.map(u => loadImage(u)))
    await mapReady
    urls.forEach((u, i) => images.set(u, loaded[i]))
    missingPhotos.value = [...images.entries()].filter(([u, im]) => !im && !u.startsWith('data:')).length
    if (!selected.size) specs.value.forEach(s => selected.add(s.id))
    drawThumbs()
  } finally {
    preparing.value = false
  }
  scheduleBuild()
}

/** 頁碼照「要分享的那一疊」算；沒勾的卡片預覽時照全部的順序 */
function pageOf(s: CardSpec) {
  const list = chosen.value.length && selected.has(s.id) ? chosen.value : specs.value
  return { page: Math.max(0, list.findIndex(x => x.id === s.id)), total: list.length }
}

/** 數字卡的地圖底圖：每種尺寸＋地圖樣式畫一次，畫好再重畫縮圖 */
function ensureMap(): Promise<void> {
  const jobs: Promise<void>[] = []
  if (showMap.value && specs.value.some(s => s.kind === 'stats')) jobs.push(mapJob(mapShotKey(size.value, theme.value), statsMapBox(size.value)))
  const coverIsMap = coverPick.value === 'map' || (!coverPick.value && !props.recap.cover && showMap.value)
  if (coverIsMap) jobs.push(mapJob(coverMapKey(theme.value), COVER_MAP))
  return Promise.all(jobs).then(() => undefined)
}

function mapJob(key: string, box: { w: number; h: number }): Promise<void> {
  if (maps.has(key)) return Promise.resolve()
  if (!mapPending.has(key)) {
    mapPending.set(key, renderMapShot(props.recap.days.map(d => d.stops), box.w, box.h, theme.value.map).then(shot => {
      maps.set(key, shot)
      mapPending.delete(key)
      if (props.isOpen && !preparing.value) { drawThumbs(); scheduleBuild() }
    }))
  }
  return mapPending.get(key)!
}

function drawThumbs() {
  const d = cardData()
  specs.value.forEach(s => { thumbs[s.id] = renderCard(s, size.value, d, { theme: theme.value, ...pageOf(s), scale: 0.25 }).toDataURL('image/jpeg', 0.8) })
}

const buildKey = () => JSON.stringify([size.value, theme.value.id, showOthers.value, showMap.value, coverPick.value, chosen.value.map(s => s.id), props.text?.updatedAt || ''])

let timer: ReturnType<typeof setTimeout> | null = null
function scheduleBuild() {
  ready = null
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { build().catch(e => { console.warn(e); error.value = '圖卡產生失敗，再試一次' }) }, 300)
}

async function build(): Promise<File[]> {
  const key = buildKey()
  if (ready?.key === key) return ready.files
  building.value = true
  try {
    const d = cardData()
    const files: File[] = []
    const list = chosen.value
    for (const [i, s] of list.entries()) {
      const blob = await canvasToBlob(renderCard(s, size.value, d, { theme: theme.value, page: i, total: list.length }))
      files.push(new File([blob], cardFileName(i, s), { type: 'image/png' }))
    }
    if (buildKey() === key) ready = { key, files }
    return files
  } finally {
    building.value = false
  }
}

watch(() => props.isOpen, open => { if (open) prepare() })
watch([size, themeId, showOthers, showMap, coverPick], () => { if (props.isOpen && !preparing.value) { drawThumbs(); scheduleBuild(); ensureMap() } })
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
  if (canShareFiles.value && navigator.canShare({ files })) {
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
