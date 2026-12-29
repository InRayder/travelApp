<template>
  <div class="no-print flex-1 min-h-0 overflow-y-auto" data-test="pocket-book" ref="scroller">
    <MadeDrafts :pages="book.made" :out="nameOf(pages[place])" :inBook="pages" @take="take" @drop="drop" />
    <div class="max-w-[1240px] mx-auto px-4 md:px-8 pb-36 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
      <!-- 書 -->
      <section class="lg:col-start-2 lg:row-span-3 rounded-[20px] bg-[#2F5D50] text-white p-3 pt-4 md:p-6" data-tour="book">
        <div ref="stage" class="flex justify-center touch-pan-y select-none" data-test="book-stage" @pointerdown="x0 = $event.clientX" @pointerup="swipe" @pointercancel="x0 = null">
          <FitBox v-for="(n, i) in open" :key="n" :w="PAGE_W" :h="PAGE_H" :scale="pageScale" :class="{ spine: i }"><PocketPage :page="pageAt(n)" :who="who" :no="numberOf(n)" :volume="volumeName(Math.floor(n / 8))" :qr="qr" /></FitBox>
        </div>
        <div class="mt-3 flex items-center justify-center gap-3">
          <button type="button" class="turn" :disabled="at === 0" aria-label="上一頁" data-test="book-prev" @click="turn(-1)"><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
          <span class="min-w-[9em] text-center" data-test="book-where">{{ where }}</span>
          <button type="button" class="turn" :disabled="at === last" aria-label="下一頁" data-test="book-next" @click="turn(1)"><font-awesome-icon icon="fa-solid fa-chevron-right" /></button>
        </div>
        <div class="mt-3 grid grid-cols-4 sm:grid-cols-8 gap-1">
          <button v-for="n in last + 1" :key="n" type="button" class="min-h-11 px-1 rounded-lg text-[13px] leading-tight" :class="n - 1 === at ? 'bg-[#E6B422] text-[#2E2C29] font-bold' : 'bg-white/15'" :aria-pressed="n - 1 === at" :data-test="`book-go-${n - 1}`" @click="at = n - 1">{{ nameAt(n - 1) }}</button>
        </div>
      </section>

      <!-- 誰的、印 -->
      <section class="lg:col-start-1 lg:row-start-1">
        <h2 class="text-lg font-black">這本是誰的</h2>
        <div class="mt-2 grid grid-cols-3 gap-2">
          <button v-for="(p, i) in book.people" :key="p.id" type="button" class="person min-w-0 pt-2 pb-1.5 px-1 rounded-2xl border-2 text-sm font-bold" :class="i === who ? 'border-[#E6B422] bg-[#FBF3DA]' : 'border-[#ECE5D3] bg-white'" :aria-pressed="i === who" :data-test="`book-who-${i}`" @click="who = i"><span v-html="faces[i]"></span><span class="block truncate">{{ p.name }}</span></button>
        </div>
        <p class="mt-2 text-sm text-[#6E695F]">{{ book.people.length > 1 ? '一人一本。封面、賓果的格子和祕密任務，每個人都不一樣。' : '加了旅伴，就能一人印一本不一樣的。' }}</p>
        <button type="button" class="mt-3 w-full min-h-14 px-3 py-2 rounded-2xl bg-[#E6B422] font-black text-[17px]" data-test="book-print" @click="print([who])"><font-awesome-icon icon="fa-solid fa-print" class="mr-2" />印{{ book.people.length > 1 ? `${book.people[who]?.name}的` : '' }}這本</button>
        <button v-if="book.people.length > 1" type="button" class="mt-2 w-full h-12 rounded-2xl bg-[#2E2C29] text-white font-bold" data-test="book-print-all" @click="print(book.people.map((_, i) => i))">{{ book.people.length }} 個人的都印</button>
        <p class="mt-2 text-sm text-[#6E695F]">一本用 {{ books }} 張 A4。{{ back === 'none' ? '選單面。' : '選雙面、短邊翻頁。' }}存成 PDF，便利商店也能印。</p>
      </section>

      <!-- 換頁 -->
      <section class="lg:col-span-2">
        <h2 class="text-lg font-black">換一頁</h2>
        <p class="text-sm text-[#6E695F]" data-test="book-tip">{{ inner === null ? '先翻到裡面任一頁，再點下面換掉它。' : `正在換「${nameAt(at)}」。點一種，馬上換上去。` }}</p>
        <p v-if="missing.length" class="mt-2 px-3.5 py-2.5 rounded-xl bg-[#F6E3D6] text-sm" data-test="book-missing">{{ missing.map(i => dayPageName(book.dayPages[i])).join('、') }} 的行程沒放進書裡。</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="tool" :disabled="inner === null || inner === 0" data-test="book-left" @click="move(-1)">往前移</button>
          <button type="button" class="tool" :disabled="inner === null || inner === pages.length - 1" data-test="book-right" @click="move(1)">往後移</button>
          <button v-if="pages.includes('bingo')" type="button" class="tool" data-test="book-reseed" @click="save({ seed: (bookPrefs(book.tripId).seed || 0) + 1 })">賓果和任務重抽</button>
          <button v-if="books < MAX_BOOKS" type="button" class="tool" data-test="book-more" @click="setPages(fillUp([...pages, 'blank']))">多六頁（多一張紙）</button>
          <button v-if="books > 1" type="button" class="tool" data-test="book-less" @click="setPages(pages.slice(0, -INNER))">少六頁</button>
          <button v-if="book.custom" type="button" class="tool" data-test="book-reset" @click="save({ pages: undefined })">恢復預設</button>
        </div>
        <div v-if="opened" class="mt-3 flex flex-wrap items-center gap-2" data-test="book-made-tools">
          <span class="text-sm text-[#6E695F]">「{{ opened.cur!.page.name }}」是 Claude 做的</span>
          <button type="button" class="tool" data-test="book-made-edit" @click="edit">請 Claude 改</button>
          <button type="button" class="tool" data-test="book-made-remove" @click="remove">刪掉這頁</button>
        </div>
        <div class="mt-4 grid grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-x-2 gap-y-4">
          <button v-for="p in library" :key="p.id" type="button" class="min-w-0 grid justify-items-center content-start gap-1.5 text-sm leading-tight" :aria-pressed="inner !== null && pages[inner] === p.id" :data-test="`book-put-${p.id}`" @click="put(p.id)">
            <span class="block rounded-md overflow-hidden" :class="inner !== null && pages[inner] === p.id ? 'ring-[3px] ring-[#E6B422]' : 'ring-1 ring-[#E6DDC8]'"><FitBox :w="PAGE_W" :h="PAGE_H" :scale="0.34"><PocketPage :page="p.id" :who="who" /></FitBox></span>
            <span class="font-bold">{{ p.name }}</span><span v-if="pages.includes(p.id)" class="-mt-1 text-[13px] text-[#6E695F]">在書裡</span>
          </button>
        </div>
      </section>

      <MadeAsk :page="editing" @added="show" @close="editing = undefined" />

      <!-- 背面 -->
      <section class="lg:col-span-2 min-w-0">
        <h2 class="text-lg font-black">紙的背面印什麼</h2>
        <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="背面">
          <button v-for="b in BACKS" :key="b.id" type="button" class="h-11 px-4 rounded-full text-[15px] font-bold" :class="back === b.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :aria-pressed="back === b.id" :data-test="`book-back-${b.id}`" @click="save({ back: b.id })">{{ b.name }}</button>
        </div>
        <div ref="wide" class="mt-3">
          <template v-if="back === 'game'"><p class="mb-3 text-[15px]">把紙攤開就能玩，每一格都是這趟的行程。不印也行，在這裡輪流按。</p><BoardPlay :name="boardName" :width="wideW" /></template>
          <div v-else-if="back === 'color'" class="overflow-hidden rounded-2xl bg-[#2F5D50] p-2.5"><FitBox :w="1188" :h="840" :scale="(wideW - 20) / 1188"><ColorPoster /></FitBox></div>
        </div>
      </section>

      <section class="lg:col-span-2">
        <h2 class="mb-2 text-lg font-black">印好怎麼折</h2>
        <FoldSteps />
        <p class="mt-3 text-sm text-[#6E695F]">紙張選 A4 橫向，勾選「背景圖形」顏色才會出來。{{ books > 1 ? '每張紙各折一本，封面有寫第幾本。' : '' }}排好的頁只記在這台裝置，Claude 做的頁會跟著你的帳號。</p>
      </section>
    </div>
    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" type="danger" @confirm="dialog.confirm" @close="dialog.close" />
  </div>

  <!-- 真的拿去印的，平常看不到。放在這裡，用瀏覽器選單的列印也印得到 -->
  <div class="pocket-print" aria-hidden="true" data-test="book-sheets">
    <template v-for="i in printing" :key="i">
      <template v-for="b in books" :key="b">
        <div class="sheet"><div><BookSheet :pages="pages.slice((b - 1) * INNER, b * INNER)" :who="i" :volume="volumeName(b - 1)" :qr="qr" /></div></div>
        <div v-if="back !== 'none'" class="sheet"><div><BookBoard v-if="back === 'game'" :squares="book.board" :name="boardName" :players="book.people.length" /><ColorPoster v-else /></div></div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { bookPrefs, saveBook, type BookBack, type BookPrefs } from '../../services/booklet'
import { booksOf, dayPageName, EXTRA_PAGES, fillUp, INNER, isMade, MAX_BOOKS, missingDays, PAGE_H, PAGE_W, placeFor, putPage, swapPages, type InnerPage } from '../../utils/booklet'
import { dropBookDraft, removeBookPage, useBookDraft, type BookPage } from '../../services/bookPages'
import { syncPages } from '../../services/myPages'
import { useNotificationStore } from '../../stores/notification'
import { useConfirmModal } from '../../composables/useConfirmModal'
import ConfirmModal from '../ConfirmModal.vue'
import { dollArt } from './bookArt'
import BoardPlay from './BoardPlay.vue'
import BookBoard from './BookBoard.vue'
import BookSheet from './BookSheet.vue'
import ColorPoster from './ColorPoster.vue'
import FitBox from './FitBox.vue'
import FoldSteps from './FoldSteps.vue'
import MadeAsk from './MadeAsk.vue'
import MadeDrafts from './MadeDrafts.vue'
import PocketPage from './PocketPage.vue'
import { BOOK, useBook } from './useBook'

const BACKS: { id: BookBack; name: string }[] = [{ id: 'game', name: '雙六桌遊' }, { id: 'color', name: '大張著色' }, { id: 'none', name: '不印背面' }]
const book = useBook()
provide(BOOK, book)

const who = ref(Math.max(0, book.value.people.findIndex(p => p.mine)))
const pages = computed(() => book.value.pages)
const books = computed(() => booksOf(pages.value))
const back = computed<BookBack>(() => { const b = bookPrefs(book.value.tripId).back; return b === 'color' || b === 'none' ? b : 'game' })
const save = (next: Partial<BookPrefs>) => saveBook(book.value.tripId, next)
const setPages = (next: InnerPage[]) => save({ pages: next })
const boardName = computed(() => (book.value.dest.city || book.value.dest.country || '旅途'))
const faces = computed(() => book.value.people.map(p => dollArt(p.outfit)))
const missing = computed(() => missingDays(pages.value, book.value.dayPages.length))
const library = computed<{ id: InnerPage; name: string }[]>(() => [
  ...book.value.dayPages.map((p, i) => ({ id: `day:${i}` as InnerPage, name: dayPageName(p) })),
  ...book.value.made.flatMap(p => (p.cur ? [{ id: p.id as InnerPage, name: p.cur.page.name }] : [])),
  ...EXTRA_PAGES.filter(p => (p.id !== 'diet' || (book.value.has.diet && book.value.people[who.value]?.mine)) && (p.id !== 'list' || book.value.has.list)),
])

// ---- 翻頁：每 8 頁一本 ----
const at = ref(0), last = computed(() => books.value * 8 - 1)
const slot = (n: number) => Math.floor(n / 8) * INNER + (n % 8) - 1
const pageAt = (n: number) => (n % 8 === 0 ? 'cover' : n % 8 === 7 ? 'back' : pages.value[slot(n)])
const numberOf = (n: number) => (n % 8 === 0 || n % 8 === 7 ? 0 : (n % 8) + 1)
const inner = computed(() => (numberOf(at.value) ? slot(at.value) : null))
const volumeName = (b: number) => (books.value > 1 ? `（第 ${b + 1} 本）` : '')
const nameOf = (p: 'cover' | 'back' | InnerPage) => p === 'cover' ? '封面' : p === 'back' ? '封底' : p.startsWith('day:') ? dayPageName(book.value.dayPages[Number(p.slice(4))])
  : isMade(p) ? book.value.made.find(x => x.id === p)?.cur?.page.name || 'Claude 做的' : EXTRA_PAGES.find(x => x.id === p)!.name
const nameAt = (n: number) => nameOf(pageAt(n))
const where = computed(() => `${volumeName(Math.floor(at.value / 8))}${numberOf(at.value) ? `第 ${open.value.map(numberOf).join('、')} 頁` : nameAt(at.value)}`)

const stage = ref<HTMLElement>(), wide = ref<HTMLElement>(), stageW = ref(330), wideW = ref(330)
const pair = computed(() => stageW.value > 560)
/** 夠寬就左右攤開：1 ｜ 2 3 ｜ 4 5 ｜ 6 7 ｜ 8 */
const open = computed(() => { const n = at.value, m = n % 8; return !pair.value || m === 0 || m === 7 ? [n] : m % 2 ? [n, n + 1] : [n - 1, n] })
const pageScale = computed(() => (pair.value ? Math.min(1.25, stageW.value / (PAGE_W * 2)) : Math.min(1.15, stageW.value / PAGE_W)))
const turn = (by: number) => { at.value = Math.min(last.value, Math.max(0, by > 0 ? open.value[open.value.length - 1] + 1 : open.value[0] - 1)) }
const x0 = ref<number | null>(null)
const swipe = (e: PointerEvent) => { const d = x0.value === null ? 0 : e.clientX - x0.value; x0.value = null; if (Math.abs(d) > 40) turn(d < 0 ? 1 : -1) }

const put = (id: InnerPage) => { if (inner.value !== null) setPages(putPage(pages.value, inner.value, id)) }
const move = (by: number) => {
  const a = inner.value!
  setPages(swapPages(pages.value, a, a + by))
  goTo(a + by)
}
const goTo = (i: number) => { at.value = Math.floor(i / INNER) * 8 + (i % INNER) + 1 }

// ---- 請 Claude 做的頁 ----
const scroller = ref<HTMLElement>(), notify = useNotificationStore(), dialog = useConfirmModal()
const place = computed(() => placeFor(pages.value, inner.value))
/** 正翻到的那頁是 Claude 做的 */
const opened = computed(() => (inner.value === null ? undefined : book.value.made.find(p => p.id === pages.value[inner.value!] && p.cur)))
const editing = ref<BookPage>()
const toTop = () => scroller.value?.scrollTo?.({ top: 0, behavior: 'smooth' })
const show = () => { editing.value = undefined; void nextTick(toTop) }
const fail = (e: unknown) => notify.add((e as Error).message, 'error', 4000)
async function take(p: BookPage) {
  const to = place.value, name = p.draft!.page.name
  try {
    await useBookDraft(p.id, p.draft!.at)
    if (!pages.value.includes(p.id)) setPages(putPage(pages.value, to, p.id))
    goTo(pages.value.indexOf(p.id))
    notify.add(`「${name}」放進書裡了`, 'success', 3000)
  } catch (e) { fail(e) }
}
const drop = (p: BookPage) => dialog.open('不要這頁', p.cur ? '新的這一版會刪掉，書裡繼續用舊的。' : `「${p.draft!.page.name}」會刪掉，要的話得請 Claude 再做一次。`, () => { dropBookDraft(p.id).catch(fail) })
const remove = () => { const p = opened.value!; dialog.open('刪掉這頁', `「${p.cur!.page.name}」會從書裡拿掉，不能復原。`, () => { editing.value = undefined; removeBookPage(p.id).catch(fail) }) }
function edit() {
  editing.value = opened.value
  void nextTick(() => scroller.value?.querySelector('[data-test="book-ask"]')?.scrollIntoView?.({ behavior: 'smooth' }))
}
void syncPages()
watch(last, n => { if (at.value > n) at.value = n })
watch(() => book.value.tripId, () => { at.value = 0; editing.value = undefined; who.value = Math.max(0, book.value.people.findIndex(p => p.mine)) })
watch(() => book.value.people.length, n => { if (who.value >= n) who.value = 0 })

// ---- 印 ----
const printing = ref<number[]>([who.value])
watch(who, n => { printing.value = [n] })
async function print(list: number[]) {
  printing.value = list
  await nextTick()
  window.print()
}

const qr = ref('')
let ro: ResizeObserver | undefined, paper: HTMLStyleElement | undefined
onMounted(async () => {
  const measure = () => { stageW.value = stage.value?.clientWidth || 330; wideW.value = wide.value?.clientWidth || 330 }
  measure()
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(measure); if (stage.value) ro.observe(stage.value); if (wide.value) ro.observe(wide.value) }
  // 紙張方向只能寫在整頁的樣式裡；離開這頁就拿掉，不影響 A4 大本
  paper = document.createElement('style')
  paper.textContent = '@page{size:A4 landscape;margin:0}'
  document.head.append(paper)
  try { qr.value = await (await import('qrcode')).toString(location.origin, { type: 'svg', margin: 0 }) } catch (e) { console.warn('[booklet] QR 做不出來', e) }
})
onBeforeUnmount(() => { ro?.disconnect(); paper?.remove() })
</script>

<style scoped>
.turn { width: 48px; height: 48px; border-radius: 24px; background: #fff; color: #2E2C29; } .turn:disabled { opacity: 0.35; }
.tool { min-height: 44px; padding: 0 16px; border-radius: 22px; background: #F3ECDA; font-size: 15px; font-weight: 700; } .tool:disabled { opacity: 0.4; }
.person :deep(svg) { height: 62px; width: auto; max-width: 100%; margin: 0 auto 2px; display: block; }
.spine::after { content: ''; position: absolute; inset: 0 auto 0 0; width: 14px; background: linear-gradient(90deg, rgba(46, 44, 41, 0.18), transparent); }
</style>
