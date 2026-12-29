<template>
  <!-- 旅行手札：一趟一本，自己貼照片、寫字、蓋章的手帳 -->
  <div ref="rootEl" class="jv h-full" :class="{ 'is-reading': ui?.reading }" data-test="journal-view">
    <header class="jv-head">
      <button type="button" class="jv-ic" aria-label="返回" data-test="journal-back" @click="back"><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
      <h1 class="flex-1 min-w-0 truncate text-[17px] font-black max-[359px]:invisible" :class="{ 'max-[479px]:invisible': cloudNote }">{{ store.title || '我的旅行' }}</h1>
      <button v-if="desk && cloudNote" type="button" class="jv-ic" :aria-label="cloudNote.text" data-test="journal-cloud" :data-state="journalBackup.state" @click="tellCloud"><font-awesome-icon :icon="cloudNote.icon" :spin="journalBackup.state === 'busy'" /></button>
      <template v-if="desk && ui">
        <template v-if="!ui.reading">
          <button type="button" class="jv-ic" aria-label="復原" :disabled="!ui.canUndo" data-test="journal-undo" @click="desk.undo()"><font-awesome-icon icon="fa-solid fa-rotate-left" /></button>
          <button type="button" class="jv-ic" aria-label="重做" :disabled="!ui.canRedo" data-test="journal-redo" @click="desk.redo()"><font-awesome-icon icon="fa-solid fa-rotate-right" /></button>
          <button type="button" class="jv-ic" aria-label="鎖定版面，放大和移動視角" :aria-pressed="ui.locked" data-test="journal-lock" @click="desk.lock(!ui.locked)"><font-awesome-icon :icon="ui.locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'" /></button>
          <button type="button" class="jv-ic" aria-label="圖層" :aria-pressed="ui.tool === 'layer'" data-test="journal-layers" @click="toggleLayers"><font-awesome-icon icon="fa-solid fa-layer-group" /></button>
        </template>
        <button v-else type="button" class="jv-save" :disabled="exporting" data-test="journal-export" @click="exportPage"><font-awesome-icon :icon="exporting ? 'fa-solid fa-spinner' : 'fa-solid fa-download'" :spin="exporting" class="mr-1.5" />{{ exporting ? '畫圖中…' : '存成圖片' }}</button>
        <button type="button" class="jv-view" :aria-pressed="ui.reading" data-test="journal-read" @click="desk.read(!ui.reading)">{{ ui.reading ? '繼續編輯' : '看成品' }}</button>
      </template>
    </header>

    <div ref="deskEl" class="jn-desk jv-desk" :class="deskClass" data-test="journal-desk">
      <div v-if="error" class="jn-ui absolute inset-0 flex items-center justify-center p-6 text-center text-white" role="alert">{{ error }}</div>
      <div v-else-if="!desk" class="absolute inset-0 flex items-center justify-center text-white/80" role="status">{{ fetching ? '從雲端拿手札…' : '打開手札…' }}</div>
      <template v-if="desk && ui">
        <div class="jn-ui absolute left-3 top-3 z-20"><ScopeMark kind="me" /></div>
        <div class="jv-tip" :class="{ on: ui.tip }" role="status" data-test="journal-tip">{{ ui.tip }}</div>
        <div v-if="zoomed" class="jv-zoom jn-ui" data-test="journal-zoom">
          <button type="button" aria-label="縮小" @click="desk.zoomTo(ui.zoom / 1.5 < 1.1 ? 1 : ui.zoom / 1.5)"><font-awesome-icon icon="fa-solid fa-minus" /></button>
          <output>{{ Math.round(ui.zoom * 100) }}%</output>
          <button type="button" aria-label="放大" @click="desk.zoomTo(ui.zoom * 1.5)"><font-awesome-icon icon="fa-solid fa-plus" /></button>
          <button type="button" @click="desk.zoomTo(1)">整頁</button>
        </div>
        <div v-else ref="tabsEl" class="jv-pages no-scrollbar" role="group" aria-label="頁">
          <button v-for="(p, n) in pageTabs" :key="p.id" type="button" class="jn-ui" :aria-pressed="n === ui.cur" data-test="journal-page" @click="desk.turn(n)">{{ p.name || `第 ${n} 頁` }}</button>
          <button v-if="!ui.reading" type="button" class="jn-ui" aria-label="在這頁後面加一頁" data-test="journal-add-page" @click="desk.addPage()"><font-awesome-icon icon="fa-solid fa-plus" /></button>
        </div>
        <div class="jv-sides jn-ui" role="group" aria-label="看哪一頁">
          <button type="button" aria-label="左頁" :disabled="!ui.cur" :aria-pressed="!ui.two && ui.cur % 2 === 1" data-test="journal-side-left" @click="desk.side(true)"><i class="l"></i></button>
          <button type="button" aria-label="右頁" :disabled="!hasRight" :aria-pressed="!ui.two && ui.cur % 2 === 0" data-test="journal-side-right" @click="desk.side(false)"><i class="r"></i></button>
          <button v-if="!zoomed" type="button" aria-label="兩頁一起看" :aria-pressed="ui.two" data-test="journal-side-both" @click="desk.setSpread('two')"><i class="l r"></i></button>
        </div>
      </template>
    </div>

    <JournalPanel v-if="desk && ui && !ui.reading" v-model:showAll="showAll" class="jv-panel" :desk="desk" :fileUrl="fileUrl" :mats="mats" :tripRoute="tripRoute" :stamps="stamps" :stickers="stickers" :whole="dayIndex < 0"
      :fresh="fresh" :dots="dots" :armed="armed" :busy="busy" :hasFuture="hasFuture" :missing="missing.length"
      @files="addFiles" @photo="addDiaryPhoto" @stamp="armStamp" @makeStamp="making = true" @auto="autoPage" @fillDays="fillDays" />
    <StampMakerModal :isOpen="making" @close="making = false" @saved="onStampMade" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import '@fontsource/iansui/400.css'
import '@fontsource/huninn/400.css'
import '@fontsource/lxgw-wenkai-tc/400.css'
import '../components/journal/journal.css'
import JournalPanel from '../components/journal/JournalPanel.vue'
import StampMakerModal from '../components/passport/StampMakerModal.vue'
import { JournalDesk, type JournalTool } from '../components/journal/desk'
import { photoFromFile, photoFromUrl, stampFile, type PhotoFile } from '../components/journal/journalFiles'
import { pageImage } from '../components/journal/journalExport'
import { hasJournal, hasLocalJournal, holdJournal, journalBackup, loadJournal, markSeen, pullJournal, pushJournal, saveBook, saveJournalFile, seenMaterials } from '../services/journal'
import { recheckCollection } from '../services/collection'
import { loadStamps, stampBox, type Stamp } from '../services/stampBox'
import { useJournalId } from '../composables/useJournalId'
import { useJournalMaterials } from '../composables/useJournalMaterials'
import { useStampTrips } from '../composables/useStampTrips'
import { tripOfStamp } from '../utils/stampGroups'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { autoLayout, isDark, MAX_PAGES, newBook, refreshDays, tripPoints, type ItemOf, type JournalBook, type JournalDraft, type JournalPage, type Material } from '../utils/journal'
import { localIsoDate, dayIsoDate } from '../utils/today'

const store = useTripStore(), auth = useAuthStore(), notify = useNotificationStore(), router = useRouter()
const rootEl = ref<HTMLElement | null>(null), deskEl = ref<HTMLElement | null>(null), tabsEl = ref<HTMLElement | null>(null)
const desk = shallowRef<JournalDesk | null>(null)
const ui = computed(() => desk.value?.ui ?? null)
const error = ref(''), busy = ref(false), making = ref(false), exporting = ref(false), armed = ref(''), showAll = ref(false)
const files = new Map<string, string>()
const fileUrl = (id: string) => files.get(id) || ''
const { materials, dayOfPage, keys, stickers, badgeKeys } = useJournalMaterials()

const deskClass = computed(() => ({
  'jn-draw': ui.value?.tool === 'pen' && !ui.value.locked && !ui.value.reading, 'jn-arm': !!ui.value?.arm,
  'jn-view-only': ui.value?.locked || ui.value?.reading, 'jn-reading': ui.value?.reading,
}))

// ---- 打開、存檔 ----
const journal = useJournalId()
/** 打開的這本的手札代號 */
let tripId = '', latest: JournalBook | null = null, saving: Promise<void> | null = null, closed = false
/** 一次只存一份，途中又改了就接著存最新的 */
function save(book: JournalBook) {
  latest = book
  saving ||= (async () => {
    try {
      while (latest) { const b = latest; latest = null; await saveBook(b) }
      backupSoon()
    } catch (e) {
      notify.add((e as Error).message, 'error')
    } finally { saving = null }
  })()
}
// ---- 備份到自己的雲端：停手幾秒後送，離開或切到別的 App 時馬上送 ----
let backupTimer: ReturnType<typeof setTimeout> | undefined
const backupNow = () => { clearTimeout(backupTimer); backupTimer = undefined; if (tripId && !store.tour) void pushJournal(tripId) }
function backupSoon() {
  if (closed) return
  if (journalBackup.state === 'ok') journalBackup.state = 'busy'
  clearTimeout(backupTimer)
  backupTimer = setTimeout(backupNow, 4000)
}
const onHide = () => { if (document.hidden && backupTimer) backupNow() }
const onOnline = () => { if (journalBackup.state === 'wait') backupNow() }
document.addEventListener('visibilitychange', onHide)
window.addEventListener('online', onOnline)
const cloudNote = computed(() => ({
  off: null,
  busy: { icon: 'fa-solid fa-rotate', text: '備份中，只有你看得到' },
  ok: { icon: 'fa-solid fa-cloud', text: '備份好了，換裝置登入也看得到' },
  wait: { icon: 'fa-solid fa-cloud-arrow-up', text: '先存在這台裝置，稍後會再備份' },
  full: { icon: 'fa-solid fa-triangle-exclamation', text: '照片太多或太大，有幾張只存在這台裝置' },
}[journalBackup.state]))
const tellCloud = () => { if (cloudNote.value) desk.value?.tip(cloudNote.value.text, 2600); if (journalBackup.state === 'wait') backupNow() }

const fetching = ref(false)
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
/** 打開前先拿別台裝置改過的。等太久就先用這台裝置的，這次不再動它 */
async function fetchFirst(id: string) {
  let open = false, got = false
  const local = await hasLocalJournal(id).catch(() => false)
  void hasJournal(id).then(has => { if (!open) fetching.value = has }, () => {})
  const pull = pullJournal(id, () => !open && id === tripId && !closed, (f, data) => {
    if (!open || id !== tripId) return
    // 照片比較晚到：補進已經打開的手札
    files.set(f, data)
    desk.value?.page.items.forEach(i => { if ('file' in i && i.file === f) desk.value?.redraw(i) })
  }).then(v => { if (!open) got = v }, e => console.warn('[journal] 先用這台裝置的手札', e))
  await Promise.race([pull, wait(navigator.onLine === false ? 0 : local ? 5000 : 20_000)])
  open = true
  fetching.value = false
  return got
}
async function open() {
  desk.value?.destroy()
  desk.value = null
  files.clear()
  error.value = ''
  tripId = journal.value
  const id = tripId
  holdJournal(id)
  journalBackup.state = 'off'
  if (!id) {
    if (auth.ready) error.value = '登入之後才能打開這趟的手札。'
    return
  }
  try {
    const pulled = !store.tour && await fetchFirst(id)
    if (closed || id !== tripId) return
    const [got] = await Promise.all([loadJournal(id), loadStamps()])
    if (closed || id !== tripId || !deskEl.value) return
    got.files.forEach((v, k) => files.set(k, v))
    const book = refreshDays(got.book || newBook(id, store), store), today = book.pages.findIndex(p => p.date === localIsoDate(new Date()))
    // 第一次打開時每樣都是新的，不用標；之後多出來的才標
    // 導覽中只是看看，不幫忙存一本
    if ((!got.book || pulled) && !store.tour) markSeen(id, keys.value)
    if (!got.book && !store.tour) save(book)
    before.value = got.book || !store.tour ? seenMaterials(id) : new Set(keys.value)
    seen.clear()
    // 旅途中直接翻到今天那一頁
    desk.value = new JournalDesk(deskEl.value, book, got.book && today > 0 ? today : 0, { fileUrl, save, blocked: () => making.value })
    void document.fonts?.ready.then(() => desk.value?.layout())
    backupNow()
  } catch (e) {
    console.warn('[journal] 打不開', e)
    error.value = '手札打不開。用無痕視窗的話，換成一般視窗再試一次。'
  }
}
// 編手札時兩指、觸控板縮放只放大紙，不要把整個網頁放大（離開手札就恢復）
const stay = (e: globalThis.Event) => { if (e.type !== 'wheel' || (e as WheelEvent).ctrlKey) e.preventDefault() }
const HOLD = ['wheel', 'gesturestart', 'gesturechange'] as const
onMounted(() => { HOLD.forEach(t => rootEl.value?.addEventListener(t, stay, { passive: false })); void open() })
watch([journal, () => auth.ready], ([id]) => { if (!id || id !== tripId) void open() })
// 導覽停在這一頁就結束：重新打開，變回一般的手札
watch(() => store.tour, t => { if (!t) void open() })
onBeforeUnmount(() => {
  closed = true
  desk.value?.commit()
  desk.value?.destroy()
  // 存好之後，看看是不是每一頁都貼了東西（圖鑑的「手札完成」）
  clearTimeout(backupTimer)
  document.removeEventListener('visibilitychange', onHide)
  window.removeEventListener('online', onOnline)
  const id = tripId
  void Promise.resolve(saving).then(() => { holdJournal(''); if (!store.tour) void pushJournal(id); return recheckCollection() })
})
const back = () => (window.history.state?.back ? router.back() : router.push('/today'))

// ---- 頁 ----
const zoomed = computed(() => !!ui.value && (ui.value.locked || ui.value.zoom > 1.01))
/** 右頁有沒有東西可以看；封面自己就是右頁 */
const hasRight = computed(() => !!ui.value && Math.ceil(ui.value.cur / 2) * 2 < pageTabs.value.length)
const pageTabs = computed(() => { void ui.value?.rev; void ui.value?.cur; return desk.value?.pages.map(p => ({ id: p.id, name: p.name })) || [] })
watch([() => ui.value?.cur, tabsEl], async () => {
  await nextTick()
  const b = tabsEl.value?.children[ui.value?.cur ?? 0] as HTMLElement | undefined
  if (b) tabsEl.value!.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - tabsEl.value!.clientWidth / 2
}, { immediate: true })
const page = computed<JournalPage | null>(() => { void ui.value?.rev; void ui.value?.cur; const p = desk.value?.page; return p ? { ...p } : null })
/** 行程有、手札沒有的日期 */
const missing = computed(() => {
  void ui.value?.rev
  const have = new Set(desk.value?.pages.map(p => p.date).filter(Boolean))
  return have.size || store.startDate ? store.days.map((_, i) => dayIsoDate(store.startDate, i)).filter(d => d && !have.has(d)) : []
})
function fillDays() {
  const d = desk.value
  if (!d) return
  const fresh = newBook(tripId, store).pages.filter(p => p.date && missing.value.includes(p.date))
  d.insertPages(fresh.slice(0, MAX_PAGES - d.pages.length))
}

// ---- 素材 ----
const dayIndex = computed(() => (page.value ? dayOfPage(page.value, ui.value!.cur) : -1))
const mats = computed(() => materials(dayIndex.value, showAll.value))
const size = (m: ReturnType<typeof materials>) => m.places.length + m.tickets.length + m.routes.length
const hasFuture = computed(() => showAll.value || size(materials(dayIndex.value, true)) > size(materials(dayIndex.value)))
const tripRoute = computed<Material | null>(() => {
  const pts = tripPoints(store.days)
  return pts.length ? { key: '', label: '整趟路線', draft: { t: 'map', name: '整趟路線', pts, look: 'paper' } } : null
})
const before = ref(new Set<string>()), seen = reactive(new Set<string>())
const fresh = (key: string) => !!key && !before.value.has(key) && keys.value.includes(key)
const ofTool = computed<Partial<Record<JournalTool, string[]>>>(() => {
  const m = mats.value, k = (l: { key: string }[]) => l.map(x => x.key)
  return { photo: k(m.photos), text: [...k(m.notes), ...k(m.places)], map: k(m.routes), icon: [...k(m.tickets), ...badgeKeys.value] }
})
const dots = computed(() => new Set((Object.keys(ofTool.value) as JournalTool[]).filter(t => ofTool.value[t]!.some(k => fresh(k) && !seen.has(k)))))
// 打開那個分頁就算看過了
watch([() => ui.value?.tool, ofTool], () => {
  const got = ui.value && !ui.value.reading && ofTool.value[ui.value.tool]?.filter(k => keys.value.includes(k))
  if (!got || !got.length || store.tour) return
  got.forEach(k => seen.add(k))
  markSeen(tripId, got)
}, { immediate: true })

// ---- 加東西 ----
async function keep(f: { id: string; data: string }) {
  if (files.has(f.id)) return
  await saveJournalFile(tripId, f.id, f.data)
  files.set(f.id, f.data)
}
const photoDraft = (f: PhotoFile): JournalDraft => ({ t: 'photo', file: f.id, cap: '', frame: 'pola', ...(f.tall ? { tall: true } : {}), r: -3 })
/** 做事途中先擋住按鈕，失敗就說一聲 */
async function work(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try { await fn() } catch (e) { notify.add((e as Error).message || '沒有成功，再試一次', 'error') } finally { busy.value = false }
}
const addFiles = (list: File[]) => work(async () => {
  let bad = 0
  for (const file of list) {
    const f = await photoFromFile(file).catch(() => null)
    if (!f) { bad++; continue }
    await keep(f)
    desk.value?.add(photoDraft(f))
  }
  if (bad) notify.add(`${bad} 張打不開，換成 JPG 或 PNG 再試`, 'error')
})
const addDiaryPhoto = (url: string) => work(async () => {
  const f = await photoFromUrl(url)
  await keep(f)
  desk.value?.add(photoDraft(f))
})

// ---- 印章 ----
const { trips } = useStampTrips()
const ofTrip = (s: Stamp) => tripOfStamp(s, trips.value, store.id)?.id === store.id
/** 這一趟的排前面 */
const stamps = computed(() => [...stampBox.list.filter(ofTrip), ...stampBox.list.filter(s => !ofTrip(s))])
async function stampDraft(s: Stamp): Promise<ItemOf<'stamp'>> {
  const f = await stampFile(s)
  await keep(f)
  return { t: 'stamp', file: f.id, name: s.name, ink: s.ink } as ItemOf<'stamp'>
}
async function armStamp(s: Stamp) {
  if (armed.value === s.id) { desk.value?.arm(null); return }
  await work(async () => {
    const d = await stampDraft(s)
    desk.value?.arm(d)
    armed.value = s.id
  })
}
watch(() => ui.value?.arm, a => { if (!a) armed.value = '' })
function onStampMade(s: Stamp) {
  desk.value?.setTool('stamp')
  void armStamp(s)
}

// ---- 自動排一頁 ----
const autoPage = () => work(async () => {
  const d = desk.value, p = page.value
  if (!d || !p) return
  const m = mats.value, photos: PhotoFile[] = []
  for (const src of m.photos.slice(0, 3)) {
    const f = await photoFromUrl(src.url).catch(() => null)
    if (f) { await keep(f); photos.push(f) }
  }
  const mine = stampBox.list.find(s => p.date && s.date === p.date && ofTrip(s))
  if (desk.value !== d || d.page.id !== p.id) return
  d.setItems(autoLayout({ title: p.name, dark: isDark(p.paper), materials: m, photos: photos.map(f => ({ file: f.id, tall: f.tall })), stamps: mine ? [await stampDraft(mine)] : [] }))
  d.tip(size(m) + photos.length + m.notes.length ? '排好了，不喜歡按復原' : '這天還沒有素材，先放標題', 2600)
})

// ---- 看成品、存圖片 ----
function toggleLayers() {
  const d = desk.value
  if (!d) return
  const i = d.selected
  d.setTool(d.ui.tool === 'layer' ? 'photo' : 'layer')
  if (d.ui.tool !== 'layer' && i) d.pick(i.id)
}
async function exportPage() {
  const d = desk.value
  if (!d || exporting.value) return
  exporting.value = true
  try {
    d.finishFlip()
    const blob = await pageImage(d.page, fileUrl), name = `${store.title || '旅行'}-${d.page.name || d.ui.cur}`.replace(/[\\/:*?"<>|]/g, '-')
    const file = new File([blob], `${name}.png`, { type: 'image/png' })
    // 手機用分享視窗存到相簿；電腦直接下載
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  } catch (e) {
    console.warn('[journal] 存圖片失敗', e)
    notify.add('圖片存不起來，再試一次', 'error')
  } finally { exporting.value = false }
}
</script>

<style scoped>
.jv { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); background: #1F5748; color: #2E2C29; }
.jv { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: pan-x pan-y; }
.jv :deep(:is(input, textarea)) { user-select: text; -webkit-user-select: text; }
.jv-head { grid-row: 1; grid-column: 1; display: flex; align-items: center; padding: max(8px, env(safe-area-inset-top)) 12px 8px 4px; color: #fff; }
.jv-ic { width: 44px; height: 44px; flex: none; border-radius: 12px; font-size: 17px; }
.jv-ic:disabled { opacity: .35; }
.jv-ic[aria-pressed='true'] { background: #fff; color: #2E2C29; }
.jv-view, .jv-save { height: 44px; flex: none; margin-left: 8px; padding: 0 14px; border-radius: 12px; font-size: 15px; font-weight: 700; white-space: nowrap; background: #E6B422; color: #2E2C29; }
.jv-save { background: #17463A; color: #fff; }
.jv-save:disabled { opacity: .7; }
.jv-head button:focus-visible, .jv-desk button:focus-visible { outline: 3px solid #E6B422; outline-offset: 2px; }
.jv-desk { grid-row: 2; grid-column: 1; }
.jv-tip { position: absolute; left: 50%; top: 10px; transform: translateX(-50%); max-width: calc(100% - 24px); padding: 7px 16px; border-radius: 20px; background: #2E2C29; color: #fff; font-size: 15px; pointer-events: none; opacity: 0; transition: opacity .2s; text-align: center; width: max-content; }
.jv-tip.on { opacity: 1; }
.jv-pages { position: absolute; left: 0; right: 138px; bottom: 2px; padding: 6px 10px; display: flex; justify-content: safe center; gap: 6px; overflow-x: auto; touch-action: pan-x; pointer-events: none; }
.jv-pages button { flex: none; pointer-events: auto; min-height: 40px; padding: 0 13px; border-radius: 20px; font-size: 14px; white-space: nowrap; background: #17463AE6; color: #fff; }
.jv-pages [aria-pressed='true'] { background: #fff; color: #2E2C29; font-weight: 700; }
.jv-sides { position: absolute; right: 6px; bottom: 7px; display: flex; padding: 0 2px; border-radius: 22px; background: #17463A; box-shadow: 0 2px 8px #0004; }
.jv-sides button { width: 42px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 22px; }
.jv-sides button:disabled { opacity: .35; }
.jv-sides [aria-pressed='true'] { background: #fff; color: #17463A; }
.jv-sides button:not([aria-pressed='true']) { color: #fff; }
/* 一本小書，亮的那一半就是看的那一頁 */
.jv-sides i { width: 24px; height: 17px; border: 2px solid currentColor; border-radius: 3px; background: linear-gradient(currentColor, currentColor) center / 2px 100% no-repeat; }
.jv-sides i.l { background: linear-gradient(currentColor, currentColor) left / 50% 100% no-repeat; }
.jv-sides i.r { background: linear-gradient(currentColor, currentColor) right / 50% 100% no-repeat; }
.jv-sides i.l.r { background: linear-gradient(currentColor, currentColor) left / calc(50% - 1px) 100% no-repeat, linear-gradient(currentColor, currentColor) right / calc(50% - 1px) 100% no-repeat; }
.jv-zoom { position: absolute; left: 50%; bottom: 7px; transform: translateX(-50%); display: flex; align-items: center; gap: 2px; padding: 2px 4px; border-radius: 24px; background: #fff; box-shadow: 0 3px 10px #0005; }
.jv-zoom button { min-width: 44px; height: 44px; padding: 0 10px; font-size: 15px; }
.jv-zoom output { min-width: 52px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums; }
@media (min-width: 900px) {
  .jv { grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 340px; }
  .jv.is-reading { grid-template-columns: minmax(0, 1fr); }
  .jv-panel { grid-row: 1 / 3; grid-column: 2; }
}
/* 手機：放大的按鈕靠左，讓位給左右頁 */
@media (max-width: 599px) {
  .jv-zoom { left: 6px; transform: none; }
}
@media (min-width: 1280px) { .jv:not(.is-reading) { grid-template-columns: minmax(0, 1fr) 392px; } }
</style>
