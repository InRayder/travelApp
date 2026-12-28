<template>
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="share-view">
    <div class="max-w-[640px] mx-auto px-5 pt-1 md:pt-[max(28px,env(safe-area-inset-top))] pb-36">
      <header>
        <div class="text-sm text-[#6E695F]">網站、IG、YouTube、截圖、訂單都可以</div>
        <h1 class="hidden md:block mt-0.5 text-[28px] font-black">放進來</h1>
      </header>

      <!-- 剛加好一筆：畫面已清空，可以接著分享下一筆 -->
      <div v-if="!content && lastSaved" class="mt-4 rounded-2xl bg-[#EEF6EA] border border-[#CFE3C6] px-4 py-3 flex items-center gap-3" data-test="share-last-saved">
        <font-awesome-icon icon="fa-solid fa-check" class="text-[#4F7A3A]" />
        <div class="flex-1 min-w-0 text-sm font-bold text-[#3D5E2D] truncate">{{ lastSaved.text }}</div>
        <button type="button" class="shrink-0 text-sm font-black text-[#3D5E2D] underline underline-offset-2" data-test="share-last-saved-go" @click="goLastSaved">去看看</button>
      </div>

      <LineInbox v-if="!content" @open="setContent" />

      <!-- 沒有分享內容：自己貼上或選圖片（iPhone 用這個） -->
      <section v-if="!content" class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-4" data-test="share-paste">
        <p class="text-sm text-[#6E695F]">複製了 IG、YouTube、網頁連結或截圖，按「貼上」就好；也可以從相簿選圖片。Android 或電腦安裝成 App 後，在其他 App 按「分享」選 Easy Trip 也會到這裡。</p>
        <div class="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            class="h-14 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2 disabled:opacity-50"
            :disabled="pasting"
            data-test="share-paste-clipboard"
            @click="pasteFromClipboard"
          >
            <font-awesome-icon :icon="pasting ? 'fa-solid fa-spinner' : 'fa-solid fa-paste'" :class="{ 'animate-spin': pasting }" />貼上
          </button>
          <label class="h-14 rounded-2xl bg-[#2E2C29] text-white font-black flex items-center justify-center gap-2 cursor-pointer" data-test="share-pick-image">
            <font-awesome-icon icon="fa-solid fa-image" />選擇圖片
            <input type="file" accept="image/*" class="hidden" data-test="share-paste-file" @change="onPickImageGo" />
          </label>
        </div>
        <p v-if="clipboardNote" class="mt-2 text-xs text-[#A05A2C]" data-test="share-clipboard-note">{{ clipboardNote }}</p>
        <textarea
          v-model="pasteText"
          rows="3"
          placeholder="或在這裡貼上／輸入連結、文字"
          class="mt-3 w-full p-3 rounded-xl bg-[#FBF8EF] border border-[#EEE8D8] text-[15px] outline-none focus:border-[#E6B422]"
          data-test="share-paste-text"
          @paste="onPasteEvent"
        ></textarea>
        <div class="mt-2 flex justify-end">
          <button
            type="button"
            class="h-11 px-5 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40"
            :disabled="!pasteText.trim()"
            data-test="share-paste-go"
            @click="usePaste"
          >下一步</button>
        </div>
      </section>

      <!-- 知道要放什麼的，直接選 -->
      <section v-if="!content" class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] px-4 pt-3 pb-1" data-test="share-imports">
        <h2 class="pb-2 text-[15px] font-black">或是選一種</h2>
        <button v-for="i in imports" :key="i.id" type="button" class="w-full min-h-16 py-2 border-t border-[#EEE8D8] flex items-center gap-3 text-left" :data-test="`share-${i.id}`" @click="i.open">
          <span class="w-10 h-10 shrink-0 rounded-xl bg-[#F3ECDA] grid place-items-center"><font-awesome-icon :icon="i.icon" /></span>
          <span class="flex-1 min-w-0"><b class="block text-base">{{ i.label }}</b><span class="block text-[13px] text-[#6E695F]">{{ i.sub }}</span></span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="shrink-0 text-xs text-[#B5A77F]" />
        </button>
      </section>

      <template v-if="content">
        <!-- 分享的內容 -->
        <section class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-3 flex gap-3" data-test="share-content">
          <img v-if="content.image" :src="content.image" alt="分享的圖片" class="w-20 h-20 rounded-xl object-cover shrink-0" />
          <div v-else class="w-12 h-12 rounded-xl bg-[#F3ECD9] text-[#8A6A00] flex items-center justify-center shrink-0">
            <font-awesome-icon :icon="sourceIcon" class="text-xl" />
          </div>
          <div class="flex-1 min-w-0 text-sm">
            <div class="font-bold truncate">{{ content.title || firstLine || content.pageTitle || '分享的內容' }}</div>
            <div v-if="link" class="text-xs text-[#8A6A00] truncate">{{ host }}</div>
            <p v-if="bodyText" class="mt-1 text-xs text-[#6E695F] line-clamp-2">{{ bodyText }}</p>
          </div>
          <button type="button" class="self-start w-9 h-9 rounded-lg text-[#B5A77F] hover:bg-[#F6F3EA] shrink-0" aria-label="重新貼上" @click="restart">
            <font-awesome-icon icon="fa-solid fa-xmark" />
          </button>
        </section>

        <!-- IG 只給網址：請使用者補貼文文字或截圖 -->
        <section v-if="needMore" class="mt-3 rounded-2xl bg-[#FFF6DB] border border-[#F0DA9A] p-4" data-test="share-need-more">
          <p class="text-sm text-[#7A5B00] leading-relaxed">
            IG 分享只給了連結，貼文內容要登入 IG 才看得到，所以抓不到店名。把貼文文字複製貼上，或選一張貼文截圖，就能讀出店名和地點。
          </p>
          <textarea
            v-model="moreText"
            rows="3"
            placeholder="貼上貼文文字（店名、地址、hashtag 都有幫助）"
            class="mt-2 w-full p-3 rounded-xl bg-white border border-[#F0DA9A] text-[15px] outline-none focus:border-[#E6B422]"
            data-test="share-more-text"
          ></textarea>
          <div class="mt-2 flex items-center gap-2">
            <label class="h-10 px-3 rounded-xl bg-white border border-[#F0DA9A] text-sm font-bold flex items-center gap-2 cursor-pointer">
              <font-awesome-icon icon="fa-solid fa-image" />{{ moreImage ? '換一張截圖' : '選截圖' }}
              <input type="file" accept="image/*" class="hidden" data-test="share-more-file" @change="onPickMoreImage" />
            </label>
            <button type="button" class="h-10 px-3 rounded-xl bg-white border border-[#F0DA9A] text-sm font-bold flex items-center gap-2" data-test="share-more-paste" @click="pasteMore">
              <font-awesome-icon icon="fa-solid fa-paste" />貼上
            </button>
            <img v-if="moreImage" :src="moreImage" alt="" class="w-10 h-10 rounded-lg object-cover" />
            <div class="flex-1"></div>
            <button type="button" class="h-10 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!moreText.trim() && !moreImage" data-test="share-more-go" @click="addMore">重新判斷</button>
          </div>
        </section>

        <!-- 要放哪裡 -->
        <div class="mt-5 flex items-center gap-2">
          <h2 class="font-black flex-1">要放哪裡？</h2>
          <span v-if="analyzing" class="text-xs text-[#5B3F7A] flex items-center gap-1.5" data-test="share-analyzing">
            <font-awesome-icon icon="fa-solid fa-spinner" class="animate-spin" />AI 判斷中…
          </span>
          <span v-else-if="guess" class="text-xs text-[#6E695F]" data-test="share-reason">
            <font-awesome-icon v-if="guess.byAi" icon="fa-solid fa-wand-magic-sparkles" class="mr-1 text-[#5B3F7A]" />建議：{{ SHARE_KINDS[guess.kind].label }}（{{ guess.reason }}）
          </span>
        </div>
        <p v-if="aiError" class="mt-1 text-xs text-[#A05A2C]">{{ aiError }}，先用簡單判斷，你也可以自己選。</p>
        <div class="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="要放哪裡">
          <button
            v-for="k in kinds"
            :key="k"
            type="button"
            role="radio"
            :aria-checked="kind === k"
            class="relative rounded-2xl border p-3 text-left transition-colors"
            :class="kind === k ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EEE8D8] hover:bg-[#FFFBEF]'"
            :data-test="`share-kind-${k}`"
            @click="kind = k"
          >
            <span v-if="guess?.kind === k" class="absolute top-2 right-2 h-5 px-1.5 rounded-full bg-[#E6B422] text-[#2E2C29] text-[10px] font-black flex items-center">建議</span>
            <font-awesome-icon :icon="SHARE_KINDS[k].icon" :class="kind === k ? 'text-[#E6B422]' : 'text-[#8A6A00]'" />
            <div class="mt-1 font-bold text-sm">{{ SHARE_KINDS[k].label }}</div>
            <div class="text-[11px] leading-snug" :class="kind === k ? 'text-white/70' : 'text-[#8A8375]'">{{ SHARE_KINDS[k].desc }}</div>
          </button>
        </div>

        <!-- 攻略／行程 -->
        <section v-if="kind === 'guide' || kind === 'itinerary'" class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-4 flex flex-col gap-3" data-test="share-panel-place">
          <label class="text-xs font-bold text-[#8A8375]">名稱
            <input v-model="placeTitle" class="mt-1 w-full h-11 px-3 rounded-xl bg-[#FBF8EF] border border-[#EEE8D8] text-[15px] text-[#33312D] outline-none focus:border-[#E6B422]" data-test="share-place-title" />
          </label>
          <label class="text-xs font-bold text-[#8A8375]">地點
            <input v-model="placeLocation" placeholder="例如：福岡・天神" class="mt-1 w-full h-11 px-3 rounded-xl bg-[#FBF8EF] border border-[#EEE8D8] text-[15px] text-[#33312D] outline-none focus:border-[#E6B422]" />
          </label>
          <p v-if="guess?.place.desc" class="text-sm text-[#5A5348]">{{ guess.place.desc }}</p>
          <button
            type="button"
            class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40"
            :disabled="!placeTitle.trim() || analyzing"
            data-test="share-save-place"
            @click="savePlace"
          >{{ kind === 'guide' ? '加到攻略「想去」' : '選一天加入行程' }}</button>
        </section>

        <!-- 購物清單 -->
        <section v-else-if="kind === 'shopping'" class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-4" data-test="share-panel-shopping">
          <p class="text-xs text-[#8A8375]">會加到清單的「{{ SHOPPING_CATEGORY }}」（沒有會自動建立），附上分享的連結。</p>
          <div v-for="(it, i) in shopItems" :key="i" class="mt-2 flex items-center gap-2">
            <button type="button" role="checkbox" :aria-checked="it.pick" class="w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center text-xs shrink-0" :class="it.pick ? 'bg-[#E6B422] border-[#E6B422] text-white' : 'border-[#C9BF9F] text-transparent'" @click="it.pick = !it.pick">
              <font-awesome-icon icon="fa-solid fa-check" />
            </button>
            <input v-model="it.text" class="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#FBF8EF] border border-[#EEE8D8] text-sm outline-none focus:border-[#E6B422]" :data-test="`share-shop-item-${i}`" />
          </div>
          <button type="button" class="mt-2 h-9 px-2 text-sm font-bold text-[#8A6A00]" data-test="share-shop-add" @click="shopItems.push({ text: '', pick: true })">
            <font-awesome-icon icon="fa-solid fa-plus" class="mr-1 text-xs" />再加一項
          </button>
          <button
            type="button"
            class="mt-2 w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40"
            :disabled="!pickedShop.length || analyzing"
            data-test="share-save-shopping"
            @click="saveShopping"
          >加到購物清單（{{ pickedShop.length }} 項）</button>
        </section>

        <!-- 記帳／翻譯：交給 AI 拍拍 -->
        <section v-else class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-4" data-test="share-panel-snap">
          <p class="text-sm text-[#5A5348]">{{ kind === 'expense' ? 'AI 讀出店名、金額、幣別與類別，確認後存進記帳。' : 'AI 把圖片上的外文翻成中文，附價格與注意事項。' }}</p>
          <button
            type="button"
            class="mt-3 w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2"
            data-test="share-save-snap"
            @click="toSnap"
          >
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />{{ kind === 'expense' ? '讀收據記帳' : '翻譯這張圖' }}
          </button>
        </section>
      </template>
    </div>

    <AddToItineraryModal :isOpen="!!guideToAdd" :guide="guideToAdd" @close="guideToAdd = null" @add="addToDay" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import AddToItineraryModal from '../components/AddToItineraryModal.vue'
import LineInbox from '../components/LineInbox.vue'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { useAiAvailable } from '../composables/useAiAvailable'
import { openListImport } from '../composables/useListImport'
import { openOrderImport } from '../composables/useOrderImport'
import { openAiSnap } from '../composables/useAiSnap'
import { shrinkImageDataUrl } from '../utils/imageResize'
import { toAiError } from '../services/geminiClient'
import { fetchLinkPreview } from '../services/linkPreview'
import type { Guide } from '../stores/types'
import {
  SHARE_KINDS, SHOPPING_CATEGORY, classifyShare, extractUrl, guessShareLocal, guideFromShare,
  shoppingText, sharedFromQuery, takeShareInbox, onlyLink, needsMoreFromUser, type ShareGuess, type ShareKind, type SharedContent
} from '../services/shareInbox'

const route = useRoute()
const router = useRouter()
const store = useTripStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

/** 三種匯入放一起；原本各頁的按鈕也都還在 */
const imports = computed(() => [
  { id: 'order', label: '訂單', sub: 'PDF、行事曆檔、確認信', icon: 'fa-solid fa-file-import', open: () => { if (store.guardEdit()) openOrderImport() } },
  ...(aiAvailable.value ? [{ id: 'guide', label: '攻略', sub: '貼文、影片、網頁', icon: 'fa-solid fa-book-open', open: () => { if (store.guardEdit()) void router.push({ path: '/guides', query: { import: '1' } }) } }] : []),
  { id: 'list', label: 'Google 地圖清單', sub: '放進這趟的備案', icon: 'fa-solid fa-map-location-dot', open: () => { if (store.guardEdit()) openListImport() } },
])

const content = ref<SharedContent | null>(null)
const guess = ref<ShareGuess | null>(null)
const kind = ref<ShareKind>('guide')
const analyzing = ref(false)
const aiError = ref('')
const placeTitle = ref('')
const placeLocation = ref('')
const shopItems = ref<Array<{ text: string; pick: boolean }>>([])
const guideToAdd = ref<(Guide & { title: string }) | null>(null)
const pasteText = ref('')
const loginWall = ref(false)
const moreText = ref('')
const moreImage = ref('')
/** 剛加好的那一筆：畫面清空後留一行提示，可以點過去看 */
const lastSaved = ref<{ text: string; to: RouteLocationRaw } | null>(null)
function goLastSaved() {
  const to = lastSaved.value?.to
  lastSaved.value = null
  if (to) void router.push(to)
}
function done(text: string, to: RouteLocationRaw) {
  notify.add(text, 'success')
  restart()
  lastSaved.value = { text, to }
}
const needMore = computed(() => !!content.value && !analyzing.value && needsMoreFromUser(content.value, loginWall.value))
let controller: AbortController | null = null

const link = computed(() => (content.value ? extractUrl(content.value) : ''))
const host = computed(() => { try { return new URL(link.value).hostname.replace(/^www\./, '') } catch { return link.value } })
const bodyText = computed(() => (content.value?.text || '').replace(/https?:\/\/\S+/g, '').trim())
const firstLine = computed(() => bodyText.value.split('\n')[0]?.slice(0, 40) || '')
const sourceIcon = computed(() => {
  if (/instagram/i.test(link.value)) return 'fa-solid fa-camera-retro'
  if (/youtu/i.test(link.value)) return 'fa-solid fa-circle-play'
  return link.value ? 'fa-solid fa-link' : 'fa-solid fa-align-left'
})
// 收據、翻譯要有圖片和 AI 才能選
const kinds = computed(() => (Object.keys(SHARE_KINDS) as ShareKind[])
  .filter(k => !SHARE_KINDS[k].needsImage || (!!content.value?.image && aiAvailable.value)))
const pickedShop = computed(() => shopItems.value.filter(i => i.pick && i.text.trim()))

function applyGuess(g: ShareGuess) {
  guess.value = g
  kind.value = kinds.value.includes(g.kind) ? g.kind : 'guide'
  placeTitle.value = g.place.title
  placeLocation.value = g.place.location
  shopItems.value = g.shopping.length
    ? g.shopping.map(s => ({ text: shoppingText(s), pick: true }))
    : [{ text: g.place.title, pick: !!g.place.title }]
}

async function analyze() {
  if (!content.value) return
  aiError.value = ''
  applyGuess(guessShareLocal(content.value))
  controller?.abort()
  controller = new AbortController()
  analyzing.value = true
  try {
    // 只有網址（IG、YouTube 常這樣）：先讀網頁標題與說明
    const url = link.value
    if (url && onlyLink(content.value) && !content.value.pageTitle && !content.value.pageDescription) {
      const p = await fetchLinkPreview(url, controller.signal)
      if (p) {
        loginWall.value = p.loginWall
        if (p.title || p.description) {
          content.value = { ...content.value, pageTitle: p.title, pageDescription: p.description }
          applyGuess(guessShareLocal(content.value))
        }
      }
    }
    if (!aiAvailable.value) return
    const g = await classifyShare(content.value, { config: store.settings.aiSettings || null, place: store.destination.placeEn || store.destination.country, signal: controller.signal })
    applyGuess(g)
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') aiError.value = err.message
  } finally {
    analyzing.value = false
  }
}

async function onPickMoreImage(e: globalThis.Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) moreImage.value = await readFile(file)
}
async function addMore() {
  if (!content.value) return
  const c = content.value
  const text = [c.text, moreText.value.trim()].filter(Boolean).join('\n')
  moreText.value = ''
  const img = moreImage.value
  moreImage.value = ''
  await setContent({ ...c, text, image: img || c.image })
}

function restart() {
  controller?.abort()
  content.value = null
  guess.value = null
  loginWall.value = false
  pasteText.value = ''
  moreText.value = ''
  moreImage.value = ''
  aiError.value = ''
  clipboardNote.value = ''
  placeTitle.value = ''
  placeLocation.value = ''
  shopItems.value = []
  guideToAdd.value = null
}

async function setContent(c: SharedContent) {
  if (c.image) c = { ...c, image: await shrinkImageDataUrl(c.image, 1600, 0.82, 0).catch(() => c.image) }
  lastSaved.value = null
  content.value = c
  void analyze()
}

const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = () => reject(r.error)
  r.readAsDataURL(file)
})
/** 選了圖片就直接開始判斷 */
async function onPickImageGo(e: globalThis.Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await setContent({ title: '', text: pasteText.value.trim(), url: '', image: await readFile(file) })
}
function usePaste() {
  const text = pasteText.value.trim()
  void setContent({ title: '', text, url: '', image: '' })
}

/** 讀剪貼簿：先試圖片＋文字（clipboard.read），不支援再讀文字；都不行就請使用者長按貼上 */
async function readClipboard(): Promise<{ text: string; image: string } | null> {
  const cb = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
  if (!cb) return null
  try {
    if (cb.read) {
      const items = await cb.read()
      let text = ''
      let image = ''
      for (const item of items) {
        const imgType = item.types.find(t => t.startsWith('image/'))
        if (imgType && !image) image = await readFile(new File([await item.getType(imgType)], 'clip', { type: imgType }))
        if (item.types.includes('text/plain') && !text) text = await (await item.getType('text/plain')).text()
      }
      return { text: text.trim(), image }
    }
  } catch {
    // 有些瀏覽器只允許 readText
  }
  try {
    return cb.readText ? { text: (await cb.readText()).trim(), image: '' } : null
  } catch {
    return null
  }
}

const pasting = ref(false)
const clipboardNote = ref('')
async function pasteFromClipboard() {
  clipboardNote.value = ''
  pasting.value = true
  try {
    const clip = await readClipboard()
    if (!clip) { clipboardNote.value = '這個瀏覽器不讓 App 直接讀剪貼簿，請在下面的框框長按，選「貼上」。'; return }
    if (!clip.text && !clip.image) { clipboardNote.value = '剪貼簿是空的。先在 IG、YouTube 按「複製連結」或截圖複製，再回來按貼上。'; return }
    await setContent({ title: '', text: clip.text, url: '', image: clip.image })
  } finally {
    pasting.value = false
  }
}
/** 在框框裡貼上圖片（例如電腦 Ctrl+V 截圖）也直接收 */
async function onPasteEvent(e: ClipboardEvent) {
  const file = Array.from(e.clipboardData?.files || []).find(f => f.type.startsWith('image/'))
  if (!file) return
  e.preventDefault()
  await setContent({ title: '', text: pasteText.value.trim(), url: '', image: await readFile(file) })
}
async function pasteMore() {
  const clip = await readClipboard()
  if (!clip) return
  if (clip.text) moreText.value = [moreText.value, clip.text].filter(Boolean).join('\n')
  if (clip.image) moreImage.value = clip.image
}

function uniqueGuideTitle(title: string) {
  let t = title.trim()
  let n = 2
  while (store.attractionGuides[t]) t = `${title.trim()}（${n++}）`
  return t
}

function savePlace() {
  if (!content.value || !guess.value) return
  if (!store.guardEdit()) return
  const g = guideFromShare(content.value, { ...guess.value, place: { ...guess.value.place, location: placeLocation.value.trim() } })
  const title = uniqueGuideTitle(placeTitle.value)
  store.updateGuide(title, g)
  if (kind.value === 'guide') {
    done(`已加到攻略「想去」：${title}`, '/guides')
  } else {
    guideToAdd.value = { ...g, title }
  }
}

function addToDay({ dayIndex, time }: { dayIndex: number; time: string }) {
  const g = guideToAdd.value
  if (!g) return
  store.addEvent(dayIndex, {
    id: crypto.randomUUID(),
    title: g.title,
    location: g.location.name,
    category: 'fun',
    time: time || '09:00',
    cost: 0,
    notes: g.desc,
    linkedGuide: g.title
  } as any)
  const { title, ...guide } = g
  store.updateGuide(title, { ...guide, status: 'planned' })
  guideToAdd.value = null
  done(`已加入第 ${dayIndex + 1} 天的行程：${g.title}`, '/')
}

function saveShopping() {
  const added = store.addShoppingItems(pickedShop.value.map(i => ({ text: i.text, link: link.value || undefined })), SHOPPING_CATEGORY)
  if (!added && !store.canEditTrip) return
  const cat = store.checklists.find(c => c.name === SHOPPING_CATEGORY)
  done(added ? `已加到「${SHOPPING_CATEGORY}」${added} 項` : '這些都已經在購物清單裡了', cat ? { path: '/checklist', query: { cat: cat.id } } : '/checklist')
}

function toSnap() {
  if (!content.value?.image) return
  if (kind.value === 'expense' && !store.guardExpense()) return
  openAiSnap(kind.value === 'expense' ? 'receipt' : 'menu', content.value.image)
}

onMounted(async () => {
  let c: SharedContent | null = null
  if (route.query.inbox) c = await takeShareInbox().catch(() => null)
  if (!c) c = sharedFromQuery(route.query as Record<string, unknown>)
  if (route.query.inbox || route.query.title || route.query.text || route.query.url) void router.replace({ query: {} })
  // PDF、行事曆檔：交給「匯入訂單」
  if (c?.file) openOrderImport(c.file)
  else if (c) await setContent(c)
})

// AI 晚一點才開通（登入狀態載入完）時補判斷一次
watch(aiAvailable, ok => { if (ok && content.value && !guess.value?.byAi && !analyzing.value) void analyze() })
</script>
