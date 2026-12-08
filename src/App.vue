<template>
  <div
    class="app-root h-[100dvh] flex relative overflow-hidden text-jp-dark font-sans bg-pattern-seigaiha"
    :class="[layoutMode === 'tablet-landscape' ? 'flex-row' : 'flex-col', `layout-${layoutMode}`]"
  >
    <!-- 手機維持原本的頂部標題與底部導覽；iPad／桌面改用 TabletNav -->
    <div v-if="isPhone" class="no-print"><AppHeader /></div>
    <div v-else class="no-print shrink-0 flex"><TabletNav :mode="layoutMode" /></div>
    <div class="view-port flex-1 min-w-0 overflow-hidden relative" @scroll.capture="onViewScroll"> <!-- 內距由視圖處理 (Padding handled by views) -->
      <RouterView />
      <!-- 共用行程：沒有編輯權限時提示目前的身分 -->
      <div
        v-if="!store.canEditTrip"
        class="no-print pointer-events-none absolute bottom-3 left-3 z-30 px-3 py-1.5 rounded-full bg-[#F3E7CA]/95 border border-[#E6B422]/60 text-[11px] font-bold text-jp-dark shadow-sm flex items-center gap-1.5"
        data-test="readonly-badge"
      >
        <font-awesome-icon :icon="store.canEditExpenses ? 'fa-solid fa-wallet' : 'fa-solid fa-eye'" class="text-[10px]" />
        {{ store.canEditExpenses ? '共用行程：只能記帳' : '共用行程：只能檢視' }}
      </div>
    </div>
    
    <div class="no-print"><GlobalNotification /></div>
    
    <div v-if="isPhone" class="no-print"><BottomNav /></div>
    <div class="no-print">
      <SettingsModal :isOpen="store.isSettingsOpen" @close="store.setSettingsOpen(false)" />
      <AiSnapModal v-if="aiAvailable" />
      <AiAssistantModal 
      v-if="aiAvailable"
      :isOpen="store.isAiAssistantOpen"
      @close="store.isAiAssistantOpen = false"
      @open-settings="store.setSettingsOpen(true)"
    />
    </div>
    
    <!-- AI Assistant FAB -->
    <button
      v-if="aiAvailable && (isPhone || route.path !== '/')"
      @click="store.isAiAssistantOpen = true"
      :class="layoutMode === 'tablet-portrait' ? 'bottom-28 right-6' : 'bottom-24 right-4'"
      class="no-print fixed z-40 w-14 h-14 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
      aria-label="AI 助手"
    >
      <font-awesome-icon icon="wand-magic-sparkles" class="text-xl" />
    </button>

    <div class="no-print">
      <InstallPrompt v-if="!store.isOnboardingOpen" />
      <OnboardingModal :isOpen="store.isOnboardingOpen" @close="store.completeOnboarding()" />
      <CloudMigrationModal v-if="authStore.configured" />
      <JoinTripModal v-if="authStore.configured" />
      <TravelerPickModal v-if="authStore.configured" />
    </div>
  </div>
  <SpeedInsights />
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { tripPhase } from './utils/today'
import { useTripStore } from './stores/trip.ts'
import { useTripListStore } from './stores/tripList.ts'
import AppHeader from './components/AppHeader.vue'
import BottomNav from './components/BottomNav.vue'
import SettingsModal from './components/SettingsModal.vue'
import AiAssistantModal from './components/AiAssistantModal.vue'
import AiSnapModal from './components/AiSnapModal.vue'
import { openAiSnap } from './composables/useAiSnap'
import InstallPrompt from './components/InstallPrompt.vue'
import OnboardingModal from './components/OnboardingModal.vue'
import GlobalNotification from './components/GlobalNotification.vue'
import TabletNav from './components/tablet/TabletNav.vue'
import CloudMigrationModal from './components/CloudMigrationModal.vue'
import JoinTripModal from './components/JoinTripModal.vue'
import TravelerPickModal from './components/TravelerPickModal.vue'
import { captureInviteFromUrl, pendingInvite } from './services/inviteLink'
import { useAuthStore } from './stores/auth'
import { syncActiveTrip } from './services/cloudSync'
import { useLayoutMode } from './composables/useLayoutMode'
import { useAiAvailable } from './composables/useAiAvailable'

import { SpeedInsights } from "@vercel/speed-insights/vue"

const store = useTripStore()
const tripListStore = useTripListStore()
const authStore = useAuthStore()
const { mode: layoutMode, isPhone } = useLayoutMode()
const route = useRoute()
const router = useRouter()
const aiAvailable = useAiAvailable()

/**
 * 手機頁首：任何頁面往下捲就縮小，捲回頂端再展開（原本只有行程、攻略、記帳各自處理）。
 * 捲動事件不會冒泡，所以在外層用 capture 統一接；用兩個門檻避免頁首高度改變時來回跳動。
 */
let headerLockUntil = 0
const onViewScroll = (e: Event) => {
  if (!isPhone.value) return
  const el = e.target as HTMLElement
  if (!el || typeof el.scrollTop !== 'number') return
  // 頁首縮放動畫（約 300ms）期間容器高度一直在變，這段時間的捲動事件不理會
  if (Date.now() < headerLockUntil) return
  const room = el.scrollHeight - el.clientHeight
  if (!store.headerCollapsed) {
    // 內容要夠長：縮小後多出約 60px 高度，可捲距離會變短；不夠長就不縮，避免縮了又被彈回頂端而一直抽動
    if (el.scrollTop > 60 && room > 160) {
      store.setHeaderCollapsed(true)
      headerLockUntil = Date.now() + 400
    }
  } else if (el.scrollTop <= 8) {
    store.setHeaderCollapsed(false)
    headerLockUntil = Date.now() + 400
  }
}
watch(() => route.path, () => { store.setHeaderCollapsed(false) })

const handleInstallPrompt = (e: Event) => {
  // Prevent the mini-infobar from appearing on mobile
  e.preventDefault()
  // Stash the event so it can be triggered later.
  store.setInstallPrompt(e)
}

onMounted(() => {
  // 先讀取（或建立）多行程索引，取得目前作用中的行程 id，再載入該行程的實際資料
  tripListStore.loadIndex()
  store.loadData(tripListStore.activeTripId)
  // 旅途中打開 App：首頁直接換成「今天」
  void router.isReady().then(() => {
    // Android 捷徑：/today?snap=receipt|menu 直接打開 AI 拍拍
    const snap = route.query.snap
    if (snap === 'receipt' || snap === 'menu') {
      if (aiAvailable.value) openAiSnap(snap)
      router.replace({ path: route.path })
      return
    }
    if (route.path === '/' && !Object.keys(route.query).length
      && tripPhase(store.startDate, store.days.length, new Date()).phase === 'during') router.replace('/today')
  })
  // 從邀請連結打開：先處理加入行程，不跳出新手導覽
  captureInviteFromUrl()
  if (!pendingInvite.code) store.checkOnboarding()
  window.addEventListener('beforeinstallprompt', handleInstallPrompt)
  // 雲端登入（沒設定 Firebase 時什麼都不做）
  void authStore.init()
})

// 切換行程時：雲端行程開始同步，本機行程停止同步
watch(() => tripListStore.activeTripId, () => { void syncActiveTrip() })

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
})
</script>
