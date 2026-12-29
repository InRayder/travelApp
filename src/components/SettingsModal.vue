<template>
  <transition name="fade">
    <div v-if="isOpen" class="fixed inset-0 flex items-stretch md:items-center justify-center md:p-6" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="emit('close')"></div>
      <div
        role="dialog"
        aria-label="設定"
        class="relative z-10 w-full bg-[#FAF7EF] shadow-2xl overflow-hidden flex
               h-full md:h-[min(86vh,720px)] md:max-w-4xl md:rounded-3xl"
        data-test="settings-dialog"
      >
        <!-- 左：分組清單（手機版選了項目後隱藏） -->
        <nav
          class="flex-col w-full md:w-72 lg:w-80 md:shrink-0 md:border-r md:border-[#E6DDC8] md:bg-[#F6F1E4] min-h-0"
          :class="detailOpen ? 'hidden md:flex' : 'flex'"
          aria-label="設定項目"
        >
          <div class="h-14 shrink-0 flex items-center gap-1 px-2 pt-[env(safe-area-inset-top)] box-content">
            <button type="button" class="w-11 h-11 rounded-xl text-gray-500 hover:bg-black/5 flex items-center justify-center" aria-label="關閉設定" @click="emit('close')">
              <font-awesome-icon icon="fa-solid fa-times" class="text-lg" />
            </button>
            <h3 class="text-lg font-black text-jp-dark">設定</h3>
          </div>
          <div class="px-3 pb-1 shrink-0">
            <label class="flex items-center gap-2 h-11 px-3 rounded-xl bg-white border border-[#E6DDC8] focus-within:border-[#E6B422]">
              <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-sm text-[#8A8478]" />
              <input v-model="query" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="搜尋設定，例如 匯率、通知" aria-label="搜尋設定" class="flex-1 min-w-0 bg-transparent text-base md:text-sm outline-none" data-test="settings-search" @keydown.enter="found[0] && jump(found[0])" />
              <button v-if="query" type="button" class="w-8 h-8 -mr-1.5 rounded-lg text-gray-400 hover:bg-black/5" aria-label="清除搜尋" @click="query = ''"><font-awesome-icon icon="fa-solid fa-times" /></button>
            </label>
          </div>
          <div v-if="query.trim()" class="flex-1 overflow-y-auto hide-scrollbar pt-2 pb-[calc(112px+max(10px,env(safe-area-inset-bottom)))] md:pb-4" data-test="settings-results">
            <div v-if="found.length" class="mx-3 rounded-2xl bg-white border border-[#EEE7D6] overflow-hidden">
              <button v-for="e in found" :key="e.tab + e.label" type="button" class="w-full flex items-center gap-3 px-3.5 py-3 text-left border-b border-[#F1EBDD] last:border-b-0 hover:bg-[#FFFBEF]" data-test="settings-result" @click="jump(e)">
                <span class="flex-1 min-w-0">
                  <span class="block font-bold text-sm text-jp-dark">{{ e.label }}</span>
                  <span class="block text-xs text-gray-500 truncate">{{ whereOf(e.tab) }}</span>
                </span>
                <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#C9BE9F]" />
              </button>
            </div>
            <p v-else class="px-6 py-8 text-center text-sm text-gray-500">找不到「{{ query.trim() }}」。<br />換個說法，或看「使用說明」。</p>
          </div>
          <div v-else class="flex-1 overflow-y-auto hide-scrollbar pb-[calc(112px+max(10px,env(safe-area-inset-bottom)))] md:pb-4">
            <template v-for="group in groups" :key="group.name">
              <div class="px-5 pt-3 pb-1.5 text-xs text-gray-500"><span class="font-bold text-[#55504A]">{{ group.name }}</span>・{{ group.note }}</div>
              <div class="mx-3 rounded-2xl bg-white border border-[#EEE7D6] overflow-hidden">
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  type="button"
                  class="w-full flex items-center gap-3 px-3.5 py-3 text-left border-b border-[#F1EBDD] last:border-b-0 transition-colors"
                  :class="activeTab === item.id ? 'md:bg-[#FFF4D6]' : 'hover:bg-[#FFFBEF]'"
                  :aria-current="activeTab === item.id ? 'page' : undefined"
                  :data-test="`settings-item-${item.id}`"
                  @click="open(item.id)"
                >
                  <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm" :style="{ background: item.bg, color: item.fg }">
                    <font-awesome-icon :icon="item.icon" />
                  </span>
                  <span class="flex-1 min-w-0">
                    <span class="block font-bold text-sm text-jp-dark">{{ item.name }}</span>
                    <span class="block text-xs text-gray-500 truncate">{{ item.summary }}</span>
                  </span>
                  <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#C9BE9F] md:hidden" />
                </button>
              </div>
            </template>
            <button
              type="button"
              class="mx-3 mt-4 w-[calc(100%-1.5rem)] flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-white border border-[#EEE7D6] text-left hover:bg-[#FFFBEF]"
              data-test="settings-help"
              @click="openHelp"
            >
              <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm bg-[#F3E7CA] text-[#8A6A00]">
                <font-awesome-icon icon="fa-solid fa-circle-question" />
              </span>
              <span class="flex-1 min-w-0">
                <span class="block font-bold text-sm text-jp-dark">使用說明</span>
                <span class="block text-xs text-gray-500 truncate">每個功能在哪裡、怎麼用</span>
              </span>
              <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#C9BE9F]" />
            </button>
            <nav class="mt-4 flex justify-center text-xs text-gray-500" aria-label="隱私與條款" data-test="settings-legal">
              <a v-for="p in LEGAL_PAGES" :key="p.id" :href="`/legal/${p.id}`" target="_blank" class="h-11 px-2.5 flex items-center underline underline-offset-4">{{ p.label }}</a>
            </nav>
            <VersionTag :name="appName" class="text-center text-[11px] text-gray-400 pt-1 pb-2" />
          </div>
        </nav>

        <!-- 右：內容（手機版是下一層頁面） -->
        <section class="flex-col flex-1 min-w-0 min-h-0 bg-[#FAF7EF]" :class="detailOpen ? 'flex' : 'hidden md:flex'">
          <div class="h-14 shrink-0 flex items-center gap-1 px-2 md:px-6 pt-[env(safe-area-inset-top)] box-content">
            <button type="button" class="md:hidden w-11 h-11 rounded-xl text-gray-500 hover:bg-black/5 flex items-center justify-center" aria-label="回到設定清單" data-test="settings-back" @click="detailOpen = false">
              <font-awesome-icon icon="fa-solid fa-chevron-left" class="text-lg" />
            </button>
            <h3 class="text-lg md:text-xl font-black text-jp-dark">{{ current.name }}</h3>
            <ScopeMark v-if="TAB_SCOPE[activeTab]" :kind="TAB_SCOPE[activeTab]!" class="ml-2" /><span class="flex-1"></span>
            <button type="button" class="hidden md:flex w-11 h-11 rounded-xl text-gray-500 hover:bg-black/5 items-center justify-center" aria-label="關閉設定" @click="emit('close')">
              <font-awesome-icon icon="fa-solid fa-times" class="text-lg" />
            </button>
          </div>
          <div ref="content" class="flex-1 overflow-y-auto hide-scrollbar px-5 md:px-6 pb-[calc(112px+max(10px,env(safe-area-inset-bottom)))] md:pb-8 pt-1">
            <div :class="activeTab === 'menu' ? '' : 'max-w-xl'">
              <SettingsTripTab v-if="activeTab === 'trip'" />
              <SettingsPassesTab v-else-if="activeTab === 'passes'" />
              <SettingsWalletTab v-else-if="activeTab === 'wallet'" :focusPay="focusPay" @login="open('account')" />
              <SettingsMembersTab v-else-if="activeTab === 'members'" />
              <SettingsWhoTab v-else-if="activeTab === 'who'" />
              <SettingsAccountTab v-else-if="activeTab === 'account'" @openPay="openPay" />
              <SettingsPrefsTab v-else-if="activeTab === 'prefs'" />
              <SettingsAiTab v-else-if="activeTab === 'ai'" />
              <SettingsNotifyTab v-else-if="activeTab === 'notify'" />
              <SettingsMenuTab v-else-if="activeTab === 'menu'" />
              <SettingsServicesTab v-else-if="activeTab === 'services'" @login="open('account')" @close="emit('close')" />
              <SettingsSystemTab v-else-if="activeTab === 'system'" @close="emit('close')" />
            </div>
          </div>
        </section>
      </div>
    </div>
  </transition>

  <!-- 放在設定視窗外：設定關閉後（例如清空資料）仍能顯示結果提示 -->
  <ConfirmModal
    :isOpen="dialog.isOpen.value"
    :title="dialog.title.value"
    :message="dialog.message.value"
    :showCancel="dialog.showCancel.value"
    @close="dialog.close"
    @confirm="dialog.confirm"
  />
</template>

<script setup lang="ts">
import type { Scope } from '../composables/useScope'
import ScopeMark from './scope/ScopeMark.vue'
import { ref, computed, nextTick, watch, toRef, provide } from 'vue'
import { searchSettings, type SettingEntry, type SettingsTabId as ItemId } from '../data/settingsIndex'
import { displayPrefs } from '../services/displayPrefs'
import { useTripStore } from '../stores/trip.ts'
import { useTripListStore } from '../stores/tripList'
import { useAuthStore } from '../stores/auth'
import { aiAccess } from '../services/aiProxy'
import { syncState } from '../services/cloudSync'
import { LEGAL_PAGES } from '../data/legal'
import ConfirmModal from './ConfirmModal.vue'
import VersionTag from './fools/VersionTag.vue'
import SettingsTripTab from './settings/SettingsTripTab.vue'
import SettingsPrefsTab from './settings/SettingsPrefsTab.vue'
import SettingsAiTab from './settings/SettingsAiTab.vue'
import SettingsNotifyTab from './settings/SettingsNotifyTab.vue'
import { calendarState } from '../services/calendarFeed'
import { APP_NAMES } from '../../shared/connector'
import { connectorState } from '../services/connectorLink'
import { lineState } from '../services/lineLink'
import { pushState } from '../services/pushReminders'
import SettingsAccountTab from './settings/SettingsAccountTab.vue'
import SettingsMembersTab from './settings/SettingsMembersTab.vue'
import SettingsWhoTab from './settings/SettingsWhoTab.vue'
import SettingsPassesTab from './settings/SettingsPassesTab.vue'
import SettingsWalletTab from './settings/SettingsWalletTab.vue'
import { myCards } from '../services/myCards'
import { payProfile } from '../services/payProfile'
import SettingsMenuTab from './settings/SettingsMenuTab.vue'
import { menuPrefs } from '../services/menu'
import { placesOf } from '../utils/menuPrefs'
import SettingsServicesTab from './settings/SettingsServicesTab.vue'
import SettingsSystemTab from './settings/SettingsSystemTab.vue'
import { useDynamicZIndex, settingsLayer } from '../composables/useZIndex'
import { useConfirmModal } from '../composables/useConfirmModal'
import { SETTINGS_DIALOG_KEY } from './settings/dialog'
import pkg from '../../package.json'
import { useRouter } from 'vue-router'

const appName = pkg.name

const props = defineProps<{
  isOpen: boolean
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
watch([() => props.isOpen, zIndex], ([open, z]) => { settingsLayer.value = open ? z : 0 }, { immediate: true })

const emit = defineEmits(['close'])

const router = useRouter()
function openHelp() {
  emit('close')
  router?.push('/help')
}

const store = useTripStore()
const tripList = useTripListStore()
const auth = useAuthStore()

// 各分頁共用同一個確認/提示對話框
const dialog = useConfirmModal()
provide(SETTINGS_DIALOG_KEY, dialog)

interface Item { id: ItemId; name: string; icon: string; bg: string; fg: string; summary: string }

const md = (d: string) => {
  const [, m, day] = (d || '').split('-')
  return m && day ? `${+m}/${+day}` : ''
}

const menuSummary = computed(() => {
  const p = menuPrefs.value, off = placesOf(p).off.length
  return [p.links.length && `${p.links.length} 個連結`, off && `收起來 ${off} 個`].filter(Boolean).join(' · ') || '排選單、加常用網站'
})

/** 整頁都是同一種的才標；信用卡和收款帳號混在一起，各標各的 */
const TAB_SCOPE: Partial<Record<ItemId, Scope>> = { trip: 'all', passes: 'all', services: 'me', menu: 'me', prefs: 'me', notify: 'me', ai: 'me' }
const groups = computed<{ name: string; note: string; items: Item[] }[]>(() => {
  const trip = tripList.activeTrip
  const members = syncState.tripId === trip?.id ? syncState.members.length : 0
  const ai = store.settings.aiSettings
  const start = md(store.startDate)
  return [
    {
      name: '這趟行程',
      note: trip?.cloud ? '旅伴也會跟著改' : '換一趟就不一樣',
      items: [
        { id: 'trip', name: '行程資訊', icon: 'fa-solid fa-suitcase-rolling', bg: '#F3E7CA', fg: '#8A6A00',
          summary: [store.title || '未命名行程', start && `${start} 起`, `${store.travelers.length} 位旅伴`, store.settings.currency || 'JPY'].filter(Boolean).join(' · ') },
        { id: 'passes', name: '周遊券', icon: 'fa-solid fa-ticket', bg: '#F3E7CA', fg: '#8A6A00',
          summary: store.passes.length ? `${store.passes.length} 張` : '還沒有票券' },
        { id: 'members', name: '成員與邀請', icon: 'fa-solid fa-user-group', bg: '#E3ECD6', fg: '#3E5124',
          summary: !trip?.cloud ? '只在這台裝置' : members > 1 ? `${members} 人共用` : '只有你，邀請旅伴一起編輯' },
        { id: 'who', name: '誰看得到', icon: 'fa-solid fa-lock', bg: '#DFE8F2', fg: '#2F5785',
          summary: '哪些旅伴看得到、哪些只有你' }
      ]
    },
    {
      name: '我的',
      note: auth.user ? '跟著帳號走，每趟都一樣' : '登入後跟著帳號走',
      items: [
        { id: 'account', name: '帳號與同步', icon: 'fa-solid fa-cloud', bg: '#E3ECD6', fg: '#3E5124',
          summary: auth.user ? `${auth.user.name} · 已登入` : '尚未登入' },
        { id: 'services', name: '已連接的服務', icon: 'fa-solid fa-plug', bg: '#E3ECD6', fg: '#3E5124',
          summary: [lineState.link && 'LINE', ...new Set(connectorState.grants.map(g => APP_NAMES[g.kind])), calendarState.feeds.length && `行事曆 ${calendarState.feeds.length} 條網址`].filter(Boolean).join(' · ') || '行事曆、LINE、Claude 等聊天 App，隨時可以中斷' },
        { id: 'wallet', name: '信用卡與收款帳號', icon: 'fa-solid fa-credit-card', bg: '#DFE8F2', fg: '#2F5785',
          summary: [myCards.cards.length && `${myCards.cards.length} 張卡`, payProfile.accounts.length && `${payProfile.accounts.length} 組帳號`].filter(Boolean).join(' · ') || '海外回饋、旅伴轉帳給你' },
        { id: 'menu', name: '選單與捷徑', icon: 'fa-solid fa-bars', bg: '#F3E7CA', fg: '#8A6A00',
          summary: menuSummary.value }
      ]
    },
    {
      name: '這台裝置',
      note: '只影響這台，旅伴不會變',
      items: [
        { id: 'prefs', name: '顯示與語音', icon: 'fa-solid fa-sliders', bg: '#DFE8F2', fg: '#2F5785',
          summary: `${displayPrefs.timeFormat === '12h' ? '12 小時制' : '24 小時制'} · 地圖樣式、語音` },
        { id: 'notify', name: '旅途提醒', icon: 'fa-solid fa-bell', bg: '#F6E3D6', fg: '#8A4B1E',
          summary: pushState.enabled ? (pushState.count ? `已開啟 · ${pushState.count} 則提醒` : '已開啟') : '出門、天氣、記帳提醒' },
        { id: 'ai', name: 'AI 設定', icon: 'fa-solid fa-wand-magic-sparkles', bg: '#EAE1F2', fg: '#5B3F7A',
          summary: ai?.apiKey ? `自己的 API Key · ${ai.model || '預設模型'}` : aiAccess.hasAccess ? `App 提供 · 今天 ${aiAccess.used}/${aiAccess.limit} 次` : '尚未開通' },
        { id: 'system', name: '備份與資料', icon: 'fa-solid fa-box-archive', bg: '#EEEEEE', fg: '#5A5348',
          summary: '匯出、匯入、範例行程' }
      ]
    }
  ]
})

const allItems = computed(() => groups.value.flatMap(g => g.items))
const activeTab = ref<ItemId>('trip')
/** 手機版：true 顯示內容頁，false 顯示清單。平板／桌面兩欄同時顯示，不受影響 */
const detailOpen = ref(false)
const current = computed(() => allItems.value.find(i => i.id === activeTab.value) || allItems.value[0])

/** 打開「信用卡與收款帳號」時直接捲到收款帳號 */
const focusPay = ref(false)

const open = (id: ItemId) => {
  focusPay.value = false
  activeTab.value = id
  detailOpen.value = true
}

// 搜尋：點結果就打開那一頁，捲到那一項並閃一下
const query = ref('')
const found = computed(() => searchSettings(query.value))
const whereOf = (id: ItemId) => {
  const g = groups.value.find(x => x.items.some(i => i.id === id))!
  return `${g.name} → ${g.items.find(i => i.id === id)!.name}`
}
const content = ref<HTMLElement | null>(null)
const jump = async (e: Pick<SettingEntry, 'tab' | 'at'>) => {
  open(e.tab)
  await nextTick()
  if (content.value) content.value.scrollTop = 0
  const el = e.at ? content.value?.querySelector<HTMLElement>(`[data-setting="${e.at}"]`) : null
  if (!el) return
  el.scrollIntoView?.({ block: 'start' })
  el.classList.add('setting-found')
  setTimeout(() => el.classList.remove('setting-found'), 1800)
}

const openPay = () => {
  open('wallet')
  focusPay.value = true
}

// 從別的地方指定要打開哪一項（例如 AI 助理的「設定」按鈕）
const applyRequested = () => {
  if (store.settingsTab === 'pay') return openPay()
  const tab = store.settingsTab as ItemId | ''
  focusPay.value = false
  if (tab && allItems.value.some(i => i.id === tab)) {
    if (store.settingsAt) return void jump({ tab, at: store.settingsAt })
    activeTab.value = tab
    detailOpen.value = true
  } else {
    activeTab.value = 'trip'
    detailOpen.value = false
  }
}
watch(() => [store.settingsTab, store.settingsAt], applyRequested, { immediate: true })
watch(() => props.isOpen, (isOpen) => { if (isOpen) { query.value = ''; applyRequested() } })
</script>

<style scoped>
section :deep([data-setting]) { scroll-margin-top: 12px; }
section :deep(.setting-found) { border-radius: 8px; animation: setting-found 1.8s ease-out; }
@keyframes setting-found {
  0%, 50% { background-color: #FFE9A8; box-shadow: 0 0 0 6px #FFE9A8; }
  100% { background-color: transparent; box-shadow: 0 0 0 6px transparent; }
}
@media (prefers-reduced-motion: reduce) { section :deep(.setting-found) { animation: none; background-color: #FFE9A8; } }
</style>
