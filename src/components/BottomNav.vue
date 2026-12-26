<template>
  <!-- 手機底部導覽：參考 iPad 直向的深色浮動膠囊，項目在 src/data/menuItems.ts -->
  <nav
    aria-label="主選單"
    class="fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-50 flex gap-1 p-1.5 rounded-[22px] bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out"
    :style="layer(1)"
  >
    <RouterLink v-for="item in menu.bar" :key="item.id" :to="item.to!" custom v-slot="{ navigate, isExactActive }">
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
        <template v-for="g in groups" :key="g.title">
          <div class="px-6 pt-3 pb-1 flex items-baseline gap-2 min-w-0" :class="g.line ? 'border-t border-gray-100' : ''">
            <h3 class="shrink-0 text-sm font-bold text-jp-dark">{{ g.title }}</h3>
            <span class="text-xs text-gray-500 truncate" :data-test="g.line ? undefined : 'more-trip-title'">{{ g.note }}</span>
          </div>
          <div class="px-4 pt-1 pb-3 grid grid-cols-4 gap-2">
            <button
              v-for="item in g.items" :key="item.id" type="button" class="more-item"
              :class="item.to === route.path ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
              :aria-current="item.to === route.path ? 'page' : undefined"
              :data-test="`more-${item.id}`" @click="pick(item)"
            >
              <span class="more-icon" :class="item.to === route.path ? 'bg-amber-100' : 'bg-gray-100'"><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
              <span class="text-xs font-medium">{{ item.label }}</span>
            </button>
          </div>
        </template>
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
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import { settingsLayer } from '../composables/useZIndex'
import { openAiSnap } from '../composables/useAiSnap'
import { useAiAvailable } from '../composables/useAiAvailable'
import { BAR, inMore, menuLayout, type MenuItem } from '../data/menuItems'
import TripSwitcherModal from './TripSwitcherModal.vue'

const route = useRoute()
const router = useRouter()
const store = useTripStore()
const aiAvailable = useAiAvailable()

const isMoreMenuOpen = ref(false)
const isTripSwitcherOpen = ref(false)

const menu = computed(() => menuLayout(BAR.phone, { ai: aiAvailable.value }))
const groups = computed(() => [
  { title: '這趟旅行', note: store.title || '我的行程', items: menu.value.trip, line: false },
  { title: '我的', note: '跨所有旅行', items: menu.value.mine, line: true },
])
const isMoreActive = computed(() => inMore(menu.value, route.path))

const toggleMoreMenu = () => {
  isMoreMenuOpen.value = !isMoreMenuOpen.value
}

const closeMoreMenu = () => {
  isMoreMenuOpen.value = false
}

const pick = (item: MenuItem) => {
  closeMoreMenu()
  if (item.action === 'settings') return store.setSettingsOpen(true)
  if (item.action === 'trips') { isTripSwitcherOpen.value = true; return }
  if (item.action === 'snap') return openAiSnap('menu')
  if (store.isSettingsOpen) store.setSettingsOpen(false)
  if (item.to) void router.push(item.to)
}

/** 設定開著時點導覽：先關設定再切頁 */
const go = (navigate: () => void) => {
  if (store.isSettingsOpen) store.setSettingsOpen(false)
  navigate()
}

/** 設定開著時，導覽列與「更多」選單疊在設定之上 */
const layer = (offset: number) => settingsLayer.value ? { zIndex: settingsLayer.value + offset } : undefined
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
