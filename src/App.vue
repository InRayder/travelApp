<template>
  <div
    class="app-root h-[100dvh] flex relative overflow-hidden text-jp-dark font-sans bg-pattern-seigaiha"
    :class="[layoutMode === 'tablet-landscape' ? 'flex-row' : 'flex-col', `layout-${layoutMode}`]"
  >
    <!-- 手機每一頁都是一樣矮的頁首，加底部導覽；iPad／桌面改用 TabletNav -->
    <!-- 手札、五步規劃整個畫面都自己用，不放導覽；左上角可以返回 -->
    <div v-if="isPhone && !isFullPage" class="no-print shrink-0">
      <AppHeader v-if="phoneHead && !ownHeader" v-bind="phoneHead" />
      <div v-else-if="ownHeader" class="h-[env(safe-area-inset-top)] bg-[#FDFCF6]"></div>
      <component
        :is="readOnly.unlock ? 'button' : 'div'"
        v-if="readOnly"
        :type="readOnly.unlock ? 'button' : undefined"
        class="w-full px-5 bg-[#F3E7CA] text-[13px] font-bold text-jp-dark flex items-center gap-2"
        :class="readOnly.unlock ? 'h-11' : 'h-8'"
        data-test="readonly-badge"
        @click="readOnly.unlock && openArchive(store.id)"
      >
        <font-awesome-icon :icon="readOnly.icon" class="text-xs" />{{ readOnly.text }}<span v-if="readOnly.unlock" class="ml-auto underline">解除封存</span>
      </component>
      <div v-if="exampleBand" class="bg-[#FDFCF6] px-3.5 pt-1.5 pb-1"><ExampleBand :trial="onTrial" @again="store.openFirstScreen()" @copy="openCopy(tripListStore.activeTripId)" /></div>
    </div>
    <div v-if="!isPhone && !isFullPage" class="no-print shrink-0 flex"><TabletNav :mode="layoutMode" /></div>
    <div class="view-port flex-1 min-w-0 overflow-hidden relative"> <!-- 內距由視圖處理 (Padding handled by views) -->
      <RouterView />
      <!-- 頁面還在下載：馬上給提示，不然看起來像沒按到 -->
      <div v-if="routeLoading" class="no-print absolute inset-0 z-40 flex items-center justify-center bg-[#FDFCF6]/80" role="status" data-test="route-loading">
        <span class="px-4 h-11 rounded-full bg-white shadow-md text-sm font-bold text-jp-dark flex items-center"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-2" />載入中…</span>
      </div>
      <!-- iPad、電腦：不能改的時候放在左下角（手機在頁首下面） -->
      <component
        :is="readOnly.unlock ? 'button' : 'div'"
        v-if="readOnly && !isPhone"
        :type="readOnly.unlock ? 'button' : undefined"
        class="no-print absolute left-3 z-30 px-3 rounded-full bg-[#F3E7CA]/95 border border-[#E6B422]/60 text-xs font-bold text-jp-dark shadow-sm flex items-center gap-1.5"
        :class="[readOnly.unlock ? 'min-h-11' : 'pointer-events-none py-1.5', layoutMode === 'tablet-portrait' ? 'bottom-28' : 'bottom-3']"
        data-test="readonly-badge"
        @click="readOnly.unlock && openArchive(store.id)"
      >
        <font-awesome-icon :icon="readOnly.icon" class="text-[11px]" />{{ readOnly.text }}<span v-if="readOnly.unlock" class="underline">解除</span>
      </component>
      <div v-if="exampleBand && !isPhone" class="no-print absolute left-3 z-30" :class="layoutMode === 'tablet-portrait' ? 'bottom-28' : 'bottom-3'"><ExampleBand :trial="onTrial" @again="store.openFirstScreen()" @copy="openCopy(tripListStore.activeTripId)" /></div>
    </div>
    
    <div class="no-print"><GlobalNotification /><ScopeSheet /><LegalSheet /></div>
    <WaitOverlay v-if="!isConsent" />
    <!-- 預覽版標記：裝到手機時跟正式版分得出來 -->
    <div
      v-if="previewText"
      class="no-print pointer-events-none fixed top-[max(4px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[60] px-2.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold shadow"
      data-test="preview-badge"
    >{{ previewText }}</div>
    
    <div v-if="isPhone && !isConsent" class="no-print">
      <BottomNav v-if="!isFullPage" />
      <PhoneHost :bar="!isFullPage" />
    </div>
    <div class="no-print">
      <SettingsModal :isOpen="store.isSettingsOpen" @close="store.setSettingsOpen(false)" />
      <AiSnapModal v-if="aiAvailable" />
      <TicketBox />
      <ParkSheet />
      <MeetSheet />
      <LetterOver v-if="letterBox.queue.length" />
      <SoloOver v-else-if="soloBox.open" />
      <ArriveSheet v-if="arrive.ask" />
      <ArriveView v-if="arrive.show" />
      <LotSheet v-if="lotSheet.open || lotUsed" />
      <ShowCards />
      <OrderImportModal />
      <TripListImport v-if="listImportOpen || listImportUsed" />
      <AiAssistantModal 
      v-if="aiAvailable"
      :isOpen="store.isAiAssistantOpen"
      @close="store.isAiAssistantOpen = false"
      @open-settings="store.setSettingsOpen(true)"
    />
    </div>
    
    <!-- AI Assistant FAB：只有 iPad、電腦有，行程頁不放，會蓋到內容。手機從「更多」或阿琵打開 -->
    <button
      v-if="aiAvailable && !isPhone && !isFullPage && !isMyPage && route.path !== '/'"
      @click="store.isAiAssistantOpen = true"
      :class="layoutMode === 'tablet-portrait' ? 'bottom-28 right-6' : 'bottom-24 right-4'"
      class="no-print fixed z-40 w-14 h-14 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
      aria-label="AI 助理"
    >
      <font-awesome-icon icon="wand-magic-sparkles" class="text-xl" />
    </button>

    <div class="no-print">
      <InstallPrompt v-if="!isConsent && !isLegal && !store.isOnboardingOpen && !store.tour && !fools.open && !holdInstall" />
      <IntroFilm v-if="store.isOnboardingOpen" :replay="store.onboardingReplay" @close="closeIntro" />
      <ReadySheet v-if="firstRun.ready && !isConsent && !isLegal" @close="closeReady" />
      <FoolsFilm v-if="fools.open" :egg="fools.from === 'egg'" @started="onFoolsStarted" @close="fools.open = false" />
      <TourGuide v-if="!isConsent && !isLegal && store.tour && !store.isOnboardingOpen && !store.isSettingsOpen" @close="closeTour" />
      <TripSwitcherModal :isOpen="tripsOpen" @close="tripsOpen = false" />
      <ArchiveModal />
      <CopyTripModal />
      <CloudMigrationModal v-if="authStore.configured && !isConsent && !isLegal && !firstRun.ready" />
      <JoinTripModal v-if="authStore.configured" />
      <PageLinkModal v-if="authStore.configured && pendingPage.code && !pendingInvite.code" />
      <TripLinkModal v-if="authStore.configured && pendingTrip.code && !pendingInvite.code && !pendingPage.code" />
      <TravelerPickModal v-if="authStore.configured && !isConsent && !isLegal" />
    </div>
  </div>
  <SpeedInsights />
</template>

<script setup lang="ts">
import LegalSheet from './components/LegalSheet.vue'
import ScopeSheet from './components/scope/ScopeSheet.vue'
import { PAGE_SCOPE, startScope } from './composables/useScope'
import { computed, defineAsyncComponent, h, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { installPayProfileSync } from './services/payProfile'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { tripPhase } from './utils/today'
import { getOpenPage } from './utils/openPage'
import { fools, markFoolsFound, openFools } from './composables/useFools'
import { isFoolsPreview, markFoolsSeen, shouldPlayFools } from './utils/fools'
import { useTripStore } from './stores/trip.ts'
import { useTripListStore } from './stores/tripList.ts'
import AppHeader from './components/AppHeader.vue'
import { MENU_ITEMS } from './data/menuItems'
import BottomNav from './components/BottomNav.vue'
import PhoneHost from './components/phone/PhoneHost.vue'
import { openFind, ownHeader } from './composables/usePhone'
import TripSwitcherModal from './components/TripSwitcherModal.vue'
import ArchiveModal from './components/ArchiveModal.vue'
import CopyTripModal from './components/CopyTripModal.vue'
import TripLinkModal from './components/TripLinkModal.vue'
import { copyDialog, openCopy } from './services/copyTrip'
import { canArchive, openArchive } from './services/archive'
import SettingsModal from './components/SettingsModal.vue'
import AiAssistantModal from './components/AiAssistantModal.vue'
import AiSnapModal from './components/AiSnapModal.vue'
import OrderImportModal from './components/orders/OrderImportModal.vue'
import { listImportOpen } from './composables/useListImport'
import TicketBox from './components/ticket/TicketBox.vue'
import ParkSheet from './components/parked/ParkSheet.vue'
import MeetSheet from './components/meet/MeetSheet.vue'
import { FIRST_PATH, checkReady, endFirstRun, position, firstRun, holdInstall, loadFirstRun, onTrial, startFirstRun, trying, type FirstChoice } from './services/firstRun'
import { letterBox, startSecret } from './services/secret'
import { soloBox, startSolo } from './services/solo'
import ShowCards from './components/showcard/ShowCards.vue'
import { useRouteLoading } from './composables/useRouteLoading'
import { startWait } from './composables/useWait'
import WaitOverlay from './components/WaitOverlay.vue'
import { openAiSnap } from './composables/useAiSnap'
import ExampleBand from './components/intro/ExampleBand.vue'
import InstallPrompt from './components/InstallPrompt.vue'
// 開場影片只在第一次打開（或重看）時才下載
/** 祕密行動的信：有信才下載 */
const LetterOver = defineAsyncComponent(() => import('./components/secret/LetterOver.vue'))
/** 到新地方拍一下、抵達動畫 */
const ArriveSheet = defineAsyncComponent(() => import('./components/arrive/ArriveSheet.vue'))
const ArriveView = defineAsyncComponent(() => import('./components/arrive/ArriveView.vue'))
const SoloOver = defineAsyncComponent(() => import('./components/secret/solo/SoloOver.vue'))
/** 按了才載入；用過就留著，關閉動畫才做得完 */
const TripListImport = defineAsyncComponent(() => import('./components/plan/TripListImport.vue'))
const listImportUsed = ref(false)
watch(listImportOpen, open => { if (open) listImportUsed.value = true })
/** 阿琵抽籤：阿琵的圖不小，按了才載入 */
const LotSheet = defineAsyncComponent(() => import('./components/lot/LotSheet.vue'))
const lotUsed = ref(false)
watch(() => lotSheet.open, open => { if (open) lotUsed.value = true })
const IntroFilm = defineAsyncComponent({
  loader: () => import('./components/intro/IntroFilm.vue'),
  delay: 0,
  // 下載中先鋪同色底，不會先閃過 App 畫面
  loadingComponent: { render: () => h('div', { class: 'fixed inset-0 z-[10000] bg-[#F3E7CA]' }) },
  // 下載不到（沒網路）就直接進 App，不擋路
  onError: (_e, _retry, fail) => { store.isOnboardingOpen = false; fail() }
})
// 愚人節影片：要播才下載
const FoolsFilm = defineAsyncComponent({
  loader: () => import('./components/fools/FoolsFilm.vue'),
  onError: (_e, _retry, fail) => { fools.open = false; fail() }
})
// 先看的、從彩蛋看的都不算，4 月 1 日還是會出現
const onFoolsStarted = () => {
  markFoolsFound()
  if (fools.from === 'day') markFoolsSeen(new Date())
}
let leavingFirst = false
const closeIntro = async (go?: FirstChoice) => {
  leavingFirst = true
  if (!store.onboardingReplay) {
    const from = firstRun.from
    // 先換好頁再收起來，才不會閃一下行程頁；換頁失敗（沒網路）就留在行程頁
    await startFirstRun(go).catch(e => console.warn('[firstRun]', e))
    if (go) await router.push(FIRST_PATH[go]).catch(() => {})
    // 本來就在那一頁，沒有換頁：返回鍵還是退到上次進來的地方
    if (from >= 0 && position() === firstRun.from) firstRun.from = from
  }
  store.completeOnboarding()
  leavingFirst = false
}
/** 排好第一趟自己的行程才問，問一次；瀏覽器的安裝提示這次也不再跳 */
const ReadySheet = defineAsyncComponent({
  loader: () => import('./components/intro/ReadySheet.vue'),
  onError: (_e, _retry, fail) => { firstRun.ready = false; fail() }
})
const closeReady = (settings?: string) => {
  endFirstRun()
  store.clearInstallPrompt()
  if (settings) store.setSettingsOpen(true, settings)
}
// 實際導覽：要用時才下載；下載不到就算了，不擋路
const TourGuide = defineAsyncComponent({
  loader: () => import('./components/tour/TourGuide.vue'),
  onError: (_e, _retry, fail) => { store.tour = false; fail() }
})
const tripsOpen = ref(false)
const closeTour = (openTrips: boolean) => {
  store.endTour()
  tripsOpen.value = openTrips
}
import { previewLabel } from './utils/buildInfo'
const previewText = previewLabel()
import GlobalNotification from './components/GlobalNotification.vue'
import TabletNav from './components/tablet/TabletNav.vue'
import CloudMigrationModal from './components/CloudMigrationModal.vue'
import JoinTripModal from './components/JoinTripModal.vue'
import PageLinkModal from './components/pages/PageLinkModal.vue'
import { capturePageLink, pendingPage } from './services/pageLinks'
import { captureTripLink, pendingTrip } from './services/tripLinks'
import TravelerPickModal from './components/TravelerPickModal.vue'
import { captureInviteFromUrl, pendingInvite } from './services/inviteLink'
import { startBadge } from './services/appBadge'
import { pushState, scheduleTripChanged, syncReminders } from './services/pushReminders'
import { captureAiInviteFromUrl, clearPendingAiInvite, pendingAiInvite } from './services/aiInviteLink'
import { aiAccess, redeemAiInvite } from './services/aiProxy'
import { useNotificationStore } from './stores/notification'
import { useAuthStore } from './stores/auth'
import { sweepTrash } from './services/trash'
import { onTripUploaded, syncActiveTrip, syncState } from './services/cloudSync'
import { loadLine, unseenItems, wasLinked } from './services/lineLink'
import { APP_NAMES } from '../shared/connector'
import { checkLinked, connectorState, loadProposals } from './services/connectorLink'
import { startIdeaPool } from './services/ideaPool'
import { sharerName, startPageShares, takenFrom } from './services/pageShares'
import { useLayoutMode } from './composables/useLayoutMode'
import { useAiAvailable } from './composables/useAiAvailable'
import { startDiary } from './services/diary'
import { startActual } from './services/actual'
import { startRefunds } from './services/refunds'
import { startMyLists } from './services/myLists'
import { startTickets } from './services/tickets'
import { startParked } from './services/parked'
import { arrive, startArrive } from './services/arrive'
import { meetName, startMeet } from './services/meet'
import { whenText } from './utils/meet'
import { lotSheet } from './composables/useLots'
import { startRates } from './services/rates'
import { startStamps } from './services/stampBox'
import { startPassport } from './services/passport'
import { startWardrobe } from './services/wardrobe'
import { startCollection } from './services/collection'
import { startMenu } from './services/menu'
import { startExamplePages } from './services/examplePages'
import { newBookDrafts } from './services/bookPages'
import { newScripts } from './services/scriptBooks'
import { startLongGame } from './services/longGame'
import { newDrafts, startPages, syncPages } from './services/myPages'
import { startPhraseSync } from './services/phraseSync'

import { SpeedInsights } from "@vercel/speed-insights/vue"

const store = useTripStore()
const notify = useNotificationStore()
const tripListStore = useTripListStore()
const authStore = useAuthStore()
const { mode: layoutMode, isPhone } = useLayoutMode()
const route = useRoute()
const router = useRouter()
const routeLoading = useRouteLoading(router)
/** 跨所有旅行的頁面 */
const isCrossTrip = computed(() => ['/passport', '/wardrobe', '/help', '/connect'].includes(route.path) || isMyPage.value)
/** 我的頁面：右下角要留給頁面自己用，不放 AI 按鈕 */
const isMyPage = computed(() => /^\/pages(\/|$)/.test(route.path))
/** Claude 的授權頁：人是從那邊過來的，按完就回去，其他視窗都先不要出現 */
const isConsent = computed(() => route.path === '/connect' && 'client_id' in route.query)
/** 隱私權政策、條款：誰都能直接打開看，不放別的東西擋住 */
const isLegal = computed(() => route.path.startsWith('/legal'))
/** 整個畫面都給它用的頁面：不放頁首、導覽和 AI 按鈕 */
const isFullPage = computed(() => route.path === '/journal' || route.path === '/plan' || isConsent.value || isLegal.value)
/** 手機頁首寫什麼：頁名跟選單用同一個。自己的頁面（/pages/…）有自己的頁首，不放 */
const phoneHead = computed(() => {
  const title = route.path === '/connect' ? 'AI 提的修改' : route.path === '/vjw' ? '入境日本' : MENU_ITEMS.find(i => i.to === route.path)?.label
  if (!title) return null
  return { title, trip: !isCrossTrip.value, note: ['/passport', '/wardrobe'].includes(route.path) ? '所有旅行' : undefined, scope: route.path === '/checklist' && store.listsSplit ? undefined : PAGE_SCOPE[route.path] }
})
const aiAvailable = useAiAvailable()
/** 這趟不能改的原因：封存了，或自己沒有編輯權限。跨所有旅行的頁面不用提 */
const readOnly = computed(() => {
  if (store.canEditTrip || isFullPage.value || isCrossTrip.value) return null
  if (store.isArchived) return { icon: 'fa-solid fa-box-archive', text: '已封存，只能看', unlock: canArchive(tripListStore.trips.find(t => t.id === store.id)) }
  return store.canEditExpenses
    ? { icon: 'fa-solid fa-wallet', text: '共用行程：只能記帳', unlock: false }
    : { icon: 'fa-solid fa-eye', text: '共用行程：只能檢視', unlock: false }
})

/** 開著範例行程就一直寫著，改過也一樣；複製出來的才不寫 */
const exampleBand = computed(() => !!tripListStore.activeTrip?.example && !readOnly.value && !isFullPage.value && !isCrossTrip.value && !store.isOnboardingOpen)
/** 還有朋友給的東西沒看完 */
const linkBusy = computed(() => !!(pendingInvite.code || pendingPage.code || pendingTrip.code || copyDialog.open))
// 看了朋友的連結卻說先不要：手上還是只有範例，這時才出現第一個畫面
watch(linkBusy, (busy, was) => { if (was && !busy && route.path === '/') store.checkOnboarding() })
// 在第一個畫面登入，拿回以前的行程：直接打開，不用再選
watch(() => tripListStore.activeTripId, id => { if (store.isOnboardingOpen && !store.onboardingReplay && !leavingFirst && tripListStore.trips.length > 1 && !tripListStore.isPristineExample(id)) store.completeOnboarding() })
// 手機的返回鍵一路退回去，也會回到第一個畫面
router.afterEach(() => { if (trying.value && firstRun.from >= 0 && position() === firstRun.from && !leavingFirst) store.openFirstScreen() })
watch(() => [route.path, tripListStore.activeTripId], () => checkReady(route.path), { flush: 'post' })

const handleInstallPrompt = (e: Event) => {
  // Prevent the mini-infobar from appearing on mobile
  e.preventDefault()
  // Stash the event so it can be triggered later.
  store.setInstallPrompt(e)
}

function stripInviteParams() {
  const query = { ...router.currentRoute.value.query }
  if (!['invite', 'ai', 'trip', 'page', 'copy', 'openExternalBrowser'].some(k => k in query)) return
  delete query.invite
  delete query.ai
  delete query.trip
  delete query.page
  delete query.copy
  delete query.openExternalBrowser
  void router.replace({ query, hash: router.currentRoute.value.hash })
}

onMounted(() => {
  // 先讀取（或建立）多行程索引，取得目前作用中的行程 id，再載入該行程的實際資料
  tripListStore.loadIndex()
  void sweepTrash()
  // 從旅伴動態通知打開（?trip=）：先切到那個行程
  const fromPush = new URLSearchParams(location.search).get('trip')
  if (fromPush && tripListStore.trips.some(t => t.id === fromPush)) tripListStore.setActiveTrip(fromPush)
  startBadge()
  store.loadData(tripListStore.activeTripId)
  loadFirstRun()
  void router.isReady().then(() => checkReady(route.path))
  startDiary()
  startActual()
  startRefunds()
  startMyLists()
  startTickets()
  startParked()
  startArrive()
  startRates()
  startStamps()
  // 旅行護照：行程結束後自動整理一份到自己的護照
  startPassport()
  // 圖鑑：到了新的地方就收集起來
  startCollection()
  startMenu()
  startPages()
  startPhraseSync()
  startExamplePages(() => route.path)
  // 收集到新裝扮時說一聲
  startWardrobe()
  // 個人收款帳號：登入後讀取，並同步到開著的雲端行程
  void installPayProfileSync()
  startIdeaPool()
  startScope(text => notify.add(text, 'info', 10000))
  startMeet(m => notify.add(`${meetName(m.by)}約 ${whenText(m.at, new Date())} 在「${m.place}」集合`, 'info', 8000))
  startSecret({
    letter: n => notify.add(`祕密行動：第 ${n} 封信打開了，到「今天」頁看`, 'info', 8000),
    ask: () => notify.add('祕密行動：有人拿著東西來問你，到「我的本子」選一句回答', 'info', 8000),
    reveal: () => notify.add('祕密行動：今晚揭曉了，打開來看', 'info', 8000),
  })
  startLongGame()
  startSolo()
  startPageShares(list => {
    // 清單就在眼前的話不用再說
    if (route.path !== '/pages') notify.add(`${sharerName(list[0])} ${takenFrom(list[0]) ? '更新了' : '分享了'}「${list[0].name}」${list.length > 1 ? `等 ${list.length} 頁` : ''}，到「更多 → 我的頁面」看`, 'info', 8000)
  })
  // 旅途中打開 App：首頁直接換成「今天」（設定 → 顯示與語音可以改成停在行程）
  void router.isReady().then(() => {
    // Android 捷徑：/today?snap=receipt|menu 直接打開 AI 拍拍
    const snap = route.query.snap
    if (snap === 'receipt' || snap === 'menu') {
      if (aiAvailable.value) openAiSnap(snap)
      router.replace({ path: route.path })
      return
    }
    // Android 捷徑「出示票券」：/today?find=ticket 列出有票券的站
    if (route.query.find === 'ticket') {
      if (isPhone.value) openFind('ticket')
      router.replace({ path: route.path })
      return
    }
    if (route.path === '/' && !Object.keys(route.query).length && getOpenPage() === 'today'
      && tripPhase(store.startDate, store.days.length, new Date()).phase === 'during') router.replace('/today')
  })
  // 從邀請連結打開：先處理加入行程，不跳出新手導覽
  captureInviteFromUrl()
  // 朋友用連結給的頁面、行程：先看那個，開場影片下次再播
  capturePageLink()
  captureTripLink()
  const aiFromLink = captureAiInviteFromUrl()
  // 路由第一次導覽會把原本的網址（含 ?invite=／?ai=）寫回去，等它好了再換成沒參數的網址，重新整理就不會再觸發
  void router.isReady().then(stripInviteParams)
  // AI 邀請連結：還沒登入就先帶到「帳號與同步」登入，登入後自動開通（只在剛點連結進來時提示）
  if (aiFromLink && pendingAiInvite.code && !pendingInvite.code) {
    notify.add('登入後就會自動開通 App 提供的 AI', 'info', 8000)
  }
  // 從 Claude 來的（授權、看修改）先讓他把事情做完，開場影片下次再播
  if (!pendingInvite.code && !pendingPage.code && !pendingTrip.code && location.pathname !== '/connect' && !location.pathname.startsWith('/legal')) {
    store.checkOnboarding()
    const now = new Date()
    if (shouldPlayFools({
      now,
      pathname: location.pathname,
      search: location.search,
      phase: tripPhase(store.startDate, store.days.length, now).phase,
      busy: store.isOnboardingOpen || store.tour,
      online: navigator.onLine,
      reducedMotion: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    })) openFools(isFoolsPreview(location.search) ? 'preview' : 'day')
  }
  window.addEventListener('beforeinstallprompt', handleInstallPrompt)
  // 雲端登入（沒設定 Firebase 時什麼都不做）
  void authStore.init()
})

// 旅途提醒：行程有改（或剛登入）就把提醒重新排好，5 秒內的連續修改只送一次
let pushSyncTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => [authStore.isSignedIn, pushState.enabled, store.startDate, store.destination.id, store.title, syncState.tripId, JSON.stringify(store.days.map(d => [d.lastTrain, d.events.map(e => [e.time, e.title, e.category, e.transports, e.stayInfo, e.booking])]))],
  ([signedIn, enabled]) => {
    clearTimeout(pushSyncTimer)
    if (!signedIn || !enabled) return
    pushSyncTimer = setTimeout(() => {
      syncReminders({ days: store.days, startDate: store.startDate, destinationId: store.destination.id, title: store.title, cloudId: syncState.tripId })
        .catch(e => console.warn('旅途提醒同步失敗', e))
    }, 5000)
  },
  { immediate: true }
)

// 連過 LINE 的：打開 App 時看看有沒有傳東西給阿琵，還沒看的提醒一次
watch(() => authStore.isSignedIn, signedIn => { if (signedIn) void remindLineItems() }, { immediate: true })
async function remindLineItems() {
  if (!wasLinked()) return
  await loadLine().catch(() => {})
  if (unseenItems.value && route.path !== '/share') notify.add(`LINE 傳來 ${unseenItems.value} 份還沒看，到「更多 → 放進來」打開`, 'info', 8000)
}

// 連了 Claude 的：打開或切回 App 時看看有沒有提新的修改，同一份只提醒一次
const PROPOSALS_CHECK_MS = 60_000
let proposalsCheckedAt = 0
const toldProposals = new Set<string>()
async function remindProposals() {
  if (document.hidden || !authStore.isSignedIn || route.path === '/connect' || Date.now() - proposalsCheckedAt < PROPOSALS_CHECK_MS) return
  proposalsCheckedAt = Date.now()
  if (!await checkLinked().catch(() => false)) return
  await Promise.all([loadProposals().catch(() => {}), syncPages()])
  const fresh = connectorState.proposals.filter(p => !toldProposals.has(p.id))
  fresh.forEach(p => toldProposals.add(p.id))
  if (fresh.length) notify.add(`${[...new Set(fresh.map(p => APP_NAMES[p.app]))].join('、')} 提了 ${fresh.length} 份${fresh.every(p => p.newTrip) ? '新行程' : '修改'}，到「設定 → 已連接的服務」看`, 'info', 8000)
  const drafts = newDrafts()
  if (drafts.length && !route.path.endsWith('/draft')) notify.add(`Claude 做好了「${drafts[0].name}」${drafts.length > 1 ? `等 ${drafts.length} 頁` : ''}，到「更多 → 我的頁面」預覽`, 'info', 8000)
  const book = newBookDrafts()
  if (book.length && route.path !== '/booklet') notify.add(`Claude 做好了口袋書的「${book[0].draft!.page.name}」${book.length > 1 ? `等 ${book.length} 頁` : ''}，到「更多 → 口袋書」看`, 'info', 8000)
  const plays = newScripts()
  if (plays.length && route.path !== '/secret') notify.add(`Claude 寫好了劇本「${'book' in plays[0] ? plays[0].book.t : plays[0].script.t}」${plays.length > 1 ? `等 ${plays.length} 本` : ''}，在「祕密行動」就能選`, 'info', 8000)
}
watch(() => authStore.isSignedIn, () => { void remindProposals() }, { immediate: true })
onMounted(() => document.addEventListener('visibilitychange', remindProposals))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', remindProposals))

// 雲端行程有改：請伺服器替開了提醒的旅伴重排（不用等他們自己打開 App）
onTripUploaded(id => scheduleTripChanged(id))

// AI 邀請連結：登入、讀到 AI 狀態後自動兌換（不用手動輸入邀請碼）
let redeemingAiInvite = false
let failedAiInvite = ''
watch(
  () => [pendingAiInvite.code, authStore.isSignedIn, aiAccess.checked] as const,
  async ([code, signedIn, checked]) => {
    if (!code || !signedIn || !checked || redeemingAiInvite || code === failedAiInvite) return
    if (aiAccess.hasAccess) {
      clearPendingAiInvite()
      return
    }
    if (!aiAccess.available) return
    redeemingAiInvite = true
    try {
      await redeemAiInvite(code)
      clearPendingAiInvite()
      notify.add('已開通 App 提供的 AI，所有 AI 功能都能用了', 'success', 6000)
    } catch (e) {
      // 失敗時打開設定讓使用者看到原因（邀請碼會預先填好）
      notify.add(`AI 邀請碼開通失敗：${e instanceof Error ? e.message : String(e)}`, 'error', 8000)
      failedAiInvite = code
      store.setSettingsOpen(true, 'ai')
    } finally {
      redeemingAiInvite = false
    }
  },
  { immediate: true }
)

// 切換行程時：雲端行程開始同步，本機行程停止同步
watch(() => tripListStore.activeTripId, () => { void syncActiveTrip() })

// 這台裝置第一次打開某個雲端行程：內容拿到前先擋住，免得在空白行程上改了又被雲端蓋掉
let firstLoaded: (() => void) | null = null
watch(() => syncState.firstLoad && !store.isOnboardingOpen && !fools.open, loading => {
  firstLoaded?.()
  firstLoaded = loading ? startWait('正在打開行程', '第一次在這台裝置打開，要先從雲端下載') : null
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
})
</script>
