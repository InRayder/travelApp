<template>
  <!-- 年度回顧：左右滑看圖卡，可以分享 -->
  <section class="flex flex-col gap-3" data-test="year-recap">
    <header class="flex items-center gap-1.5">
      <button type="button" class="-ml-2 w-11 h-11 shrink-0 rounded-full" aria-label="回旅行護照" data-test="year-back" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
      <h1 class="flex-1 min-w-0 text-lg sm:text-2xl leading-tight font-black line-clamp-2">{{ yearTitle(recap) }}</h1>
      <button type="button" class="shrink-0 h-11 px-4 rounded-full bg-[#E6B422] text-[#2E2C29] text-sm font-bold disabled:opacity-50" :disabled="!art" data-test="year-film" @click="playFilm"><font-awesome-icon icon="fa-solid fa-play" class="mr-1.5" />看動畫</button>
      <button type="button" class="shrink-0 h-11 min-w-11 sm:px-4 rounded-full pp-dark text-sm font-bold disabled:opacity-50" :disabled="!art" aria-label="分享" data-test="year-share" @click="openShare"><font-awesome-icon icon="fa-solid fa-share-nodes" class="sm:mr-1.5" /><span class="hidden sm:inline">分享</span></button>
    </header>

    <div v-if="years.length > 1" class="flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="哪一年">
      <button v-for="y in years" :key="y" type="button" class="shrink-0 h-11 px-4 rounded-full text-sm font-bold" :class="y === recap.year ? 'pp-dark' : 'pp-chip'" :aria-pressed="y === recap.year" :data-test="`year-${y}`" @click="emit('year', y)">{{ y }}</button>
    </div>

    <p v-if="failed" class="rounded-2xl pp-card px-4 py-6 text-center text-sm" role="alert">圖卡沒畫出來。<button type="button" class="ml-1 h-11 px-3 font-bold underline" @click="load">再試一次</button></p>
    <div v-else ref="deck" class="deck no-scrollbar" tabindex="0" role="group" aria-label="年度圖卡，左右滑" data-test="year-deck" @scroll.passive="onScroll">
      <figure v-for="k in cards" :key="k" class="card">
        <img v-if="shots[k]" :src="shots[k]" :alt="altOf(k)" width="1080" height="1350" class="w-full h-auto rounded-[20px] shadow-lg" :data-test="`year-card-${k}`" />
        <div v-else class="aspect-[4/5] rounded-[20px] bg-[#24645B] grid place-items-center text-white/80" :aria-label="`正在做：${YEAR_CARDS[k]}`"><font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl" /></div>
      </figure>
    </div>
    <div v-if="!failed" class="flex justify-center">
      <button v-for="(k, i) in cards" :key="k" type="button" class="w-9 h-11 grid place-items-center" :aria-label="`第 ${i + 1} 張：${YEAR_CARDS[k]}`" :aria-current="i === at" @click="to(i)"><i class="block h-2.5 rounded-full transition-all" :class="i === at ? 'w-6 bg-[#2E2C29]' : 'w-2.5 bg-[#CFC6B0]'"></i></button>
    </div>

    <YearFilm v-if="film && art" :art="art" :music="film" @close="closeFilm" />

    <TodaySheet :isOpen="sharing" title="分享年度回顧" @close="sharing = false">
      <label v-if="recap.spendTwd" class="flex items-start gap-3 rounded-2xl bg-white ring-1 ring-[#EDE6D3] px-4 py-3">
        <input v-model="money" type="checkbox" class="mt-1 w-5 h-5 accent-[#E6B422]" data-test="year-money" />
        <span class="flex-1"><b class="block">放旅費</b><span class="text-sm text-[#6E695F]">每人 NT${{ recap.spendTwd.toLocaleString() }}，會寫在最後一張。預設不放。</span></span>
      </label>
      <button type="button" class="mt-3 w-full h-13 py-3.5 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-50" :disabled="!files.length" data-test="year-share-all" @click="send(files)">
        <font-awesome-icon :icon="files.length ? (native ? 'fa-solid fa-share-nodes' : 'fa-solid fa-download') : 'fa-solid fa-spinner'" :spin="!files.length" class="mr-2" />{{ files.length ? `${native ? '分享' : '下載'} ${files.length} 張圖卡` : '正在準備圖片…' }}
      </button>
      <button type="button" class="mt-2 w-full h-12 rounded-2xl border border-[#E0D8C3] bg-white font-bold disabled:opacity-50" :disabled="!files.length" data-test="year-share-one" @click="send(files.slice(at, at + 1))">只要這一張：{{ YEAR_CARDS[cards[at]] }}</button>
      <p v-if="error" class="mt-2 text-sm text-[#B5473A]" role="alert">{{ error }}</p>
    </TodaySheet>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { homeOutfit } from '../../services/wardrobe'
import { canShareType, shareFiles } from '../../utils/shareFiles'
import { YEAR_CARDS, yearCards, type YearCard, type YearRecap } from '../../utils/yearRecap'
import { canvasToBlob } from '../recap/recapCardDraw'
import { makeMusic, type Music } from '../intro/music'
import TodaySheet from '../today/TodaySheet.vue'
import { drawYearCard, loadYearArt, yearTitle, type YearArt } from './yearDraw'

const props = defineProps<{ recap: YearRecap; years: number[] }>()
const emit = defineEmits<{ close: []; year: [y: number] }>()

const cards = computed(() => yearCards(props.recap))
const art = shallowRef<YearArt | null>(null), failed = ref(false)
const shots = reactive<Partial<Record<YearCard, string>>>({})
/** 換年份、離開時，還在畫的就不要了 */
let turn = 0
const pause = () => new Promise(r => setTimeout(r))
function clear() { for (const k of Object.keys(shots) as YearCard[]) { URL.revokeObjectURL(shots[k]!); delete shots[k] } }

async function load() {
  const mine = ++turn
  failed.value = false
  art.value = null
  clear()
  try {
    const a = await loadYearArt(props.recap, homeOutfit.value)
    if (mine !== turn) return
    art.value = a
    for (const k of cards.value) {
      const url = URL.createObjectURL(await canvasToBlob(drawYearCard(a, k, 0.75)))
      if (mine !== turn) return URL.revokeObjectURL(url)
      shots[k] = url
      await pause()
    }
  } catch (e) {
    console.warn('[year]', e)
    if (mine === turn) failed.value = true
  }
}
watch(() => [JSON.stringify(props.recap), JSON.stringify(homeOutfit.value)], () => { sharing.value = false; closeFilm(); void load() })
onBeforeUnmount(() => { turn++; clear() })

/** 圖卡上的字，給螢幕報讀聽 */
function altOf(k: YearCard): string {
  const r = props.recap, t = r.totals
  return {
    cover: `${yearTitle(r)}，出門 ${t.trips} 趟，一共 ${t.days} 天`,
    months: `${r.months.flatMap((m, i) => (m.days ? [`${i + 1} 月在${m.place} ${m.days} 天`] : [])).join('，')}。去了 ${t.spots} 個地方，一路走了 ${t.km} 公里`,
    map: `${t.countries} 個國家，${r.cities.length} 座城市：${r.cities.join('、')}`,
    people: r.people ? `${r.people.abroad ? `出國 ${r.people.abroad} 趟，${r.people.abroadMates ? `和 ${r.people.abroadMates} 個人一起` : '一個人'}` : r.people.mates ? `和 ${r.people.mates} 個人一起出門` : '一個人出門'}。${r.people.trips.map(p => `${p.month} 月${p.place}${p.mates ? ` ${p.mates} 個旅伴` : '一個人'}`).join('，')}` : '',
    plan: r.plan ? `排了 ${r.plan.planned} 個地方，去了 ${r.plan.went} 個，${r.plan.skipped.length} 個沒去成${r.plan.skipped.length ? `：${r.plan.skipped.join('、')}` : ''}。還有 ${r.plan.wishes} 個想去的沒排進行程` : '',
    nums: r.nums.map(x => `${x.label} ${x.n} ${x.unit}`).join('，'),
    collect: [`去最多的：${r.tops.map(x => `${x.name} ${x.n} 個`).join('、')}`, ...r.progress.map(x => `圖鑑${x.label} ${x.have} / ${x.all}`)].join('，'),
    best: [r.liked.length ? `最愛：${r.liked.map(l => l.name).join('、')}` : '', r.wishes.length ? `還想去：${r.wishes.join('、')}` : ''].filter(Boolean).join('。'),
    stickers: `收集了 ${r.stickerCount} 張貼紙`,
    end: r.next ? `再 ${r.next.daysLeft} 天出發：${r.next.title}` : `謝謝 ${r.year} 年`,
  }[k]
}

// ---- 左右滑 ----
const deck = ref<HTMLElement | null>(null), at = ref(0)
function onScroll() {
  const d = deck.value
  if (!d) return
  const mid = d.scrollLeft + d.clientWidth / 2, kids = [...d.children] as HTMLElement[]
  // 電腦一次看得到好幾張：捲到底就算最後一張
  if (d.scrollLeft <= 4) at.value = 0
  else if (d.scrollLeft + d.clientWidth >= d.scrollWidth - 4) at.value = kids.length - 1
  else at.value = kids.reduce((b, k, i) => (Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid) < Math.abs(kids[b].offsetLeft + kids[b].offsetWidth / 2 - mid) ? i : b), 0)
}
function to(i: number) {
  const k = deck.value?.children[i] as HTMLElement | undefined
  if (k) deck.value!.scrollTo({ left: k.offsetLeft - (deck.value!.clientWidth - k.offsetWidth) / 2, behavior: 'smooth' })
}
watch(() => props.recap.year, async () => { at.value = 0; await nextTick(); deck.value?.scrollTo({ left: 0 }) })

// ---- 動畫：聲音要在按下去的當下打開，瀏覽器才准 ----
const YearFilm = defineAsyncComponent(() => import('./YearFilm.vue'))
const film = shallowRef<Music | null>(null)
function playFilm() { film.value = makeMusic('/intro/bgm.mp3'); film.value.unlock() }
function closeFilm() { film.value?.destroy(); film.value = null }
onBeforeUnmount(closeFilm)

// ---- 分享：打開面板就先把原尺寸做好，按下去才叫得出手機的分享選單 ----
const sharing = ref(false), money = ref(false), files = shallowRef<File[]>([]), error = ref('')
const native = computed(() => canShareType('a.png', 'image/png'))
let making = 0
async function make() {
  const mine = ++making, a = art.value
  files.value = []
  error.value = ''
  if (!a) return
  try {
    const out: File[] = []
    for (const [i, k] of cards.value.entries()) {
      const b = await canvasToBlob(drawYearCard(a, k, 1, money.value))
      if (mine !== making) return
      out.push(new File([b], `${props.recap.year}-${i + 1}.png`, { type: 'image/png' }))
      await pause()
    }
    files.value = out
  } catch (e) { console.warn('[year]', e); error.value = '圖片沒做出來，關掉再試一次' }
}
function openShare() { sharing.value = true; void make() }
watch(money, make)
async function send(list: File[]) { error.value = await shareFiles(list, yearTitle(props.recap)) }

void load()
</script>

<style scoped>
.deck { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -16px; padding: 4px 24px 12px; outline-offset: -3px; }
.card { flex: 0 0 min(100%, 340px); scroll-snap-align: center; }
@media (max-width: 767px) { .card { flex-basis: 100%; max-width: min(100%, calc((100dvh - 330px) * .8)); } .deck { justify-content: safe center; } }
</style>
