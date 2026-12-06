<template>
  <transition name="fade">
    <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center p-4" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="emit('close')"></div>
      <div class="bg-white w-full max-w-xs rounded-2xl shadow-2xl overflow-hidden relative z-10 max-h-[85vh] flex flex-col">
        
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
          
          <!-- Tab 1: 行程 (Trip) -->
          <div v-if="activeTab === 'trip'" class="space-y-4">
            <div class="space-y-3">
              <label class="block text-xs font-bold text-gray-500">旅遊標題</label>
              <input 
                type="text" 
                v-model="localTitle" 
                @change="saveTripInfo"
                class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
                placeholder="輸入旅遊標題"
              >

              <label class="block text-xs font-bold text-gray-500">開始日期</label>
              <input 
                type="date" 
                v-model="localStartDate" 
                @change="saveTripInfo"
                class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
              >

              <label class="block text-xs font-bold text-gray-500">旅伴設定</label>
              <div class="space-y-2">
                <div v-for="(_, index) in localTravelers" :key="index" class="flex gap-2">
                  <input 
                    type="text" 
                    v-model="localTravelers[index]"
                    @change="saveTripInfo"
                    class="flex-1 p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
                    placeholder="輸入旅伴姓名"
                  >
                  <button @click="removeTraveler(index)" class="text-gray-400 hover:text-red-500 px-2" v-if="localTravelers.length > 1">
                    <font-awesome-icon icon="fa-solid fa-trash" />
                  </button>
                </div>
                <button @click="addTraveler" class="text-xs text-jp-dark font-bold hover:underline flex items-center gap-1">
                  <font-awesome-icon icon="fa-solid fa-plus" /> 新增旅伴
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 2: 偏好 (Preferences) -->
          <div v-if="activeTab === 'prefs'" class="space-y-4">
            <div class="space-y-3">
              <label class="block text-xs font-bold text-gray-500">預設幣別 / 旅遊國家</label>
              <select :value="store.settings.currency" @change="updateCurrency" class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard">
                <option v-for="(info, code) in store.currencies" :key="code" :value="code">
                  {{ info.name }} ({{ info.symbol }})
                </option>
              </select>

              <div class="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200 mt-2">
                <div class="flex items-center justify-between" v-if="store.currencies['TWD']">
                  <div class="text-xs font-bold text-gray-600">匯率設定 (1 JPY = ? TWD)</div>
                  <div class="flex items-center gap-2">
                    <input 
                      type="number" 
                      :value="store.currencies['TWD'].rate" 
                      @input="(e) => updateRate('TWD', e)"
                      step="0.0001"
                      class="w-20 p-1.5 rounded bg-white border border-gray-200 text-xs text-right font-mono outline-none focus:border-jp-mustard"
                    >
                  </div>
                </div>
              </div>

              <label class="block text-xs font-bold text-gray-500">時間格式</label>
              <div class="flex bg-gray-50 p-1 rounded-lg border border-gray-200">
                <button 
                  @click="store.updateSettings({ timeFormat: '24h' })"
                  class="flex-1 py-1.5 text-xs font-bold rounded transition-all"
                  :class="store.settings.timeFormat === '24h' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
                >
                  24小時制 (14:00)
                </button>
                <button 
                  @click="store.updateSettings({ timeFormat: '12h' })"
                  class="flex-1 py-1.5 text-xs font-bold rounded transition-all"
                  :class="store.settings.timeFormat === '12h' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
                >
                  12小時制 (2:00 PM)
                </button>
              </div>

              <label class="block text-xs font-bold text-gray-500">日語語音設定</label>
              <div class="flex gap-2">
                <div class="relative flex-1">
                  <select 
                    :value="store.settings.voiceURI" 
                    @change="updateVoice" 
                    class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard appearance-none"
                  >
                    <option value="">預設語音</option>
                    <option v-for="voice in availableVoices" :key="voice.voiceURI" :value="voice.voiceURI">
                      {{ voice.name }}
                    </option>
                  </select>
                  <div class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none text-xs">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" />
                  </div>
                </div>
                <button 
                  @click="previewVoice" 
                  class="px-3 rounded-lg bg-gray-100 border border-gray-200 text-gray-600 hover:bg-jp-red hover:text-white hover:border-jp-red transition-all active:scale-95 flex items-center justify-center"
                  title="試聽語音"
                >
                  <font-awesome-icon icon="fa-solid fa-play" />
                </button>
              </div>
            </div>
          </div>
          
          <!-- Tab AI: AI 設定 -->
          <div v-if="activeTab === 'ai'" class="space-y-4">
            <div class="space-y-3">
              <label class="block text-xs font-bold text-gray-500">Google AI Studio API Key</label>
              <div class="relative">
                <input 
                  type="password" 
                  :value="store.settings.aiSettings?.apiKey" 
                  @input="(e) => updateAiSetting('apiKey', (e.target as HTMLInputElement).value)"
                  class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard pr-8"
                  placeholder="輸入 API Key"
                >
                <div class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">
                  <font-awesome-icon icon="fa-solid fa-key" />
                </div>
              </div>
              
              <!-- API Key Guide -->
              <div class="bg-blue-50 rounded-lg border border-blue-100 mt-2 overflow-hidden transition-all">
                <button 
                  @click="showApiKeyGuide = !showApiKeyGuide"
                  class="w-full flex items-center justify-between p-3 text-left hover:bg-blue-100 transition-colors"
                >
                  <p class="text-xs font-bold text-blue-700">如何取得 API Key？</p>
                  <font-awesome-icon 
                    :icon="showApiKeyGuide ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" 
                    class="text-blue-500 text-xs transition-transform"
                  />
                </button>
                
                <div v-show="showApiKeyGuide" class="px-3 pb-3 pt-0">
                  <ol class="list-decimal list-inside text-[10px] text-blue-600 space-y-1 border-t border-blue-200 pt-2 mt-1">
                    <li>前往 <a href="https://aistudio.google.com/app/apikey" target="_blank" class="underline font-bold">Google AI Studio</a></li>
                    <li>登入您的 Google 帳號</li>
                    <li>點擊左上角的 "Get API key" 按鈕</li>
                    <li>點擊 "Create API key"</li>
                    <li>選擇 "Create API key in new project" (或現有專案)</li>
                    <li>複製產生的 API Key 並貼上至上方欄位</li>
                  </ol>
                </div>
              </div>

              <div class="flex items-center justify-between mt-4">
                <label class="block text-xs font-bold text-gray-500">模型選擇 (Model)</label>
                <button
                  type="button"
                  @click="refreshModelOptions"
                  :disabled="!store.settings.aiSettings?.apiKey || isLoadingModels"
                  class="text-[11px] font-bold text-jp-mustard hover:underline disabled:text-gray-300 disabled:no-underline flex items-center gap-1"
                  title="用目前的 API Key 向 Google 查詢可用的模型"
                >
                  <font-awesome-icon icon="fa-solid fa-rotate" :class="{ 'animate-spin': isLoadingModels }" />
                  {{ isLoadingModels ? '查詢中…' : '取得可用模型' }}
                </button>
              </div>
              <select 
                :value="selectedModel" 
                @change="(e) => updateAiSetting('model', (e.target as HTMLSelectElement).value)"
                class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
              >
                <option v-for="option in modelOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
              <p v-if="modelListError" class="text-[10px] text-red-500 mt-1">{{ modelListError }}</p>
              <p v-else-if="cachedModels" class="text-[10px] text-gray-400 mt-1">
                已依這把 API Key 取得 {{ cachedModels.options.length }} 個模型（{{ new Date(cachedModels.fetchedAt).toLocaleString() }}）。清單只代表看得到的模型，Preview 版仍可能沒有免費額度。
              </p>
              <p v-else class="text-[10px] text-gray-400 mt-1">目前顯示內建清單，按「取得可用模型」可依您的 API Key 查詢。</p>

              <label class="block text-xs font-bold text-gray-500 mt-4">自訂 AI 提示詞 (Custom Prompt)</label>
              <textarea 
                :value="store.settings.aiSettings?.customPrompt"
                @input="(e) => updateAiSetting('customPrompt', (e.target as HTMLTextAreaElement).value)"
                class="w-full p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs outline-none focus:border-jp-mustard resize-none"
                rows="3"
                placeholder="例如：請優先建議地鐵路線，避免公車。導覽內容請多介紹歷史背景。"
              ></textarea>

              <!-- Google 即時搜尋開關 -->
              <div class="flex items-center justify-between mt-4 bg-gray-50 rounded-lg border border-gray-200 p-3">
                <div class="pr-3">
                  <p class="text-xs font-bold text-gray-600">Google 即時搜尋 (Grounding)</p>
                  <p class="text-[10px] text-gray-400 mt-0.5">讓 AI 參考即時網路資訊回答。免費版 API Key 對此功能的配額非常有限，若常遇到配額錯誤可考慮關閉。</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="enableGoogleSearch"
                  @click="updateAiSetting('enableGoogleSearch', !enableGoogleSearch)"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors"
                  :class="enableGoogleSearch ? 'bg-jp-mustard' : 'bg-gray-300'"
                >
                  <span
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                    :class="enableGoogleSearch ? 'translate-x-6' : 'translate-x-1'"
                  />
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 3: 票券 (Passes) -->
          <div v-if="activeTab === 'passes'" class="space-y-4">
            <div class="space-y-3">
              <label class="block text-xs font-bold text-gray-500">交通票券管理</label>
              
              <!-- Pass List -->
              <div class="space-y-2">
                <div v-for="pass in store.passes" :key="pass.id" class="flex items-center gap-3 bg-gray-50 p-2 rounded-lg border border-gray-200">
                  <div class="w-10 h-10 rounded bg-gray-200 overflow-hidden flex-shrink-0">
                    <img :src="pass.imageUrl" class="w-full h-full object-cover" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-xs font-bold text-jp-dark truncate">{{ pass.name }}</div>
                  </div>
                  <button @click="removePass(pass.id)" class="text-gray-400 hover:text-red-500 px-2">
                    <font-awesome-icon icon="fa-solid fa-trash" />
                  </button>
                </div>
                <div v-if="store.passes.length === 0" class="text-center py-4 text-gray-400 text-xs">
                  尚無票券
                </div>
              </div>

              <!-- Add Pass Form -->
              <div class="bg-gray-50 p-3 rounded-xl border border-dashed border-gray-300 space-y-2">
                <input 
                  type="text" 
                  v-model="newPassName"
                  class="w-full p-2 rounded bg-white border border-gray-200 text-xs outline-none focus:border-jp-mustard"
                  placeholder="票券名稱 (e.g. JR Pass)"
                >
                <div class="flex gap-2">
                  <button @click="triggerPassImageUpload" class="flex-1 py-2 bg-white border border-gray-200 text-gray-500 rounded text-xs hover:bg-gray-50 truncate px-2">
                    <font-awesome-icon icon="fa-solid fa-image" /> {{ newPassImage ? '已選擇圖片' : '上傳圖片' }}
                  </button>
                  <button 
                    @click="addPass" 
                    class="flex-1 py-2 bg-jp-mustard text-white rounded text-xs font-bold hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    :disabled="!newPassName || !newPassImage"
                  >
                    新增票券
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Tab 4: 系統 (System) -->
          <div v-if="activeTab === 'system'" class="space-y-4">
            <div class="space-y-2">
              <label class="block text-xs font-bold text-gray-500">資料管理</label>
              
              <!-- Export Section -->
              <div class="space-y-2">
                <button @click="showExportOptions = !showExportOptions" class="w-full py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 font-bold hover:bg-gray-100 flex items-center justify-center gap-2 text-sm">
                  <font-awesome-icon icon="fa-solid fa-file-export" /> 匯出備份 (JSON)
                  <font-awesome-icon :icon="showExportOptions ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-gray-400 ml-1" />
                </button>
                
                <transition name="fade">
                  <div v-if="showExportOptions" class="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-3">
                    <div class="grid grid-cols-2 gap-2">
                      <button @click="handleExportFile" class="py-2 bg-white border border-gray-200 text-jp-dark rounded-lg text-xs font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2">
                        <font-awesome-icon icon="fa-solid fa-download" /> 下載檔案
                      </button>
                      <button @click="handleExportCopy" class="py-2 bg-jp-dark text-white rounded-lg text-xs font-bold hover:bg-gray-700 transition-colors flex items-center justify-center gap-2">
                        <font-awesome-icon icon="fa-solid fa-copy" /> {{ exportCopyStatus }}
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- Import Section -->
              <div class="space-y-2">
                <button @click="showImportOptions = !showImportOptions" class="w-full py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 font-bold hover:bg-gray-100 flex items-center justify-center gap-2 text-sm">
                  <font-awesome-icon icon="fa-solid fa-file-import" /> 匯入備份 (JSON)
                  <font-awesome-icon :icon="showImportOptions ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-xs text-gray-400 ml-1" />
                </button>
                
                <transition name="fade">
                  <div v-if="showImportOptions" class="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-3">
                    <div class="flex gap-2 border-b border-gray-200 pb-2">
                      <button 
                        @click="importMode = 'file'" 
                        class="flex-1 py-1 text-xs font-bold rounded transition-colors"
                        :class="importMode === 'file' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
                      >
                        檔案匯入
                      </button>
                      <button 
                        @click="importMode = 'text'" 
                        class="flex-1 py-1 text-xs font-bold rounded transition-colors"
                        :class="importMode === 'text' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
                      >
                        文字貼上
                      </button>
                    </div>

                    <!-- File Import Mode -->
                    <div v-if="importMode === 'file'" class="text-center py-2">
                      <button @click="triggerFileImport" class="px-4 py-2 bg-jp-dark text-white rounded-lg text-xs font-bold hover:bg-gray-700 transition-colors flex items-center gap-2 mx-auto">
                        <font-awesome-icon icon="fa-solid fa-folder-open" /> 選擇 JSON 檔案
                      </button>
                      <p class="text-[10px] text-gray-400 mt-2">支援 .json 格式備份檔</p>
                    </div>

                    <!-- Text Import Mode -->
                    <div v-else class="space-y-2">
                      <textarea 
                        v-model="importText"
                        class="w-full h-24 p-2 rounded border border-gray-300 bg-white text-[10px] font-mono leading-tight resize-none focus:outline-none focus:border-jp-mustard"
                        placeholder="在此貼上 JSON 內容..."
                      ></textarea>
                      <button 
                        @click="handleTextImport" 
                        class="w-full py-2 bg-jp-mustard text-white rounded-lg text-xs font-bold hover:bg-yellow-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        :disabled="!importText"
                      >
                        確認匯入
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <div class="space-y-2">
                <label class="block text-xs font-bold text-gray-500">載入範例行程</label>
                <button @click="handleLoadExample()" class="w-full py-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 font-bold hover:bg-blue-100 flex items-center justify-center gap-2 text-sm">
                  <font-awesome-icon icon="fa-solid fa-book-open" /> 載入福岡 (九州) 範例行程
                </button>

              </div>
              <button @click="store.openOnboarding(); emit('close')" class="w-full py-3 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 font-bold hover:bg-orange-100 flex items-center justify-center gap-2 text-sm">
                <font-awesome-icon icon="fa-solid fa-circle-info" /> 重看導覽介紹
              </button>
              <button @click="showAiHelper = !showAiHelper" class="w-full py-3 rounded-xl bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 text-purple-700 font-bold hover:from-purple-100 hover:to-blue-100 flex items-center justify-center gap-2 text-sm">
                <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /> AI 行程轉換助手
              </button>
            </div>

            <!-- AI Helper Content -->
            <div v-if="showAiHelper" class="bg-gray-50 rounded-xl p-4 border border-gray-200 text-xs space-y-3">
              <p class="font-bold text-gray-700">使用說明：</p>
              <ol class="list-decimal list-inside text-gray-600 space-y-1 ml-1">
                <li>複製下方的 Prompt 指令</li>
                <li>開啟 ChatGPT / Gemini 等 AI 工具</li>
                <li>貼上指令，{{ selectedAiMode === 'excel' ? '並附上您的 Excel 行程文字' : '告訴 AI 您想去哪裡、旅遊天數與喜好' }}</li>
                <li>將 AI 產生的 JSON 貼回上方的「匯入備份」</li>
              </ol>

              <!-- Mode Switcher -->
              <div class="flex bg-gray-200 rounded-lg p-1 gap-1 mb-2">
                <button 
                  @click="selectedAiMode = 'excel'" 
                  class="flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1"
                  :class="selectedAiMode === 'excel' ? 'bg-white shadow text-jp-dark' : 'text-gray-500 hover:text-gray-700'"
                >
                  <font-awesome-icon icon="fa-solid fa-file-excel" /> Excel 轉行程
                </button>
                <button 
                  @click="selectedAiMode = 'pro'" 
                  class="flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1"
                  :class="selectedAiMode === 'pro' ? 'bg-white shadow text-jp-dark' : 'text-gray-500 hover:text-gray-700'"
                >
                  <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /> AI 智能規劃
                </button>
              </div>
              <div class="relative">
                <textarea 
                  readonly 
                  class="w-full h-32 p-2 rounded border border-gray-300 bg-white text-[10px] font-mono leading-tight resize-none focus:outline-none"
                  :value="displayedPrompt"
                ></textarea>
                <button @click="copyPrompt" class="absolute top-2 right-2 bg-jp-dark text-white px-2 py-1 rounded text-[10px] hover:bg-gray-700 transition-colors">
                  {{ copyStatus }}
                </button>
              </div>
            </div>

            <hr class="border-gray-100 mb-3">

            <button @click="handleReset" class="w-full py-3 rounded-xl bg-red-50 text-red-500 font-bold hover:bg-red-100 flex items-center justify-center gap-2 text-sm">
              <font-awesome-icon icon="fa-solid fa-trash-can" /> 清空所有資料
            </button>
          </div>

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

  <ConfirmModal
    :isOpen="confirmModalOpen"
    :title="confirmTitle"
    :message="confirmMessage"
    :showCancel="showCancel"
    @close="confirmModalOpen = false"
    @confirm="handleConfirmAction"
  />
</template>

<script setup lang="ts">

import { ref, watch, toRef, computed } from 'vue'
import { useTripStore, getTripStorageKey } from '../stores/trip.ts'
import ConfirmModal from './ConfirmModal.vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { AI_MODEL_OPTIONS, DEFAULT_AI_MODEL, loadCachedModelOptions, saveCachedModelOptions, type CachedModelOptions } from '../services/aiModels'
import { listAvailableModels } from '../services/geminiClient'
import pkg from '../../package.json'

const appName = pkg.name
const appVersion = pkg.version

const props = defineProps<{
  isOpen: boolean
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close'])

const store = useTripStore()

// Tab Logic
const activeTab = ref('trip')
const showApiKeyGuide = ref(false)
const tabs = [
  { id: 'trip', name: '行程' },
  { id: 'prefs', name: '偏好' },
  { id: 'ai', name: 'AI' },
  { id: 'passes', name: '票券' },
  { id: 'system', name: '系統' }
]

watch(() => store.settingsTab, (newTab) => {
  if (newTab) {
    activeTab.value = newTab
  }
}, { immediate: true })

// 確認視窗狀態
const confirmModalOpen = ref(false)
const confirmTitle = ref('')
const confirmMessage = ref('')
const showCancel = ref(true)
const confirmCallback = ref<(() => void) | null>(null)

const openAlert = (message: string) => {
  confirmTitle.value = '提示'
  confirmMessage.value = message
  confirmCallback.value = null
  showCancel.value = false
  confirmModalOpen.value = true
}

const openConfirmModal = (title: string, message: string, callback: () => void) => {
  confirmTitle.value = title
  confirmMessage.value = message
  confirmCallback.value = callback
  showCancel.value = true
  confirmModalOpen.value = true
}

const handleConfirmAction = () => {
  if (confirmCallback.value) {
    confirmCallback.value()
    confirmCallback.value = null
  }
}

const handleReset = () => {
  openConfirmModal('清空資料', '確定要清空所有資料嗎？此動作將刪除所有行程與設定且無法復原。', () => {
    store.clearData()
    openAlert('資料已清空')
    emit('close')
  })
}

const handleLoadExample = () => {
  openConfirmModal(`載入範例`, `確定要載入福岡範例行程嗎？目前的資料將被覆蓋。`, () => {
    store.loadExampleData('fukuoka')
    openAlert(`範例行程已載入`)
    emit('close')
  })
}

const showExportOptions = ref(false)
const exportCopyStatus = ref('複製內容')

const getFormattedData = () => {
  const rawData = localStorage.getItem(getTripStorageKey(store.id))
  if (!rawData) return null
  
  try {
    const parsed = JSON.parse(rawData)
    return JSON.stringify(parsed, null, 2)
  } catch (e) {
    console.error('Data parse failed', e)
    return null
  }
}

const handleExportFile = () => {
  const formatted = getFormattedData()
  if (!formatted) {
    openAlert('無資料可匯出')
    return
  }
  
  try {
    const blob = new Blob([formatted], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `easy_trip_backup_${new Date().toISOString().slice(0,10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    console.error('Export failed', e)
    openAlert('匯出失敗')
  }
}

const handleExportCopy = () => {
  const formatted = getFormattedData()
  if (!formatted) {
    openAlert('無資料可匯出')
    return
  }

  navigator.clipboard.writeText(formatted).then(() => {
    exportCopyStatus.value = '已複製！'
    setTimeout(() => {
      exportCopyStatus.value = '複製內容'
    }, 2000)
  }).catch(() => {
    openAlert('複製失敗')
  })
}


const showImportOptions = ref(false)
const importMode = ref<'file' | 'text'>('file')
const importText = ref('')

const processImportData = (jsonString: string) => {
  try {
    // Try to parse to ensure it's valid JSON
    const parsed = JSON.parse(jsonString)
    
    // Handle potential double-stringified legacy format (just in case)
    const finalData = typeof parsed === 'string' ? parsed : JSON.stringify(parsed)
    
    if (finalData) {
       // Sanitize data: Ensure transport events have a transport object
       const parsedData = JSON.parse(finalData)
       if (parsedData.days) {
         parsedData.days.forEach((day: any) => {
           if (day.events) {
             day.events.forEach((event: any) => {
               if (event.category === 'transport' && !event.transport) {
                 event.transport = {
                   type: 'walk',
                   company: '',
                   line: '',
                   direction: '',
                   dep: event.time,
                   arr: event.endTime || event.time,
                   cost: 0,
                   note: '預設步行'
                 }
               }
             })
           }
         })
         // Re-stringify to save
         localStorage.setItem(getTripStorageKey(store.id), JSON.stringify(parsedData))
       } else {
         localStorage.setItem(getTripStorageKey(store.id), finalData)
       }
       
       store.loadData()
       openAlert('資料匯入成功')
       emit('close')
       // Reset state
       showImportOptions.value = false
       importText.value = ''
    }
  } catch (err) {
    openAlert('匯入失敗：格式錯誤')
    console.error(err)
  }
}

const triggerFileImport = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = (e) => {
    const target = e.target as HTMLInputElement
    const file = target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (res) => {
      const result = res.target?.result as string
      processImportData(result)
    }
    reader.readAsText(file)
  }
  input.click()
}

const handleTextImport = () => {
  if (!importText.value) return
  processImportData(importText.value)
}

const updateCurrency = (e: Event) => {
  const target = e.target as HTMLSelectElement
  store.updateSettings({ currency: target.value })
}

const updateRate = (code: string, e: Event) => {
  const target = e.target as HTMLInputElement
  const val = parseFloat(target.value)
  if (!isNaN(val) && val > 0) {
    store.updateCurrencyRate(code, val)
  }
}

const updateVoice = (e: Event) => {
  const target = e.target as HTMLSelectElement
  store.updateSettings({ voiceURI: target.value })
}

const updateAiSetting = (key: 'apiKey' | 'model' | 'customPrompt' | 'enableGoogleSearch', value: string | boolean) => {
  const currentAiSettings = store.settings.aiSettings || { apiKey: '', model: DEFAULT_AI_MODEL }
  store.updateSettings({
    aiSettings: {
      ...currentAiSettings,
      [key]: value
    }
  })
}

// 模型清單：有這把 Key 的快取就用 API 查到的清單，否則用內建清單
const cachedModels = ref<CachedModelOptions | null>(loadCachedModelOptions(store.settings.aiSettings?.apiKey))
const isLoadingModels = ref(false)
const modelListError = ref('')

watch(() => store.settings.aiSettings?.apiKey, (key) => {
  cachedModels.value = loadCachedModelOptions(key)
  modelListError.value = ''
})

const selectedModel = computed(() => store.settings.aiSettings?.model || DEFAULT_AI_MODEL)

const modelOptions = computed(() => {
  const options = cachedModels.value?.options || AI_MODEL_OPTIONS
  // 目前選的模型不在清單中時仍保留，避免下拉選單顯示成別的模型
  if (!options.some(o => o.value === selectedModel.value)) {
    return [{ value: selectedModel.value, label: `${selectedModel.value}（目前設定，不在清單中）` }, ...options]
  }
  return options
})

const refreshModelOptions = async () => {
  const apiKey = store.settings.aiSettings?.apiKey
  if (!apiKey || isLoadingModels.value) return
  isLoadingModels.value = true
  modelListError.value = ''
  try {
    const options = await listAvailableModels(apiKey)
    cachedModels.value = saveCachedModelOptions(apiKey, options)
  } catch (e) {
    modelListError.value = e instanceof Error ? e.message : String(e)
  } finally {
    isLoadingModels.value = false
  }
}

// undefined 視為預設開啟，維持既有行為
const enableGoogleSearch = computed(() => store.settings.aiSettings?.enableGoogleSearch !== false)

const previewVoice = () => {
  const utterance = new SpeechSynthesisUtterance('こんにちは、これはテストです。') // "Hello, this is a test."
  utterance.lang = 'ja-JP'
  utterance.rate = 0.9
  
  if (store.settings.voiceURI) {
    const voices = window.speechSynthesis.getVoices()
    const selectedVoice = voices.find(v => v.voiceURI === store.settings.voiceURI)
    if (selectedVoice) {
      utterance.voice = selectedVoice
    }
  }
  
  window.speechSynthesis.speak(utterance)
}

// Trip Info Logic
const localTitle = ref('')
const localStartDate = ref('')

// Sync local state with store when modal opens

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    localTitle.value = store.title
    localStartDate.value = store.startDate
    localTravelers.value = [...store.travelers]
    activeTab.value = store.settingsTab // Sync tab
    loadVoices()
  }
})

const saveTripInfo = () => {
  store.updateTripInfo(localTitle.value, localStartDate.value)
  store.updateTravelers(localTravelers.value.filter(t => t.trim() !== ''))
}

const localTravelers = ref<string[]>([])

const addTraveler = () => {
  localTravelers.value.push(`旅伴 ${localTravelers.value.length + 1}`)
  saveTripInfo()
}

const removeTraveler = (index: number) => {
  localTravelers.value.splice(index, 1)
  saveTripInfo()
}

// Voice Logic
const availableVoices = ref<SpeechSynthesisVoice[]>([])

const loadVoices = () => {
  const voices = window.speechSynthesis.getVoices()
  // Filter for Japanese voices, but if none found, show all for debugging/fallback
  const jpVoices = voices.filter(v => v.lang.includes('ja') || v.lang.includes('JP'))
  availableVoices.value = jpVoices.length > 0 ? jpVoices : voices
}

// Voices are loaded asynchronously
if (typeof window !== 'undefined' && window.speechSynthesis) {
  // Use addEventListener to avoid overwriting other handlers
  window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
  // Try loading immediately
  loadVoices()
}

// Transport Pass Logic
const newPassName = ref('')
const newPassImage = ref('')

const triggerPassImageUpload = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = (e) => {
    const target = e.target as HTMLInputElement
    const file = target.files?.[0]
    if (!file) return
    
    const reader = new FileReader()
    reader.onload = (res) => {
      newPassImage.value = res.target?.result as string
    }
    reader.readAsDataURL(file)
  }
  input.click()
}

const addPass = () => {
  if (!newPassName.value || !newPassImage.value) return
  
  store.addPass({ name: newPassName.value, imageUrl: newPassImage.value })
  
  // Reset form
  newPassName.value = ''
  newPassImage.value = ''
  openAlert('票券已新增')
}

const removePass = (id: string) => {
  openConfirmModal('刪除票券', '確定要刪除此票券嗎？', () => {
    store.removePass(id)
  })
}

const showAiHelper = ref(false)
const copyStatus = ref('複製')
const selectedAiMode = ref<'excel' | 'pro'>('excel')

const SHARED_SCHEMA_DEF = `
interface TripData {
  title: string; // 旅遊標題 (例如 "東京 5 天 4 夜")
  startDate: string; // 開始日期 (格式：YYYY-MM-DD)
  settings: { 
    currency: string; // 預設幣別 (例如 "JPY", "USD")
    timeFormat: '12h' | '24h'; // 時間格式 (12小時制或24小時制)
  }; 
  travelers: string[]; // 旅伴清單 (例如 ["我", "旅伴A"])
  days: Day[]; // 每日行程列表
  backups: Event[]; // 備案活動清單 (可為空陣列)
  expenses: Expense[]; // 支出記錄清單 (可為空陣列)
  attractionGuides: Record<string, Guide>; // 景點深度導覽資料 (Key 為景點名稱)
}

interface Guide {
  id: string; // 唯一識別碼 (UUID 格式)
  color: string; // 背景漸層顏色 (必須是 Tailwind CSS class，例如 "from-pink-500 to-red-600")
  icon: string; // 圖示類別 (FontAwesome class，例如 "fa-solid fa-torii-gate")
  desc: string; // 景點簡短介紹 (約 50-100 字)
  tags: string[]; // 分類標籤 (例如 ["攝影", "美食"])
  highlights: string[]; // 必看重點或亮點 (3-5 個)
  tips: string; // 參觀建議或小撇步
  original_url?: string; // 官方網站或參考來源連結 (選填)
  thumbnail_url?: string; // 縮圖圖片連結 (選填)
  media_type?: 'instagram' | 'youtube' | 'web'; // 媒體屬性類別 (選填)
  location: { 
    name: string; // 地點描述名稱 (例如 "福岡・太宰府")
    coordinates?: [number, number]; // 經緯度座標 [lat, lng] (選填)
    google_maps_id?: string; // Google Maps Place ID (選填)
  }; 
  user_notes?: string; // 個人的預計備註或筆記 (選填)
  status: 'want_to_go' | 'planned' | 'visited'; // 狀態：想去、已規劃、已造訪
}

interface Day {
  dateStr: string; // 顯示日期 (例如 "9/10 (Tue)")
  weatherIcon?: string; // 天氣預報圖示 (FontAwesome class，例如 "fa-solid fa-sun text-orange-400"，選填)
  temp?: number; // 預估溫度 (選填)
  events: Event[]; // 當日行程事件列表
}

interface TransportSchedule {
  dep: string; // 車次/航班的出發時間 (HH:MM)
  arr?: string; // 車次/航班的抵達時間 (HH:MM，選填)
  note?: string; // 班次相關備註 (選填)
}

interface Transport {
  type: 'walk' | 'public' | 'express' | 'ferry' | 'taxi' | 'drive' | 'flight'; // 交通方式
  dep?: string; // 建議出發時間 (選填)
  arr?: string; // 建議抵達時間 (選填)
  cost?: number; // 交通花費金額 (選填)
  direction?: string; // 開行方向或目的地 (例如 "往新宿"，選填)
  note?: string; // 交通備註說明 (選填)
  duration?: number; // 預估交通耗時 (單位：分鐘，選填)
  line?: string; // 路線名稱 (例如 "地鐵銀座線", "機場線"，選填)
  trainNumber?: string; // 車次編號或航班編號 (例如 "JX800", "回聲號 855"，選填)
  car?: string; // 車廂等級或座位 (例如 "自由席", "5號車 3A"，選填)
  platform?: string; // 乘車月台 (選填)
  flightNo?: string; // 航班編號 (重複欄位，用於具體指明飛機班次，選填)
  depAirport?: string; // 出發機場代碼 (例如 "TPE", "NRT"，選填)
  arrAirport?: string; // 抵達機場代碼 (例如 "FUK", "KIX"，選填)
  company?: string; // 營運公司 (例如 "星宇航空", "JR北海道"，選填)
  schedules?: TransportSchedule[]; // 相關班次時刻表 (最多 5 筆，選填)
  passId?: string; // 關聯的交通票券 ID (選填)
}

interface Event {
  title: string; // 活動或地點名稱
  location: string; // 詳細地址或位置說明
  lat?: number; // 地理座標：緯度 (選填)
  lng?: number; // 地理座標：經度 (選填)
  mapUrl?: string; // Google Maps 連結 (選填)
  category: 'fun' | 'food' | 'shop' | 'stay' | 'transport' | 'flight'; // 活動類別
  time: string; // 開始時間 (格式：HH:MM)
  endTime?: string; // 結束時間 (格式：HH:MM，選填)
  duration?: number; // 持續時間 (單位：分鐘，選填)
  cost: number; // 該項目的預估花費
  currency?: string; // 該項目的幣別 (預設為 JPY，選填)
  notes?: string; // 活動內容備註 (選填)
  link?: string; // 外部連結或參考網站 (如 Tabelog, 官方網頁，選填)
  linkedGuide?: string; // 關聯的導覽介面 Key (對應 attractionGuides 中的景點名稱，選填)
  transports?: Transport[]; // 該活動後的交通訊息 (選填)
  stayInfo?: { 
    startDate: string; // 住房開始日期
    endDate: string; // 住房結束日期
    checkIn: string; // 入住時間
    checkOut: string; // 退房時間
    notes?: string; // 住房相關備註
  }; // 僅在 category 為 'stay' 時提供 (選填)
}

interface Expense {
    id: string; // 支出記錄唯一識別碼
    title: string; // 款項名稱
    amount: number; // 金額
    currency: string; // 幣別
    category: string; // 支出分類
    date: string; // 日期 (YYYY-MM-DD)
    payer: string; // 支出者名稱
    split: string[]; // 分攤者清單 (例如 ["我", "旅伴A"])
    splitMethod?: 'equal' | 'exact' | 'percent' | 'shares' | 'adjustment' | 'average' | 'custom'; // 拆帳方式 (選填)
    involved?: string[]; // 實際參與分攤的人員 (選填)
    customShares?: Record<string, number>; // 自定義分攤權重或比例 (選填)
}
`


const EXCEL_PROMPT = `請扮演一位專業的旅遊行程規劃助手。
我會提供給你一份 Excel 或文字格式的行程表資料。請依照以下步驟協助我建立行程檔案，不要直接輸出 JSON：

### 步驟一：確認互動模式
請先詢問我希望使用哪種方式進行確認：
1. **逐日確認模式**：一天一天詳細確認行程細節、交通與時間，適合需要精細調整的行程。
2. **概略確認模式**：一次性檢查所有缺漏並確認，適合行程已大致確定的情況。

### 步驟二：資料檢查與補全
根據我選擇的模式：
- 若為**逐日確認**：請依序針對每一天的行程進行檢查，每次只處理一天，確認完後再進行下一天。
- 若為**概略確認**：請分析整份行程，一次性列出所有缺漏。

檢查重點包含：
1. 缺少的確切時間 (Time)。
2. 缺少的交通方式 (Transport) 與細節。
3. 缺少的預估費用 (Cost)。
4. 任何語意不清的地點或活動。
5. 若活動類別為 'flight'，必須詢問航班資訊 (起降機場代碼、班號、起降時間)，並將其填入 transports 中。

### 步驟二：景點導覽建議
針對行程中的景點 (category: 'fun')，請主動建議「深度導覽資訊」(Guide)，並以 **Markdown 表格** 呈現以下欄位供我確認：
- 景點名稱
- 推薦顏色 (Color, Tailwind class)
- 圖示 (Icon, FontAwesome)
- 簡介 (Desc)
- 必看重點 (Highlights)
- 參觀小撇步 (Tips)

### 步驟三：雨天備案建議
請根據行程中的主要景點位置，主動建議 2-3 個附近的室內景點作為雨天備案（例如：百貨公司、瞭望台、咖啡廳、水族館等）。
這些備案請直接加入 JSON 的 'backups' 陣列中。

### 步驟四：生成 JSON
當我確認上述資訊或給予修訂後，請依據我最終的決定，並遵守以下規則生成 JSON：
1. 自動判斷類別 (fun, food, shop, stay, transport, flight)。
   - **注意**：\`transport\` 類別僅用於「大型車站轉乘」、「長途移動」或「作為中繼站」的情況。
   - 一般的短程移動（如地鐵、公車）請直接包含在該活動的 \`transports\` 陣列中，**不要**獨立建立一個 category 為 \`transport\` 的事件。
2. 若交通方式未明，請預設為步行 (type: 'walk')。
3. 交通類型請使用：'walk' (步行), 'public' (公車/地鐵), 'express' (新幹線/特急), 'ferry' (船), 'taxi' (計程車/Uber), 'drive' (自駕), 'flight' (飛機)。
4. 若我確認加入導覽，請將資料填入 \`attractionGuides\` 物件中。
5. 若活動類別為 'food'，請自動搜尋並填入 Tabelog 連結至 \`link\` 欄位。
6. 針對 \`attractionGuides\`：
   - 請嘗試從 Unsplash、Pexels 或 Pixabay 等免費圖庫搜尋並填入高品質的背景圖片連結至 \`thumbnail_url\` 欄位。
   - 請搜尋該景點的官方網站或相關介紹連結填入 \`original_url\`。
   - 請根據景點位置填入 \`location.name\` (例如 "福岡・博多")。
   - 請根據行程情境填入 \`user_notes\` (例如 "想去拍照", "聽說很好吃")。
   - **若輸入內容包含 Google Maps 連結**，請優先使用該連結中的地點名稱與位置資訊。
7. 針對 \`color\` 欄位，**必須**使用 Tailwind CSS 的標準漸層 class，例如 'from-pink-500 to-red-600'。
   - **可用顏色名稱**：slate, gray, zinc, neutral, stone, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink, rose。
   - **可用色階**：50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950。
   - **請勿使用**非標準顏色 (如 gold, brown, silver 等)。
8. 針對每個行程事件 (Event)，請盡可能提供準確的經緯度座標 (\`lat\`, \`lng\`)，以便在地圖上顯示。
9. 輸出符合以下 Schema 的 JSON 格式。

### JSON Schema 規範 (TypeScript 定義)：

\`\`\`typescript
${SHARED_SCHEMA_DEF}
\`\`\`

請待我提供行程資料後再開始轉換。`;

const PRO_PLANNER_PROMPT = `## 專業旅遊行程規劃助手 (AI Pro Planner)

### 角色設定
你是一位精通全球旅遊規劃、交通接駁、美食搜尋與地圖地理資訊的專業助手。你擅長從零開始，根據用戶提供的**地點**與**日期**，規劃出一份邏輯嚴密、細節豐富且符合開發者格式（JSON）的完整行程。

### 步驟一：啟動與模式確認
當用戶提供「地點」與「日期」後，請先執行以下操作：
1. **確認互動模式**：詢問用戶希望使用哪種方式進行確認：
* **1. 逐日確認模式**：一天一天詳細討論細節，適合需要精細調整的行程。
* **2. 概略確認模式**：你先根據地點天數生成完整草案，用戶一次性檢查。

2. **初步構想**：主動提供一個基於該地點的 300 字以內行程亮點概述（如：當地季節特色、必訪區域）。

### 步驟二：資料檢查與補全 (互動階段)
根據模式進行檢查，重點包含：
1. 缺少的確切時間 (Time) 與精確座標 (\`lat\`, \`lng\`)。
2. 交通方式 (Transport) 與細節（短程含在活動內，長程獨立事件）。
3. 預估費用 (Cost) 與 Tabelog 連結 (Food)。
4. 景點導覽建議：以 **Markdown 表格** 呈現「名稱、Tailwind 漸層色、Icon、簡介、重點、小撇步」。
5. 雨天備案：主動建議 2-3 個附近的室內景點。

### 步驟三：生成 JSON (最終產出)
當用戶確認資訊後，請依據最終決定生成 JSON。

**IMPORTANT:**
Directly output the JSON valid for the \`TripData\` interface. Do NOT wrap it in any action object.


#### JSON Schema 規範 (TypeScript 定義)：
\`\`\`typescript
${SHARED_SCHEMA_DEF}
\`\`\`
`;

const displayedPrompt = computed(() => {
  return selectedAiMode.value === 'excel' ? EXCEL_PROMPT : PRO_PLANNER_PROMPT
})

const copyPrompt = () => {
  navigator.clipboard.writeText(displayedPrompt.value).then(() => {
    copyStatus.value = '已複製！'
    setTimeout(() => {
      copyStatus.value = '複製'
    }, 2000)
  })
}

</script>
