<template>
  <transition name="fade">
    <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center p-4" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="emit('close')"></div>
      <div class="bg-white w-full max-w-xs md:max-w-lg md:rounded-3xl rounded-2xl shadow-2xl overflow-hidden relative z-10 max-h-[85vh] flex flex-col">
        
        <!-- Header & Tabs -->
        <div class="bg-white border-b border-gray-100 shrink-0">
          <h3 class="text-lg font-bold text-jp-dark py-4 text-center">設定</h3>
          
          <div class="flex px-2">
            <button 
              v-for="tab in tabs" 
              :key="tab.id"
              @click="activeTab = tab.id"
              class="flex-1 pb-2 text-xs font-bold border-b-2 transition-colors relative"
              :class="activeTab === tab.id ? 'text-jp-red border-jp-red' : 'text-gray-400 border-transparent hover:text-gray-600'"
            >
              {{ tab.name }}
            </button>
          </div>
        </div>
        
        <!-- Content Scrollable Area -->
        <div class="flex-1 overflow-y-auto hide-scrollbar p-6">
          
          <SettingsTripTab v-if="activeTab === 'trip'" />
          <SettingsPrefsTab v-if="activeTab === 'prefs'" />
          <SettingsAiTab v-if="activeTab === 'ai'" />
          <SettingsPassesTab v-if="activeTab === 'passes'" />
          <SettingsSystemTab v-if="activeTab === 'system'" @close="emit('close')" />
          <SettingsMembersTab v-if="activeTab === 'members'" />
          <SettingsAccountTab v-if="activeTab === 'account'" />
        </div>

        <div class="p-4 border-t border-gray-100 text-center bg-white shrink-0">
          <p class="text-[10px] text-gray-400">{{ appName }} v{{ appVersion }}</p>
          <button @click="emit('close')" class="mt-2 text-gray-400 hover:text-gray-600">
            <font-awesome-icon icon="fa-solid fa-times" class="text-xl" />
          </button>
        </div>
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
import { ref, watch, toRef, provide } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import ConfirmModal from './ConfirmModal.vue'
import SettingsTripTab from './settings/SettingsTripTab.vue'
import SettingsPrefsTab from './settings/SettingsPrefsTab.vue'
import SettingsAiTab from './settings/SettingsAiTab.vue'
import SettingsAccountTab from './settings/SettingsAccountTab.vue'
import SettingsMembersTab from './settings/SettingsMembersTab.vue'
import SettingsPassesTab from './settings/SettingsPassesTab.vue'
import SettingsSystemTab from './settings/SettingsSystemTab.vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useConfirmModal } from '../composables/useConfirmModal'
import { SETTINGS_DIALOG_KEY } from './settings/dialog'
import pkg from '../../package.json'

const appName = pkg.name
const appVersion = pkg.version

const props = defineProps<{
  isOpen: boolean
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close'])

const store = useTripStore()

// 各分頁共用同一個確認/提示對話框
const dialog = useConfirmModal()
provide(SETTINGS_DIALOG_KEY, dialog)

const activeTab = ref('trip')
const tabs = [
  { id: 'trip', name: '行程' },
  { id: 'prefs', name: '偏好' },
  { id: 'ai', name: 'AI' },
  { id: 'passes', name: '票券' },
  { id: 'system', name: '系統' },
  { id: 'members', name: '成員' },
  { id: 'account', name: '帳號' }
]

watch(() => store.settingsTab, (newTab) => {
  if (newTab) activeTab.value = newTab
}, { immediate: true })

// 開啟時切到 store 指定的分頁
watch(() => props.isOpen, (open) => {
  if (open) activeTab.value = store.settingsTab
})
</script>
