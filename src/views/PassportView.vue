<template>
  <!-- 旅行護照：每趟結束後自動整理一份，跨行程看足跡、徽章 -->
  <div class="passport h-full overflow-y-auto" data-test="passport-view">
    <div class="max-w-[760px] mx-auto px-4 pt-1 md:pt-[max(28px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">

      <template v-if="route.query.year === 'example'">
        <p class="rounded-2xl pp-chip px-4 py-3 text-sm" data-test="year-example-note">這是範例，用三趟假的旅行做的。你的旅行結束後，會換成你自己的。</p>
        <YearRecapPage :recap="example" :years="[]" @close="closeYear" />
      </template>
      <p v-else-if="yearRecap && !sides" class="py-24 text-center text-sm pp-muted" role="status"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-2" />正在翻這一年的行程…</p>
      <YearRecapPage v-else-if="yearRecap" :recap="yearRecap" :years="years" @close="closeYear" @year="openYear($event, true)" />
      <template v-else>

      <header class="flex items-center md:items-end gap-3" :class="tab === 'trips' ? '' : 'max-md:hidden'">
        <div class="flex-1 min-w-0">
          <div class="text-xs pp-muted"><span class="max-md:hidden">我的・跨所有旅行（</span>只有你看得到<span class="max-md:hidden">）</span></div>
          <div class="max-md:hidden mt-0.5 flex items-center gap-2.5"><h1 class="text-2xl font-black">旅行護照</h1><ScopeMark kind="me" /></div>
        </div>
        <button v-if="tab === 'trips'" type="button" class="shrink-0 h-9 px-3.5 rounded-full pp-dark text-sm font-bold disabled:opacity-50" :disabled="busy" data-test="passport-backfill" @click="backfill">
          <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-rotate'" :spin="busy" class="mr-1" />整理過去的行程
        </button>
      </header>

      <div class="flex p-1 rounded-2xl pp-chip" data-tour="passport" role="tablist" aria-label="旅行護照">
        <button v-for="t in TABS" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" class="flex-1 h-11 rounded-xl text-sm font-bold" :class="tab === t.id ? 'pp-dark' : ''" :data-test="`passport-tab-${t.id}`" @click="setTab(t.id)">{{ t.label }}</button>
      </div>

      <CollectionBook v-if="tab === 'collect'" :start="typeof route.query.card === 'string' ? route.query.card : ''" @open="openTrip($event)" />
      <StampBox v-else-if="tab === 'stamps'" />
      <template v-else>

      <p v-if="!auth.user && auth.configured" class="text-[13px] pp-muted -mt-2" data-test="passport-login-hint">
        雲端行程的護照存在你的帳號裡，登入後才看得到；本機行程的護照存在這台裝置。
      </p>

      <section v-if="!trips.length" class="rounded-[18px] pp-card px-5 py-8 text-center" data-test="passport-empty">
        <font-awesome-icon icon="fa-solid fa-passport" class="text-3xl pp-accent" />
        <div class="mt-3 font-bold">還沒有蓋章</div>
        <p class="mt-1 text-sm pp-muted">旅程結束後打開 App，這趟就會自動整理進護照。以前的行程按右上角「整理過去的行程」一次補齊。</p>
        <p class="mt-1 text-xs pp-muted">範例行程不算進護照。</p>
        <div class="mt-5 pt-5 border-t border-black/10">
          <div class="font-bold">年度回顧也會出現在這裡</div>
          <p class="mt-1 text-sm pp-muted">把一整年的旅行做成可以分享的圖卡。</p>
          <button type="button" class="mt-3 h-11 px-5 rounded-full pp-dark text-sm font-bold" data-test="year-example" @click="router.push({ path: '/passport', query: { year: 'example' } })">先看範例</button>
        </div>
      </section>

      <template v-else>
        <YearTeaser v-if="latest" :recap="latest" @open="openYear(latest.year)" />
        <!-- 總數 -->
        <section class="grid grid-cols-3 sm:grid-cols-5 gap-2" data-test="passport-totals">
          <div v-for="t in totalTiles" :key="t.label" class="rounded-2xl pp-card px-3 py-3">
            <div class="text-[22px] font-black leading-none tabular-nums">{{ t.value }}</div>
            <div class="mt-1 text-xs pp-muted">{{ t.label }}</div>
          </div>
        </section>

        <!-- 足跡地圖 -->
        <section v-if="hasMap" class="rounded-[18px] overflow-hidden pp-card" data-test="passport-map">
          <div class="h-64 md:h-80"><PassportMap :trips="trips" /></div>
        </section>

        <!-- 徽章 -->
        <section class="rounded-[18px] pp-card px-4 py-4" data-test="passport-badges">
          <h2 class="font-bold">徽章</h2>
          <div class="mt-3 flex flex-wrap gap-2">
            <span v-for="b in countryBadges" :key="b.id" class="h-9 pl-2 pr-3 rounded-full pp-chip text-sm font-bold flex items-center gap-1.5" :data-test="`passport-badge-${b.id}`">
              <span class="text-lg leading-none">{{ b.emoji }}</span>{{ b.label }}<span class="font-normal text-xs pp-muted">{{ b.sub }}</span>
            </span>
          </div>
          <div v-if="cityBadges.length" class="mt-3">
            <div class="text-xs pp-muted mb-1.5">城市 {{ cityBadges.length }} 座</div>
            <div class="flex flex-wrap gap-1.5">
              <span v-for="b in cityBadges" :key="b.id" class="h-8 px-2.5 rounded-full pp-chip text-[13px] flex items-center gap-1" :title="b.sub">
                <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[11px] pp-accent" />{{ b.label }}
              </span>
            </div>
          </div>
          <div class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div v-for="b in milestones" :key="b.id" class="rounded-2xl px-3 py-3 flex items-center gap-2.5 border" :class="b.earned ? 'pp-earned' : 'pp-locked'" :data-test="`passport-badge-${b.id}`">
              <span class="w-9 h-9 shrink-0 rounded-full flex items-center justify-center" :class="b.earned ? 'pp-dark' : 'pp-chip'">
                <font-awesome-icon :icon="b.icon || 'fa-solid fa-star'" :class="b.earned ? 'pp-gold' : 'pp-muted'" />
              </span>
              <span class="min-w-0">
                <span class="block text-[13px] font-bold leading-tight">{{ b.label }}</span>
                <span class="block text-xs pp-muted">{{ b.sub }}</span>
              </span>
            </div>
          </div>
        </section>

        <!-- 每趟一列 -->
        <section class="rounded-[18px] pp-card overflow-hidden" data-test="passport-trips">
          <h2 class="px-4 pt-4 pb-2 font-bold">去過的旅行 <span class="font-normal text-sm pp-muted">{{ trips.length }} 趟</span></h2>
          <div v-for="(t, i) in trips" :key="t.id" class="flex items-center border-t pp-line">
          <button type="button" class="flex-1 min-w-0 pl-4 pr-2 py-3 flex items-center gap-3 text-left disabled:cursor-default"
            :disabled="!canOpen(t.id)" :data-test="`passport-trip-${i}`" @click="openTrip(t.id)">
            <span class="w-14 h-14 shrink-0 rounded-xl overflow-hidden pp-chip flex items-center justify-center">
              <img v-if="t.entry.cover" :src="t.entry.cover" alt="" class="w-full h-full object-cover" />
              <span v-else class="text-2xl">{{ flag(t.entry.country) }}</span>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block font-bold truncate">{{ t.entry.title }}</span>
              <span class="block text-xs pp-muted truncate">{{ t.entry.countryName }}<template v-if="t.entry.cities.length">・{{ t.entry.cities.slice(0, 4).join('、') }}{{ t.entry.cities.length > 4 ? '…' : '' }}</template></span>
              <span class="block text-xs pp-muted">{{ range(t.entry) }}・{{ t.entry.days }} 天・{{ t.entry.spots }} 個地方</span>
            </span>
            <font-awesome-icon v-if="canOpen(t.id)" icon="fa-solid fa-chevron-right" class="text-xs pp-muted" />
          </button>
          <button v-if="canOpen(t.id)" type="button" class="shrink-0 mr-3 h-11 px-3 rounded-xl pp-chip text-sm font-bold" :aria-label="`打開「${t.entry.title}」的手札`" :data-test="`passport-journal-${i}`" @click="openTrip(t.id, '/journal')">手札</button>
          </div>
          <p class="px-4 py-3 text-xs pp-muted border-t pp-line">點一趟打開那趟的回顧，點「手札」翻那趟的手札。只有這台裝置上有的行程打得開。</p>
        </section>
      </template>
      </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useRoute, useRouter } from 'vue-router'
import { useOwnHeader } from '../composables/usePhone'
import PassportMap from '../components/passport/PassportMap.vue'
import CollectionBook from '../components/collect/CollectionBook.vue'
import StampBox from '../components/passport/StampBox.vue'
import { passportEntries, backfillPassport } from '../services/passport'
import { passportBadges, passportTotals, type PassportEntry } from '../utils/passport'
import { countryFlag } from '../data/cities'
import { allFacts, collection } from '../services/collection'
import { nextTrip, upcomingCount } from '../services/nextTrip'
import { loadYearSides } from '../services/yearSides'
import { localIsoDate } from '../utils/today'
import { exampleYear } from '../data/yearExample'
import { buildYearRecap, yearsOf, type TripSide } from '../utils/yearRecap'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'

const auth = useAuthStore()
const list = useTripListStore()
const store = useTripStore()
const notify = useNotificationStore()
const router = useRouter()
const route = useRoute()

const TABS = [{ id: 'trips', label: '旅程' }, { id: 'collect', label: '圖鑑' }, { id: 'stamps', label: '印章盒' }] as const
/** 分頁記在網址（/passport?tab=stamps），重新整理或按返回都會停在同一頁 */
const tab = computed(() => TABS.find(t => t.id === route.query.tab)?.id || 'trips')
const setTab = (id: typeof TABS[number]['id']) => router.replace({ path: '/passport', query: id === 'trips' ? {} : { tab: id } })

/** 新的在上面 */
const trips = computed(() => Object.entries(passportEntries.value)
  .map(([id, entry]) => ({ id, entry }))
  .sort((a, b) => b.entry.start.localeCompare(a.entry.start)))
const entries = computed(() => trips.value.map(t => t.entry))

// ---- 年度回顧：網址 /passport?year=2026，按返回會回到護照 ----
const YearTeaser = defineAsyncComponent(() => import('../components/passport/YearTeaser.vue'))
const YearRecapPage = defineAsyncComponent(() => import('../components/passport/YearRecap.vue'))
const years = computed(() => yearsOf(trips.value))
const next = nextTrip(), upcoming = upcomingCount()
/** 和誰去、計畫和實際：打開回顧才去翻行程 */
const sides = shallowRef<Record<string, TripSide> | null>(null)
watch(() => (Number(route.query.year) ? trips.value.map(t => t.id).join() : ''), async key => {
  if (!key) return
  const got = await loadYearSides(key.split(',')).catch(() => ({}))
  if (JSON.stringify(got) !== JSON.stringify(sides.value)) sides.value = got
}, { immediate: true })
/** 圖鑑到現在的進度 */
const progress = computed(() => {
  const c = collection.value, got = (l: { sticker: unknown }[]) => l.filter(x => x.sticker).length
  return [{ label: '地點', have: got(c.kinds), all: c.kinds.length }, { label: '美食', have: got(c.foods), all: c.foods.length }, { label: '成就', have: got(c.achievements), all: c.achievements.length }]
})
const yearOf = (y: number) => {
  const today = localIsoDate(new Date())
  // 倒數和圖鑑進度只放在最近那一年，回頭看以前的不用
  const last = y === years.value[0]
  return buildYearRecap(y, trips.value, { today, stickers: collection.value.stickers, next: last ? next : null, facts: allFacts.value, sides: sides.value || {}, progress: last ? progress.value : [], upcoming: last ? upcoming : 0 })
}
const example = exampleYear(new Date().getFullYear())
const latest = computed(() => (years.value.length ? yearOf(years.value[0]) : null))
// 年度回顧有自己的標題和關閉鈕
useOwnHeader(computed(() => !!route.query.year))
const yearRecap = computed(() => (route.query.year ? yearOf(Number(route.query.year)) : null))
function openYear(year: number, replace = false) { router[replace ? 'replace' : 'push']({ path: '/passport', query: { year } }) }
const closeYear = () => (window.history.state?.back === '/passport' ? router.back() : router.replace('/passport'))

const totalTiles = computed(() => {
  const t = passportTotals(entries.value)
  return [
    { label: '個國家', value: t.countries },
    { label: '座城市', value: t.cities },
    { label: '天旅行', value: t.days },
    { label: '個地方', value: t.spots },
    { label: '公里（直線）', value: t.km.toLocaleString() },
  ]
})
const badges = computed(() => passportBadges(entries.value))
const countryBadges = computed(() => badges.value.filter(b => b.kind === 'country'))
const cityBadges = computed(() => badges.value.filter(b => b.kind === 'city'))
const milestones = computed(() => badges.value.filter(b => b.kind === 'milestone'))
const hasMap = computed(() => entries.value.some(e => e.path.length))

const flag = countryFlag
const md = (iso: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')
const range = (e: PassportEntry) => (e.start ? `${e.start.slice(0, 4)}/${md(e.start)}${e.end && e.end !== e.start ? `–${md(e.end)}` : ''}` : '')

const canOpen = (id: string) => list.trips.some(t => t.id === id)
function openTrip(id: string, to = '/recap') {
  if (!canOpen(id)) return
  if (id !== list.activeTripId) {
    list.setActiveTrip(id)
    store.loadData(id)
  }
  router.push(to)
}

const busy = ref(false)
async function backfill() {
  busy.value = true
  try {
    const r = await withWait('正在整理過去的行程', () => backfillPassport(), '行程多的話要等一下')
    const parts = [r.saved ? `整理好 ${r.saved} 趟` : r.unchanged ? '護照已經是最新的' : '沒有結束的行程可以整理']
    if (r.notEnded) parts.push(`${r.notEnded} 趟還沒結束`)
    if (r.notOnDevice) parts.push(`${r.notOnDevice} 趟要先在這台裝置打開過一次${auth.user ? '' : '（雲端行程要先登入）'}`)
    if (r.failed) parts.push(`${r.failed} 趟整理失敗`)
    notify.add(parts.join('，'), r.failed ? 'warning' : 'success')
  } catch (e) {
    console.warn(e)
    notify.add('整理失敗，再試一次', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
/* 護照頁的顏色集中在這裡（之後做深色模式只要換這組） */
.passport {
  --pp-bg: #FDFCF6;
  --pp-text: #33312D;
  --pp-muted: #6E695F;
  --pp-card: #FFFFFF;
  --pp-line: #EDE6D3;
  --pp-track: #F1EDE2;
  --pp-dark: #2E2C29;
  --pp-accent: #C99A12;
  --pp-gold: #F3D06B;
  background: var(--pp-bg);
  color: var(--pp-text);
}
.passport :deep(.pp-card) { background: var(--pp-card); border: 1px solid var(--pp-line); }
.passport :deep(.pp-dark) { background: var(--pp-dark); color: #fff; }
.passport :deep(.pp-muted) { color: var(--pp-muted); }
.passport :deep(.pp-accent) { color: var(--pp-accent); }
.pp-gold { color: var(--pp-gold); }
.pp-line { border-color: var(--pp-line); }
.passport :deep(.pp-chip) { background: var(--pp-track); }
.pp-earned { background: #FFF8E6; border-color: #F1DDB0; }
.pp-locked { background: var(--pp-card); border-color: var(--pp-line); opacity: .75; }
</style>
