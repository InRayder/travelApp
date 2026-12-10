<template>
  <!-- 旅程回顧：回國後用行程、日記、記帳自動整理出來的回顧，不用另外做什麼 -->
  <div class="recap h-full overflow-y-auto" data-test="recap-view">
    <div class="max-w-[760px] mx-auto px-4 pt-5 md:pt-[max(28px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">

      <header class="flex items-end gap-3">
        <div class="flex-1 min-w-0">
          <div class="text-xs rc-muted truncate">旅程回顧</div>
          <h1 class="mt-0.5 text-2xl font-black truncate" data-test="recap-heading">{{ recap.title || '我的旅程' }}</h1>
        </div>
        <span v-if="isExample" class="shrink-0 px-2.5 h-7 rounded-full text-xs font-bold flex items-center rc-chip">範例</span>
        <span v-if="isPreview" class="shrink-0 px-2.5 h-7 rounded-full text-xs font-bold flex items-center rc-chip" data-test="recap-preview">預覽</span>
      </header>

      <p v-if="isPreview && !recap.empty" class="text-[13px] rc-muted -mt-2" data-test="recap-preview-note">
        旅程還沒結束，這是目前的樣子；之後補的日記、記帳會自動加進來。
      </p>

      <section v-if="recap.empty" class="rounded-[18px] rc-card px-5 py-8 text-center" data-test="recap-empty">
        <font-awesome-icon icon="fa-solid fa-route" class="text-3xl rc-accent" />
        <div class="mt-3 font-bold">這趟還沒有行程</div>
        <p class="mt-1 text-sm rc-muted">排好行程、旅途中寫一分鐘日記，回國後這裡就會自動整理成回顧。</p>
        <RouterLink to="/" class="mt-4 inline-flex h-10 px-4 rounded-xl rc-dark font-bold items-center">去排行程</RouterLink>
      </section>

      <template v-else>
        <!-- 封面 -->
        <section class="relative rounded-[22px] overflow-hidden rc-dark min-h-[220px] flex flex-col justify-end" data-test="recap-cover">
          <img v-if="recap.cover" :src="recap.cover" alt="" class="absolute inset-0 w-full h-full object-cover opacity-60" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"></div>
          <div class="relative px-5 py-5">
            <div class="text-[13px] rc-gold">{{ dateRange }}・{{ recap.stats.days }} 天</div>
            <div class="mt-1 text-[28px] leading-tight font-black">{{ recap.title || '我的旅程' }}</div>
            <div v-if="travelerNames.length > 1" class="mt-2 text-[13px] text-white/80">
              <font-awesome-icon icon="fa-solid fa-user-group" class="text-[11px]" /> {{ travelerNames.join('、') }}
            </div>
          </div>
        </section>

        <!-- 數字一覽 -->
        <section class="grid grid-cols-3 gap-2" aria-label="數字一覽" data-test="recap-stats">
          <div v-for="s in statTiles" :key="s.label" class="rounded-2xl rc-card px-3 py-3">
            <font-awesome-icon :icon="s.icon" class="text-sm rc-accent" />
            <div class="mt-1 text-[22px] leading-none font-black tabular-nums">{{ s.value }}</div>
            <div class="mt-1 text-[12px] rc-muted">{{ s.label }}</div>
          </div>
        </section>

        <!-- 足跡地圖 -->
        <section v-if="hasMap" class="relative isolate rounded-[18px] overflow-hidden rc-card" data-test="recap-map">
          <div class="h-64 md:h-80"><RecapMap :days="recap.days" :spots="[...recap.favorites, ...recap.letdowns]" /></div>
          <div class="flex flex-wrap gap-x-3 gap-y-1 px-4 py-2.5 text-[12px] rc-muted">
            <span v-for="d in recap.days" :key="d.index" class="inline-flex items-center gap-1">
              <span class="w-2.5 h-2.5 rounded-full" :style="{ background: dayColor(d.index) }"></span>Day {{ d.index + 1 }}
            </span>
          </div>
        </section>

        <!-- 每日亮點 -->
        <section class="flex flex-col gap-3" data-test="recap-days">
          <h2 class="text-lg font-black">每天的亮點</h2>
          <article v-for="d in recap.days" :key="d.index" class="rounded-[18px] rc-card px-4 py-3.5" :data-test="`recap-day-${d.index}`">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-full text-white text-xs font-black flex items-center justify-center shrink-0" :style="{ background: dayColor(d.index) }">{{ d.index + 1 }}</span>
              <div class="flex-1 min-w-0 text-[13px] rc-muted truncate">{{ d.dateStr }}・{{ visitCount(d) }} 站</div>
            </div>
            <div v-if="d.highlight" class="mt-2 font-black text-[17px]">
              <font-awesome-icon icon="fa-solid fa-star" class="rc-accent text-sm" /> {{ d.highlight.title }}
              <div v-if="d.highlight.note" class="text-sm font-normal rc-body mt-0.5">「{{ d.highlight.note }}」</div>
            </div>
            <div v-else class="mt-2 text-[15px] font-bold truncate">{{ stopLine(d) }}</div>
            <div v-if="d.photos.length" class="mt-3 grid grid-cols-3 gap-1.5">
              <img v-for="(p, i) in d.photos.slice(0, 3)" :key="i" :src="p.url" :alt="`Day ${d.index + 1} ${p.by} 的照片`" loading="lazy"
                class="w-full aspect-square object-cover rounded-xl rc-photo" />
            </div>
            <ul v-if="d.entries.length" class="mt-3 flex flex-col gap-1.5">
              <li v-for="e in d.entries" :key="e.uid" class="text-sm flex gap-2">
                <span class="shrink-0" :aria-label="moodLabel(e.mood)">{{ moodEmoji(e.mood) }}</span>
                <span class="min-w-0"><b>{{ e.name }}</b><template v-if="e.text">：{{ e.text }}</template></span>
              </li>
            </ul>
          </article>
        </section>

        <!-- 花費 -->
        <section v-if="recap.spend.count" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-spend">
          <h2 class="text-lg font-black">花了多少</h2>
          <div class="mt-2 flex items-end gap-4 flex-wrap">
            <div>
              <div class="text-[12px] rc-muted">整趟</div>
              <div class="text-[28px] leading-none font-black tabular-nums">{{ money(recap.spend.total) }}</div>
            </div>
            <div v-if="people > 1">
              <div class="text-[12px] rc-muted">每人</div>
              <div class="text-lg font-black tabular-nums">{{ money(recap.spend.perPerson) }}</div>
            </div>
            <div>
              <div class="text-[12px] rc-muted">每天</div>
              <div class="text-lg font-black tabular-nums">{{ money(recap.spend.perDay) }}</div>
            </div>
          </div>
          <div v-if="budgetDiff !== null" class="mt-2 text-[13px] font-bold" :class="budgetDiff >= 0 ? 'rc-good' : 'rc-bad'" data-test="recap-budget">
            {{ budgetDiff >= 0 ? `比預算少花 ${money(budgetDiff)}` : `超出預算 ${money(-budgetDiff)}` }}（預算 {{ money(recap.spend.budgetTotal!) }}）
          </div>
          <ul class="mt-3 flex flex-col gap-2" aria-label="各類別花費">
            <li v-for="c in recap.spend.byCategory" :key="c.id" class="text-sm">
              <div class="flex items-center gap-2">
                <font-awesome-icon :icon="c.icon" class="w-4 rc-muted text-xs" />
                <span class="flex-1">{{ c.name }}</span>
                <span class="tabular-nums font-bold">{{ money(c.amount) }}</span>
                <span class="w-10 text-right tabular-nums rc-muted text-xs">{{ c.pct }}%</span>
              </div>
              <div class="mt-1 h-1.5 rounded-full rc-track overflow-hidden"><div class="h-full rounded-full rc-bar" :style="{ width: c.pct + '%' }"></div></div>
            </li>
          </ul>
          <div v-if="recap.spend.biggest" class="mt-3 text-[13px] rc-muted">
            最貴的一筆：<b class="rc-body">{{ recap.spend.biggest.title }}</b> {{ money(recap.spend.biggest.amount) }}
          </div>
        </section>

        <!-- 愛店與雷點 -->
        <section v-if="recap.favorites.length || recap.letdowns.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-ratings">
          <h2 class="text-lg font-black">愛店與雷點</h2>
          <ol v-if="recap.favorites.length" class="mt-2 flex flex-col gap-1.5">
            <li v-for="(s, i) in recap.favorites" :key="s.id" class="flex items-center gap-2 text-sm">
              <span class="w-5 text-center font-black rc-accent">{{ i + 1 }}</span>
              <span class="flex-1 min-w-0 truncate font-bold">{{ s.title }}</span>
              <span class="shrink-0 text-xs rc-muted truncate max-w-[45%]">👍 {{ s.upBy.join('、') }}</span>
            </li>
          </ol>
          <div v-if="recap.letdowns.length" class="mt-3 pt-3 border-t rc-line">
            <div class="text-[12px] rc-muted mb-1">踩雷</div>
            <div v-for="s in recap.letdowns" :key="s.id" class="flex items-center gap-2 text-sm py-0.5">
              <span class="flex-1 min-w-0 truncate">{{ s.title }}</span>
              <span class="shrink-0 text-xs rc-muted truncate max-w-[45%]">👎 {{ s.downBy.join('、') }}</span>
            </div>
          </div>
        </section>

        <!-- 旅伴語錄 -->
        <section v-if="recap.quotes.length" class="rounded-[18px] rc-dark px-5 py-4" data-test="recap-quotes">
          <h2 class="text-lg font-black">{{ recap.quotes.length > 1 ? '旅伴語錄' : '這趟說過的話' }}</h2>
          <figure v-for="q in recap.quotes" :key="q.uid" class="mt-3">
            <blockquote class="text-[15px] leading-relaxed">「{{ q.text }}」</blockquote>
            <figcaption class="mt-1 text-[12px] rc-gold">— {{ q.name }}・{{ shortDate(q.date) }}</figcaption>
          </figure>
        </section>

        <!-- 沒寫日記時的提示 -->
        <section v-if="!recap.stats.diaries" class="rounded-[18px] rc-card px-4 py-3.5 text-sm rc-body" data-test="recap-no-diary">
          <font-awesome-icon icon="fa-solid fa-pen-to-square" class="rc-accent" />
          旅途中每天在「今天」頁寫一分鐘日記（照片、一句話、每站讚雷），回顧就會多出照片、語錄和愛店排行。
        </section>

        <!-- 下次還想去 -->
        <section v-if="recap.wishlist.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-wishlist">
          <h2 class="text-lg font-black">下次還想去</h2>
          <p class="text-[13px] rc-muted">這趟攻略裡還沒去成的地方</p>
          <ul class="mt-2 flex flex-col">
            <li v-for="w in recap.wishlist.slice(0, 8)" :key="w.key" class="flex items-center gap-3 py-2 border-b rc-line last:border-0">
              <img v-if="w.thumb" :src="w.thumb" alt="" class="w-11 h-11 rounded-lg object-cover shrink-0" loading="lazy" />
              <span v-else class="w-11 h-11 rounded-lg rc-track flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-location-dot" class="rc-muted" /></span>
              <span class="flex-1 min-w-0">
                <span class="block font-bold truncate">{{ w.title }}</span>
                <span class="block text-xs rc-muted truncate">{{ w.desc }}</span>
              </span>
              <span v-if="w.must" class="shrink-0 text-xs font-bold rc-bad">一定要 {{ w.must }}</span>
              <span v-else-if="w.love" class="shrink-0 text-xs font-bold rc-accent">想去 {{ w.love }}</span>
            </li>
          </ul>
          <RouterLink to="/guides" class="mt-2 inline-flex items-center gap-1 text-sm font-bold rc-accent">看全部攻略<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px]" /></RouterLink>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { diary, diaryName, MOODS } from '../services/diary'
import { tallyOf } from '../services/ideaPool'
import { buildRecap, type RecapDay } from '../utils/recap'
import { tripPhase } from '../utils/today'
import RecapMap from '../components/recap/RecapMap.vue'
import { dayColor } from '../components/recap/recapColors'

const store = useTripStore()
const list = useTripListStore()

const people = computed(() => Math.max(1, store.travelers.length))
const travelerNames = computed(() => store.travelers.map(id => store.travelerNames[id] || id))

const recap = computed(() => buildRecap({
  title: store.title,
  startDate: store.startDate,
  days: store.days,
  expenses: store.expenses,
  currencies: store.currencies,
  base: store.settings.currency || 'JPY',
  categories: store.categories,
  budget: store.settings.budget,
  people: people.value,
  diaries: Object.values(diary.entries),
  guides: store.attractionGuides,
  scoreOf: (id) => tallyOf(id),
  nameOf: (uid, fallback) => diaryName(uid, fallback),
}))

const isExample = computed(() => list.isPristineExample(list.activeTripId))
const isPreview = computed(() => tripPhase(store.startDate, store.days.length, new Date()).phase !== 'after')

const shortDate = (iso: string) => iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : ''
const dateRange = computed(() => {
  const { startDate, endDate } = recap.value
  if (!startDate) return ''
  return startDate === endDate ? `${startDate.slice(0, 4)}/${shortDate(startDate)}` : `${startDate.slice(0, 4)}/${shortDate(startDate)}–${shortDate(endDate)}`
})

const statTiles = computed(() => {
  const s = recap.value.stats
  return [
    { icon: 'fa-solid fa-calendar-days', value: s.days, label: '天' },
    { icon: 'fa-solid fa-location-dot', value: s.stops, label: '個地方' },
    { icon: 'fa-solid fa-route', value: s.km.toLocaleString(), label: '公里（直線）' },
    { icon: 'fa-solid fa-train', value: s.transportTypes.length, label: '種交通方式' },
    { icon: 'fa-solid fa-pen-to-square', value: s.diaries, label: '篇日記' },
    { icon: 'fa-solid fa-image', value: s.photos, label: '張照片' },
  ]
})

const hasMap = computed(() => recap.value.days.some(d => d.stops.some(s => s.lat != null)))
const VISIT = new Set(['fun', 'food', 'shop'])
const visitCount = (d: RecapDay) => d.stops.filter(s => VISIT.has(s.category)).length
const stopLine = (d: RecapDay) => d.stops.filter(s => VISIT.has(s.category)).slice(0, 3).map(s => s.title).join('・') || '自由活動'

const moodEmoji = (id: string) => MOODS.find(m => m.id === id)?.emoji || '📝'
const moodLabel = (id: string) => MOODS.find(m => m.id === id)?.label || '日記'

const base = computed(() => store.settings.currency || 'JPY')
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
const budgetDiff = computed(() => recap.value.spend.budgetTotal ? recap.value.spend.budgetTotal - recap.value.spend.total : null)
</script>

<style scoped>
/* 回顧頁的顏色集中在這裡（之後做深色模式只要換這組） */
.recap {
  --rc-bg: #FDFCF6;
  --rc-text: #33312D;
  --rc-body: #55504A;
  --rc-muted: #6E695F;
  --rc-card: #FFFFFF;
  --rc-line: #EDE6D3;
  --rc-track: #F1EDE2;
  --rc-dark: #2E2C29;
  --rc-accent: #C99A12;
  --rc-gold: #F3D06B;
  --rc-good: #3E7A35;
  --rc-bad: #B5473A;
  background: var(--rc-bg);
  color: var(--rc-text);
}
.rc-card { background: var(--rc-card); border: 1px solid var(--rc-line); }
.rc-dark { background: var(--rc-dark); color: #fff; }
.rc-muted { color: var(--rc-muted); }
.rc-body { color: var(--rc-body); }
.rc-accent { color: var(--rc-accent); }
.rc-gold { color: var(--rc-gold); }
.rc-good { color: var(--rc-good); }
.rc-bad { color: var(--rc-bad); }
.rc-line { border-color: var(--rc-line); }
.rc-track { background: var(--rc-track); }
.rc-bar { background: linear-gradient(90deg, #E6B422, #F3A33A); }
.rc-chip { background: var(--rc-track); color: var(--rc-body); }
.rc-photo { background: var(--rc-track); }
</style>
