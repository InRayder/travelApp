<template>
  <!-- 手機底部導覽：參考 iPad 直向的深色浮動膠囊，維持 3 個主項目＋更多 -->
  <nav
    aria-label="主選單"
    class="fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-50 flex gap-1 p-1.5 rounded-[22px] bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out"
    :style="layer(1)"
  >
    <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
      <button type="button" class="tab-item" :class="isExactActive && !store.isSettingsOpen ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="go(navigate)">
        <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
      </button>
    </RouterLink>
    <button type="button" class="tab-item" :class="isMoreActive || isMoreMenuOpen || store.isSettingsOpen ? 'is-active' : ''" :aria-expanded="isMoreMenuOpen" @click="toggleMoreMenu">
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
      
      <!-- 選單標題 -->
      <div class="px-6 pb-3 border-b border-gray-100">
        <h3 class="text-lg font-bold text-jp-dark">更多功能</h3>
      </div>

      <!-- 選單項目 -->
      <div class="px-4 py-3 grid grid-cols-4 gap-4">
        <!-- 清單 -->
        <RouterLink to="/checklist" custom v-slot="{ navigate, isActive }">
          <button 
            @click="navigateAndClose(navigate)" 
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-amber-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-list-check" class="text-xl" />
            </div>
            <span class="text-xs font-medium">清單</span>
          </button>
        </RouterLink>

        <!-- 對話 -->
        <RouterLink to="/conversation" custom v-slot="{ navigate, isActive }">
          <button 
            @click="navigateAndClose(navigate)" 
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-indigo-50 text-jp-indigo' : 'text-gray-600 hover:bg-gray-50'"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-indigo-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-comments" class="text-xl" />
            </div>
            <span class="text-xs font-medium">對話</span>
          </button>
        </RouterLink>

        <!-- 旅遊小冊 -->
        <RouterLink to="/booklet" custom v-slot="{ navigate, isActive }">
          <button 
            @click="navigateAndClose(navigate)" 
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-teal-50 text-teal-500' : 'text-gray-600 hover:bg-gray-50'"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-teal-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-book-bookmark" class="text-xl" />
            </div>
            <span class="text-xs font-medium">旅遊小冊</span>
          </button>
        </RouterLink>

        <!-- 旅程回顧 -->
        <RouterLink to="/recap" custom v-slot="{ navigate, isActive }">
          <button
            @click="navigateAndClose(navigate)"
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
            data-test="more-recap"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-amber-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-images" class="text-xl" />
            </div>
            <span class="text-xs font-medium">旅程回顧</span>
          </button>
        </RouterLink>

        <!-- 旅行護照 -->
        <RouterLink to="/passport" custom v-slot="{ navigate, isActive }">
          <button
            @click="navigateAndClose(navigate)"
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
            data-test="more-passport"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-amber-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-passport" class="text-xl" />
            </div>
            <span class="text-xs font-medium">旅行護照</span>
          </button>
        </RouterLink>

        <!-- AI 拍拍 -->
        <button
          v-if="aiAvailable"
          @click="closeMoreMenu(); openAiSnap('menu')"
          class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all text-gray-600 hover:bg-gray-50"
          data-test="more-ai-snap"
        >
          <div class="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
            <font-awesome-icon icon="fa-solid fa-camera" class="text-xl" />
          </div>
          <span class="text-xs font-medium">AI 拍拍</span>
        </button>

        <!-- 貼上分享（iPhone 不能從其他 App 分享進來，改在這裡貼） -->
        <RouterLink to="/share" custom v-slot="{ navigate, isActive }">
          <button
            @click="navigateAndClose(navigate)"
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
            data-test="more-share"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-amber-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-share-from-square" class="text-xl" />
            </div>
            <span class="text-xs font-medium">貼上分享</span>
          </button>
        </RouterLink>

        <!-- 使用說明 -->
        <RouterLink to="/help" custom v-slot="{ navigate, isActive }">
          <button
            @click="navigateAndClose(navigate)"
            class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all"
            :class="isActive ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
            data-test="more-help"
          >
            <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="isActive ? 'bg-amber-100' : 'bg-gray-100'">
              <font-awesome-icon icon="fa-solid fa-circle-question" class="text-xl" />
            </div>
            <span class="text-xs font-medium">使用說明</span>
          </button>
        </RouterLink>

        <!-- 設定 -->
        <button 
          @click="openSettings" 
          class="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all text-gray-600 hover:bg-gray-50"
        >
          <div class="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
            <font-awesome-icon icon="fa-solid fa-gear" class="text-xl" />
          </div>
          <span class="text-xs font-medium">設定</span>
        </button>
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
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import { settingsLayer } from '../composables/useZIndex'
import { openAiSnap } from '../composables/useAiSnap'
import { useAiAvailable } from '../composables/useAiAvailable'

const route = useRoute()
const store = useTripStore()
const aiAvailable = useAiAvailable()

const isMoreMenuOpen = ref(false)

const items = [
  { to: '/today', label: '今天', icon: 'fa-solid fa-sun' },
  { to: '/', label: '行程', icon: 'fa-solid fa-suitcase-rolling' },
  { to: '/guides', label: '攻略', icon: 'fa-solid fa-book-open' },
  { to: '/accounting', label: '記帳', icon: 'fa-solid fa-calculator' }
]

// 判斷是否有「更多」選單內的頁面處於活動狀態
const isMoreActive = computed(() => {
  return ['/checklist', '/conversation', '/booklet', '/recap', '/passport', '/help', '/share'].includes(route.path)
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
