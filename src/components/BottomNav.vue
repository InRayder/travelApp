<template>
  <!-- 手機底部導覽：參考 iPad 直向的深色浮動膠囊，維持 3 個主項目＋更多 -->
  <nav
    aria-label="主選單"
    class="fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-50 flex gap-1 p-1.5 rounded-[22px] bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out"
    :style="layer(1)"
  >
    <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
      <button type="button" class="tab-item" :data-tour="`nav:${item.to}`" :class="isExactActive && !store.isSettingsOpen ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="go(navigate)">
        <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
      </button>
    </RouterLink>
    <button type="button" class="tab-item" data-tour="more" :class="isMoreActive || isMoreMenuOpen || store.isSettingsOpen ? 'is-active' : ''" :aria-expanded="isMoreMenuOpen" @click="toggleMoreMenu">
      <font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多
    </button>
  </nav>

  <!-- 更多選單遮罩 -->
  <Transition name="fade">
    <div 
      v-if="isMoreMenuOpen" 
      class="fixed inset-0 bg-black/30 z-[60] backdrop-blur-sm"
      :style="layer(2)"
      @click="closeMoreMenu"
    ></div>
  </Transition>

  <!-- 更多選單面板 (Action Sheet 風格) -->
  <Transition name="slide-up">
    <div 
      v-if="isMoreMenuOpen" 
      class="fixed bottom-0 left-0 right-0 z-[70] bg-white rounded-t-3xl shadow-2xl pb-safe overflow-hidden"
      :style="layer(3)"
    >
      <!-- 拉動條指示器 -->
      <div class="flex justify-center pt-3 pb-2">
        <div class="w-10 h-1 bg-gray-300 rounded-full"></div>
      </div>
      
      <!-- 選單項目：上面是「這趟旅行」的功能，下面是跨旅程的「我的」，避免搞混看的是哪一趟 -->
      <div class="max-h-[70dvh] overflow-y-auto">
        <div class="px-6 pb-1 pt-1 flex items-baseline gap-2 min-w-0">
          <h3 class="shrink-0 text-sm font-bold text-jp-dark">這趟旅行</h3>
          <span class="text-xs text-gray-500 truncate" data-test="more-trip-title">{{ store.title || '我的行程' }}</span>
        </div>
        <div class="px-4 pt-1 pb-3 grid grid-cols-4 gap-2">
          <template v-for="item in tripItems" :key="item.test">
            <RouterLink v-if="item.to" :to="item.to" custom v-slot="{ navigate, isActive }">
              <button type="button" class="more-item" :class="isActive ? item.active : 'text-gray-600 hover:bg-gray-50'" :data-test="item.test" @click="navigateAndClose(navigate)">
                <span class="more-icon" :class="isActive ? item.activeBg : 'bg-gray-100'"><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
                <span class="text-xs font-medium">{{ item.label }}</span>
              </button>
            </RouterLink>
            <button v-else type="button" class="more-item text-gray-600 hover:bg-gray-50" :data-test="item.test" @click="item.action?.()">
              <span class="more-icon bg-gray-100"><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
              <span class="text-xs font-medium">{{ item.label }}</span>
            </button>
          </template>
        </div>

        <div class="mx-6 border-t border-gray-100"></div>
        <div class="px-6 pt-3 pb-1 flex items-baseline gap-2">
          <h3 class="text-sm font-bold text-jp-dark">我的</h3>
          <span class="text-xs text-gray-500">跨所有旅行</span>
        </div>
        <div class="px-4 pt-1 pb-3 grid grid-cols-4 gap-2">
          <template v-for="item in myItems" :key="item.test">
            <RouterLink v-if="item.to" :to="item.to" custom v-slot="{ navigate, isActive }">
              <button type="button" class="more-item" :class="isActive ? item.active : 'text-gray-600 hover:bg-gray-50'" :data-test="item.test" @click="navigateAndClose(navigate)">
                <span class="more-icon" :class="isActive ? item.activeBg : 'bg-gray-100'"><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
                <span class="text-xs font-medium">{{ item.label }}</span>
              </button>
            </RouterLink>
            <button v-else type="button" class="more-item text-gray-600 hover:bg-gray-50" :data-test="item.test" @click="item.action?.()">
              <span class="more-icon bg-gray-100"><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
              <span class="text-xs font-medium">{{ item.label }}</span>
            </button>
          </template>
        </div>
      </div>

      <!-- 取消按鈕 -->
      <div class="px-4 pb-4">
        <button 
          @click="closeMoreMenu"
          class="w-full py-3 rounded-xl bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 transition-colors"
        >
          取消
        </button>
      </div>
    </div>
  </Transition>
  <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import { settingsLayer } from '../composables/useZIndex'
import { openAiSnap } from '../composables/useAiSnap'
import { useAiAvailable } from '../composables/useAiAvailable'
import TripSwitcherModal from './TripSwitcherModal.vue'

const route = useRoute()
const store = useTripStore()
const aiAvailable = useAiAvailable()

const isMoreMenuOpen = ref(false)
const isTripSwitcherOpen = ref(false)

const items = [
  { to: '/today', label: '今天', icon: 'fa-solid fa-sun' },
  { to: '/', label: '行程', icon: 'fa-solid fa-suitcase-rolling' },
  { to: '/guides', label: '攻略', icon: 'fa-solid fa-book-open' },
  { to: '/accounting', label: '記帳', icon: 'fa-solid fa-calculator' }
]

interface MoreItem { label: string; icon: string; test: string; to?: string; action?: () => void; active?: string; activeBg?: string }
const amber = { active: 'bg-amber-50 text-jp-mustard', activeBg: 'bg-amber-100' }
/** 只看目前這趟的功能 */
const tripItems = computed<MoreItem[]>(() => [
  { to: '/checklist', label: '清單', icon: 'fa-solid fa-list-check', test: 'more-checklist', ...amber },
  { to: '/conversation', label: '對話', icon: 'fa-solid fa-comments', test: 'more-conversation', active: 'bg-indigo-50 text-jp-indigo', activeBg: 'bg-indigo-100' },
  { to: '/booklet', label: '旅遊小冊', icon: 'fa-solid fa-book-bookmark', test: 'more-booklet', active: 'bg-teal-50 text-teal-500', activeBg: 'bg-teal-100' },
  { to: '/recap', label: '旅程回顧', icon: 'fa-solid fa-images', test: 'more-recap', ...amber },
  { to: '/journal', label: '旅行手札', icon: 'fa-solid fa-book-open-reader', test: 'more-journal', ...amber },
  ...(aiAvailable.value ? [{ label: 'AI 拍拍', icon: 'fa-solid fa-camera', test: 'more-ai-snap', action: () => { closeMoreMenu(); openAiSnap('menu') } }] : []),
  { to: '/takeout', label: '帶出去', icon: 'fa-solid fa-paper-plane', test: 'more-takeout', ...amber },
  { to: '/share', label: '貼上分享', icon: 'fa-solid fa-share-from-square', test: 'more-share', ...amber },
])
/** 跨旅程（個人）的功能 */
const myItems = computed<MoreItem[]>(() => [
  { to: '/passport', label: '旅行護照', icon: 'fa-solid fa-passport', test: 'more-passport', ...amber },
  { label: '我的行程', icon: 'fa-solid fa-suitcase', test: 'more-trips', action: () => { closeMoreMenu(); isTripSwitcherOpen.value = true } },
  { to: '/help', label: '使用說明', icon: 'fa-solid fa-circle-question', test: 'more-help', ...amber },
  { label: '設定', icon: 'fa-solid fa-gear', test: 'more-settings', action: () => openSettings() },
])

// 判斷是否有「更多」選單內的頁面處於活動狀態
const isMoreActive = computed(() => {
  return ['/checklist', '/conversation', '/booklet', '/recap', '/journal', '/passport', '/wardrobe', '/help', '/share', '/takeout'].includes(route.path)
})

const toggleMoreMenu = () => {
  isMoreMenuOpen.value = !isMoreMenuOpen.value
}

const closeMoreMenu = () => {
  isMoreMenuOpen.value = false
}

const navigateAndClose = (navigate: () => void) => {
  navigate()
  closeMoreMenu()
  if (store.isSettingsOpen) store.setSettingsOpen(false)
}

/** 設定開著時點導覽：先關設定再切頁 */
const go = (navigate: () => void) => {
  if (store.isSettingsOpen) store.setSettingsOpen(false)
  navigate()
}

/** 設定開著時，導覽列與「更多」選單疊在設定之上 */
const layer = (offset: number) => settingsLayer.value ? { zIndex: settingsLayer.value + offset } : undefined

const openSettings = () => {
  closeMoreMenu()
  store.setSettingsOpen(true)
}
</script>

<style scoped>
.more-item { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 4px; border-radius: 16px; transition: all .15s; }
.more-icon { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
.tab-item {
  flex: 1; height: 54px; border-radius: 16px; color: #D7D2C6;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 11px;
  transition: background .15s, color .15s;
}
.tab-item.is-active { background: #E6B422; color: #2E2C29; font-weight: 700; }

.pb-safe {
  /* 使用 safe-area-inset-bottom 處理有圓角或 home indicator 的手機 */
  /* 額外增加基本 padding 確保即使在一般手機上也有足夠空間 */
  padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
}

/* 遮罩漸變動畫 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 選單滑入動畫 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
