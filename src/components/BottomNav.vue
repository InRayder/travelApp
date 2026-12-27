<template>
  <!-- 手機底部導覽：參考 iPad 直向的深色浮動膠囊，項目在 src/data/menuItems.ts。中間留給阿琵（phone/QuickActions.vue） -->
  <nav
    aria-label="主選單"
    class="fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-50 grid grid-cols-[1fr_76px_1fr] p-1.5 rounded-[22px] bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out"
    :style="layer(1)"
  >
    <div v-for="(side, n) in sides" :key="n" class="min-w-0 flex gap-1 transition-opacity" :class="[n ? 'col-start-3' : '', phone.fan ? 'opacity-25' : '']">
    <button v-for="item in side" :key="item.id" type="button" class="tab-item" :data-tour="item.to ? `nav:${item.to}` : undefined" :data-test="`tab-${item.id}`" :class="isOn(item) ? 'is-active' : ''" :aria-current="item.to === route.path ? 'page' : undefined" @click="pick(item)">
      <font-awesome-icon :icon="item.icon" class="text-lg" /><span class="max-w-full px-0.5 truncate">{{ item.label }}</span>
    </button>
    <button v-if="n" type="button" class="tab-item" data-tour="more" :class="isMoreActive || isMoreMenuOpen ? 'is-active' : ''" :aria-expanded="isMoreMenuOpen" @click="toggleMoreMenu">
      <font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多
    </button>
    </div>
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
      
      <div class="absolute top-2 right-3">
        <button type="button" class="h-11 px-3 rounded-xl text-sm font-bold text-[#8A6A00] hover:bg-amber-50" data-test="more-edit" @click="editMenu"><font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5 text-xs" />編輯</button>
      </div>
      <!-- 選單項目：上面是「這趟旅行」的功能，下面是跨旅程的「我的」，避免搞混看的是哪一趟 -->
      <div class="max-h-[70dvh] overflow-y-auto">
        <template v-for="g in groups" :key="g.title">
          <div class="px-6 pt-3 pb-1 pr-24 flex items-baseline gap-2 min-w-0" :class="g.line ? 'border-t border-gray-100' : ''">
            <h3 class="shrink-0 text-sm font-bold text-jp-dark">{{ g.title }}</h3>
            <span class="text-xs text-gray-500 truncate" :data-test="g.id === 'trip' ? 'more-trip-title' : undefined">{{ g.note }}</span>
          </div>
          <div class="px-4 pt-1 pb-3 grid grid-cols-4 gap-2">
            <button
              v-for="item in g.items" :key="item.id" type="button" class="more-item"
              :class="item.to === route.path ? 'bg-amber-50 text-jp-mustard' : 'text-gray-600 hover:bg-gray-50'"
              :aria-current="item.to === route.path ? 'page' : undefined"
              :data-test="`more-${item.id}`" @click="pick(item)"
            >
              <span class="more-icon relative" :class="item.to === route.path ? 'bg-amber-100' : 'bg-gray-100'" :style="item.color ? { background: item.color } : undefined"><span v-if="item.isNew" class="absolute -top-1.5 -right-2 px-1.5 rounded-full bg-[#C2363B] text-white text-[10px] font-bold">新</span><font-awesome-icon :icon="item.icon" class="text-xl" /></span>
              <span class="text-xs font-medium max-w-full truncate">{{ item.label }}</span>
            </button>
          </div>
        </template>
      </div>

      <div class="px-4 pt-3 pb-2 flex gap-2 border-t border-gray-100">
        <button type="button" class="more-tool" data-test="more-find" @click="tool(() => openFind())"><font-awesome-icon icon="fa-solid fa-magnifying-glass" />找東西</button>
        <button v-if="aiAvailable" type="button" class="more-tool" data-test="more-ai" @click="tool(openAi)"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />AI 助理</button>
        <button type="button" class="more-tool" data-test="more-quick" @click="tool(() => openSheet('custom'))"><font-awesome-icon icon="fa-solid fa-pen" />自訂阿琵</button>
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
import { ref, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import { settingsLayer } from '../composables/useZIndex'
import { openAiSnap } from '../composables/useAiSnap'
import { openFind, openSheet, phone } from '../composables/usePhone'
import { useAiAvailable } from '../composables/useAiAvailable'
import { BAR_SIZE, type MenuItem } from '../data/menuItems'
import { menuPrefs, openLink, seenNew } from '../services/menu'
import { inMore, menuLayout } from '../utils/menuPrefs'
import TripSwitcherModal from './TripSwitcherModal.vue'

const route = useRoute()
const router = useRouter()
const store = useTripStore()
const aiAvailable = useAiAvailable()

const isMoreMenuOpen = ref(false)
const isTripSwitcherOpen = ref(false)

const menu = computed(() => menuLayout(menuPrefs.value, { ai: aiAvailable.value, tripId: store.id, size: BAR_SIZE.phone }))
/** 阿琵左右兩邊 */
const sides = computed(() => [menu.value.bar.slice(0, 2), menu.value.bar.slice(2)])
const groups = computed(() => [
  { id: 'trip', title: '這趟旅行', note: store.title || '我的行程', items: menu.value.trip },
  { id: 'added', title: '我加的', note: '連結會開新分頁', items: menu.value.added },
  { id: 'mine', title: '我的', note: '跨所有旅行', items: menu.value.mine },
].filter(g => g.items.length).map((g, i) => ({ ...g, line: i > 0 })))
const settingsOnBar = computed(() => menu.value.bar.some(i => i.action === 'settings'))
const isMoreActive = computed(() => store.isSettingsOpen ? !settingsOnBar.value : inMore(menu.value, route.path))
const isOn = (item: MenuItem) => store.isSettingsOpen ? item.action === 'settings' : item.to === route.path

const toggleMoreMenu = () => {
  isMoreMenuOpen.value = !isMoreMenuOpen.value
}

const closeMoreMenu = () => {
  isMoreMenuOpen.value = false
}

const pick = (item: MenuItem) => {
  closeMoreMenu()
  seenNew(item)
  if (item.link) return openLink(item)
  if (item.action === 'settings') return store.setSettingsOpen(true)
  if (item.action === 'trips') { isTripSwitcherOpen.value = true; return }
  if (item.action === 'snap') return openAiSnap('menu')
  if (store.isSettingsOpen) store.setSettingsOpen(false)
  if (item.to) void router.push(item.to)
}

const tool = (open: () => void) => {
  closeMoreMenu()
  if (store.isSettingsOpen) store.setSettingsOpen(false)
  open()
}
const openAi = () => { store.isAiAssistantOpen = true }

/** 設定已經開在別頁時，先關掉再打開才會換到「選單與捷徑」 */
const editMenu = async () => {
  closeMoreMenu()
  if (store.isSettingsOpen) { store.setSettingsOpen(false); await nextTick() }
  store.setSettingsOpen(true, 'menu')
}

/** 設定開著時，導覽列與「更多」選單疊在設定之上 */
const layer = (offset: number) => settingsLayer.value ? { zIndex: settingsLayer.value + offset } : undefined
</script>

<style scoped>
.more-item { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 4px; border-radius: 16px; transition: all .15s; }
.more-icon { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
.more-tool { flex: 1; min-width: 0; height: 48px; border-radius: 14px; background: #F3ECDA; color: #2E2C29; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 7px; }
.tab-item {
  flex: 1; min-width: 0; height: 54px; border-radius: 16px; color: #D7D2C6;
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
