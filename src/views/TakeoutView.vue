<template>
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="takeout-view">
    <div class="max-w-[1080px] mx-auto px-5 pt-1 md:px-8 md:pt-[max(28px,env(safe-area-inset-top))] pb-36">
      <header class="hidden md:block mb-4">
        <div class="text-sm text-[#6E695F] truncate">{{ store.title || '我的行程' }}</div>
        <h1 class="mt-0.5 text-[28px] font-black">把行程帶出去</h1>
      </header>

      <div class="grid gap-4 items-start lg:grid-cols-2">
        <!-- 行事曆 -->
        <section class="card" data-test="takeout-calendar">
          <h2 class="card-title"><span class="card-icon bg-[#DCE9F4] text-[#23577F]"><font-awesome-icon icon="fa-solid fa-calendar-days" /></span>加到行事曆</h2>

          <template v-if="cloudId">
            <p class="hint">整趟行程會出現在你的行事曆，之後改行程也會跟著更新。</p>
            <template v-if="url">
              <a v-if="device === 'iphone'" :href="webcalUrl(url)" class="btn btn-main" data-test="cal-apple"><font-awesome-icon icon="fa-solid fa-calendar-plus" />加到 iPhone 行事曆</a>
              <a v-else-if="device === 'computer'" :href="googleAddUrl(url)" target="_blank" rel="noopener noreferrer" class="btn btn-main" data-test="cal-google"><font-awesome-icon icon="fa-solid fa-calendar-plus" />加到 Google 行事曆</a>
              <button type="button" class="btn" :class="device === 'android' ? 'btn-main' : 'btn-plain'" data-test="cal-copy" @click="copy(url, '網址已複製')"><font-awesome-icon icon="fa-solid fa-copy" />複製網址</button>
              <a v-if="device === 'computer'" :href="webcalUrl(url)" class="btn btn-plain" data-test="cal-webcal">加到 Apple 行事曆或 Outlook</a>

              <div v-if="device !== 'computer'" class="mt-3 rounded-xl bg-[#FBF8EF] p-3 text-sm leading-relaxed" data-test="cal-google-steps">
                <strong>用 Google 行事曆：第一次要用電腦加</strong>
                <ol class="mt-1 pl-5 list-decimal text-[#6E695F]">
                  <li>把複製的網址傳到電腦，例如貼到 LINE 的 Keep 筆記。</li>
                  <li>電腦打開 calendar.google.com，左邊「其他日曆」按「＋」，選「加入日曆網址」。</li>
                  <li>貼上網址。之後手機的 Google 行事曆就看得到。</li>
                </ol>
              </div>
              <p class="hint">更新要等行事曆自己來抓，Google 可能要好幾個小時。當天臨時改的，請看 App。</p>
            </template>

            <label class="mt-3 flex items-start gap-3 cursor-pointer">
              <input type="checkbox" class="mt-0.5 w-5 h-5 accent-[#E6B422] shrink-0" :checked="notes" :disabled="busy" data-test="cal-notes" @change="changeNotes(($event.target as HTMLInputElement).checked)">
              <span class="text-sm"><strong class="block">也放每一站的備註</strong><span class="text-[#6E695F]">拿到網址的人都看得到，備註有寫訂位代號或電話就不要開。</span></span>
            </label>

            <button v-if="!url" type="button" class="btn btn-main" :disabled="busy" data-test="cal-create" @click="create(false)">
              <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-link'" :class="{ 'animate-spin': busy }" />產生我的行事曆網址
            </button>
            <p v-if="!url && others" class="hint" data-test="cal-others">你在別台裝置已經加過這趟（{{ others }} 條網址）。同一個行事曆帳號不用再加。</p>
            <button v-if="url" type="button" class="mt-3 text-sm font-bold text-[#8A6A00] underline underline-offset-2 disabled:opacity-50" :disabled="busy" data-test="cal-renew" @click="askRenew">網址外流了，換一條</button>
          </template>

          <template v-else>
            <p class="hint">{{ auth.user ? '這趟只存在這台裝置，沒辦法自動更新。可以先下載檔案，匯入行事曆一次；想自動更新，到「帳號與同步」把行程上傳。' : '沒登入時可以下載檔案，匯入行事曆一次。登入並上傳行程後，才能跟著行程自動更新。' }}</p>
            <button type="button" class="btn btn-main" data-test="cal-download" @click="download"><font-awesome-icon icon="fa-solid fa-download" />下載行事曆檔</button>
            <button type="button" class="btn btn-plain" data-test="cal-account" @click="store.setSettingsOpen(true, 'account')">{{ auth.user ? '打開「帳號與同步」' : '登入' }}</button>
            <p class="hint">iPhone 打開檔案就能加入。Google 行事曆要用電腦，從「設定 → 匯入」選這個檔案。</p>
          </template>
          <p v-if="error" class="mt-2 text-sm text-red-600" role="alert" data-test="cal-error">{{ error }}</p>
        </section>

        <WallpaperCard />
        <TripLinkCard v-if="auth.configured" />

        <!-- LINE 和地圖：都是一次一天 -->
        <section class="card" data-test="takeout-day">
          <div v-if="store.days.length" class="flex flex-wrap gap-2" role="group" aria-label="選哪一天">
            <button
              v-for="(_, i) in store.days" :key="i" type="button"
              class="h-10 px-3 rounded-xl text-sm font-bold border"
              :class="i === day ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#E4DCC6]'"
              :aria-pressed="i === day" :data-test="`takeout-day-${i}`" @click="day = i"
            >{{ dayLabel(store.startDate, i) }}</button>
          </div>

          <h2 class="card-title mt-5"><span class="card-icon bg-[#D9F2C6] text-[#2F6B1B]"><font-awesome-icon icon="fa-solid fa-comment" /></span>傳到 LINE</h2>
          <div v-if="transfers.length" class="mt-3 grid grid-cols-2 rounded-xl bg-[#F1ECDD] p-1 text-sm font-bold" role="group" aria-label="傳什麼">
            <button v-for="k in (['day', 'settle'] as const)" :key="k" type="button" class="h-9 rounded-lg" :class="what === k ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="what === k" :data-test="`line-${k}`" @click="what = k">{{ k === 'day' ? '這天的行程' : '結算結果' }}</button>
          </div>
          <pre class="mt-3 max-h-56 overflow-y-auto rounded-xl bg-[#FBF8EF] p-3 text-sm leading-relaxed whitespace-pre-wrap break-words font-sans" tabindex="0" aria-label="要傳的文字" data-test="line-text">{{ text }}</pre>
          <a v-if="device !== 'computer'" :href="lineShareUrl(text)" target="_blank" rel="noopener noreferrer" class="btn bg-[#2F6B1B] text-white" data-test="line-send">選 LINE 聊天室</a>
          <button type="button" class="btn" :class="device === 'computer' ? 'btn-main' : 'btn-plain'" data-test="line-copy" @click="copy(text, '文字已複製，貼到 LINE 就好')"><font-awesome-icon icon="fa-solid fa-copy" />複製文字</button>
          <p class="hint">{{ device === 'computer' ? '電腦版 LINE 不支援直接分享，複製後貼到聊天室。' : '選好聊天室、按下傳送才會送出去。' }}</p>

          <h2 class="card-title mt-6"><span class="card-icon bg-[#FBEFC9] text-[#6B5200]"><font-awesome-icon icon="fa-solid fa-map-location-dot" /></span>整天路線</h2>
          <div class="mt-3 grid grid-cols-3 rounded-xl bg-[#F1ECDD] p-1 text-sm font-bold" role="group" aria-label="怎麼走">
            <button v-for="(name, k) in MODES" :key="k" type="button" class="h-9 rounded-lg" :class="mode === k ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="mode === k" :data-test="`route-${k}`" @click="mode = k">{{ name }}</button>
          </div>
          <ul v-if="routes.length" class="mt-3 space-y-2">
            <li v-for="r in routes" :key="r.url">
              <a :href="r.url" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 min-h-12 rounded-xl border border-[#E4DCC6] bg-white px-3 py-2" data-test="route-link">
                <font-awesome-icon :icon="MODE_ICON[r.mode]" class="w-5 text-[#8A6A00]" />
                <span class="flex-1 min-w-0 text-sm"><strong class="block break-words">{{ r.stops.join(' → ') }}</strong><span class="text-[#6E695F]">{{ MODE_NAME[r.mode] }}{{ r.stops.length > 2 ? `，${r.stops.length} 站` : '' }}</span></span>
                <font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-xs text-[#8C877D]" />
              </a>
            </li>
          </ul>
          <p v-else class="hint" data-test="route-empty">這天沒有兩個以上有地點的站，排不出路線。</p>
          <p v-if="routes.length" class="hint">會打開 Google 地圖。手機一次最多看 5 站，搭車、搭船要一段一段看，所以會分成好幾個。搭飛機的不列。</p>
        </section>
      </div>
    </div>

    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" :showCancel="dialog.showCancel.value" @close="dialog.close" @confirm="dialog.confirm" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import WallpaperCard from '../components/takeout/WallpaperCard.vue'
import TripLinkCard from '../components/takeout/TripLinkCard.vue'
import { useConfirmModal } from '../composables/useConfirmModal'
import { calendarState, createFeed, deviceKind, feedUrl, googleAddUrl, loadFeeds, setFeedNotes, webcalUrl } from '../services/calendarFeed'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { calculateSettlement, expensesInCurrency } from '../utils/settlementUtil'
import { dayLabel, dayText, lineShareUrl, routeLinks, settlementText, type RouteMode } from '../utils/takeout'
import { tripPhase } from '../utils/today'
import { tripToIcs } from '../../shared/takeout.js'

const store = useTripStore()
const tripList = useTripListStore()
const auth = useAuthStore()
const notify = useNotificationStore()
const dialog = useConfirmModal()
const device = deviceKind()

// --- 行事曆 ---
const cloudId = computed(() => auth.user && tripList.activeTrip?.cloud ? tripList.activeTrip.id : '')
const url = computed(() => cloudId.value ? feedUrl(cloudId.value) : '')
const feedId = computed(() => calendarState.links[cloudId.value]?.id || '')
const feed = computed(() => calendarState.feeds.find(f => f.id === feedId.value))
const others = computed(() => calendarState.feeds.filter(f => f.tripId === cloudId.value && f.id !== feedId.value).length)
/** 還沒產生網址時先記著，產生時一起送 */
const wantNotes = ref(false)
const notes = computed(() => feed.value ? feed.value.notes : wantNotes.value)
const busy = ref(false)
const error = ref('')

watch(cloudId, (id) => {
  error.value = ''
  wantNotes.value = false
  // 讀不到清單時照樣能用這台記得的網址
  if (id) void loadFeeds().catch(() => {})
}, { immediate: true })

async function run(job: () => Promise<void>) {
  busy.value = true
  error.value = ''
  try {
    await job()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '連不上，請再試一次'
  } finally {
    busy.value = false
  }
}

const create = (renew: boolean) => run(() => createFeed(cloudId.value, { notes: notes.value, renew }))
const askRenew = () => dialog.open('換一條新網址？', '這趟之前的網址會全部失效，已經加到行事曆的也不會再更新，要用新網址重新加一次。', () => {
  void create(true).then(() => { if (!error.value) notify.add('已換成新網址，舊的不能用了', 'success') })
})
async function changeNotes(on: boolean) {
  wantNotes.value = on
  if (feedId.value) await run(() => setFeedNotes(feedId.value, on))
}

function download() {
  const ics = tripToIcs(
    { title: store.title, startDate: store.startDate, destinationId: store.destination.id, days: store.days },
    { tripId: tripList.activeTripId.replace(/[^\w-]/g, ''), homeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  )
  const href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `${(store.title || '行程').replace(/[\\/:*?"<>|]/g, ' ')}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

async function copy(value: string, done: string) {
  try {
    await navigator.clipboard.writeText(value)
    notify.add(done, 'success')
  } catch {
    notify.add('瀏覽器不讓 App 複製，請再試一次', 'error')
  }
}

// --- 一天的行程：LINE 和地圖共用 ---
const phase = tripPhase(store.startDate, store.days.length, new Date())
const day = ref(phase.phase === 'during' ? phase.dayIndex : 0)
watch(() => tripList.activeTripId, () => { day.value = 0 })

const what = ref<'day' | 'settle'>('day')
const base = computed(() => store.currencies[store.settings.currency] ? store.settings.currency : 'JPY')
/** 結算過就照鎖定的清單，已經轉的不再列，免得旅伴重複轉 */
const lock = computed(() => store.settlement)
const settleCurrency = computed(() => lock.value?.currency || base.value)
const transfers = computed(() => lock.value ? lock.value.transfers.filter((_, i) => !lock.value?.paid?.[String(i)])
  : calculateSettlement(expensesInCurrency(store.expenses, base.value, store.currencies), store.travelers, base.value).transfers)
const text = computed(() => what.value === 'settle' && transfers.value.length
  ? settlementText(store.title, transfers.value, store.nameOf, store.currencies[settleCurrency.value]?.symbol || `${settleCurrency.value} `)
  : dayText(store.title, store.startDate, store.days[day.value], day.value))

const MODES: Record<RouteMode, string> = { plan: '照行程', driving: '全部開車', walking: '全部走路' }
const MODE_NAME = { walking: '走路', driving: '開車', transit: '大眾運輸' }
const MODE_ICON = { walking: 'fa-solid fa-person-walking', driving: 'fa-solid fa-car', transit: 'fa-solid fa-train' }
const mode = ref<RouteMode>('plan')
const routes = computed(() => routeLinks(store.days[day.value]?.events || [], mode.value))
</script>

<style scoped>
.card { border-radius: 20px; background: #fff; border: 1px solid #EEE8D8; padding: 16px; min-width: 0; }
.card-title { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 900; }
.card-icon { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 16px; }
.hint { margin-top: 8px; font-size: 14px; line-height: 1.6; color: #6E695F; }
.btn { margin-top: 10px; width: 100%; min-height: 48px; padding: 0 16px; border-radius: 14px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 15px; font-weight: 800; }
.btn:disabled { opacity: .5; }
.btn-main { background: #E6B422; color: #2E2C29; }
.btn-plain { background: #fff; border: 1px solid #E4DCC6; }
</style>
