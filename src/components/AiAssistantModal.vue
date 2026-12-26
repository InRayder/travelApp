<template>
  <transition :name="isPhone ? 'slide-up' : 'slide-left'">
    <!-- 手機：底部彈窗；iPad／桌面：右側抽屜，行程與地圖保持可見（POC「AI 助理 側邊抽屜」） -->
    <div v-if="isOpen" class="fixed inset-0 flex pointer-events-none" :class="isPhone ? 'items-end justify-center' : 'items-stretch justify-end'" :style="{ zIndex }">
      <div class="absolute inset-0 pointer-events-auto transition-opacity" :class="isPhone ? 'bg-black/30' : 'bg-black/10'" @click="emit('close')"></div>
      <div
        class="bg-white w-full shadow-2xl pointer-events-auto flex flex-col relative z-50"
        :class="isPhone ? 'max-w-md rounded-t-3xl h-[80vh]' : 'max-w-[460px] h-full border-l border-[#ECE6D6] pt-[env(safe-area-inset-top)]'"
      >
        
        <!-- Header -->
        <!-- Header -->
        <div class="p-4 border-b border-gray-100 flex justify-between items-center bg-white shrink-0" :class="{ 'rounded-t-3xl': isPhone }">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs shadow-lg transition-colors duration-300"
                 :class="isAllPowerfulMode ? 'bg-gradient-to-br from-red-500 to-orange-500' : 'bg-gradient-to-br from-purple-500 to-blue-500'">
              <font-awesome-icon :icon="isAllPowerfulMode ? 'fa-solid fa-dragon' : 'fa-solid fa-wand-magic-sparkles'" />
            </div>
            <div>
              <h3 class="font-bold text-jp-dark flex items-center gap-2">
                {{ isAllPowerfulMode ? '全能助手' : 'AI 行程助手' }}
                <span v-if="isAllPowerfulMode" class="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded border border-red-200">BETA</span>
              </h3>
              <div class="flex items-center gap-2">
                <p class="text-[10px] text-gray-400" v-if="store.settings.aiSettings?.model">
                    {{ store.settings.aiSettings.model }}
                </p>
                <!-- Mode Toggle -->
                <button 
                    @click="toggleMode" 
                    class="text-[10px] px-2 py-0.5 rounded-full border transition-all flex items-center gap-1"
                    :class="isAllPowerfulMode ? 'bg-red-50 border-red-200 text-red-600' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'"
                >
                    <font-awesome-icon :icon="isAllPowerfulMode ? 'fa-solid fa-toggle-on' : 'fa-solid fa-toggle-off'" />
                    {{ isAllPowerfulMode ? '全能模式' : '一般模式' }}
                </button>
                <!-- 經驗回流：要不要參考過去的旅行（預設參考，可以取消） -->
                <button
                    v-if="historyTrips"
                    type="button"
                    class="text-[10px] px-2 py-0.5 rounded-full border transition-all flex items-center gap-1"
                    :class="useHistory ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-gray-50 border-gray-200 text-gray-400'"
                    :aria-pressed="useHistory"
                    :title="useHistory ? '目前會參考你過去旅行按讚、踩雷的地方，點一下取消' : '目前不參考過去的旅行，點一下改成參考'"
                    data-test="assistant-use-history"
                    @click="useHistory = !useHistory"
                >
                    <font-awesome-icon :icon="useHistory ? 'fa-solid fa-clock-rotate-left' : 'fa-solid fa-ban'" />
                    {{ useHistory ? `參考過去 ${historyTrips} 趟` : '不參考過去' }}
                </button>
              </div>
            </div>
          </div>
          
          <div class="flex items-center gap-2">
            <!-- Settings Button -->
            <button @click="store.setSettingsOpen(true, 'ai')" class="w-8 h-8 rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-jp-dark flex items-center justify-center transition-colors" title="AI 設定">
                <font-awesome-icon icon="fa-solid fa-cog" />
            </button>
            <!-- Clear Chat Button -->
            <button @click="clearChat" class="w-8 h-8 rounded-full bg-gray-50 text-gray-400 hover:bg-red-50 hover:text-red-500 flex items-center justify-center transition-colors" title="清除對話">
                <font-awesome-icon icon="fa-solid fa-trash-can" />
            </button>
            <!-- Close Button -->
            <button @click="emit('close')" class="w-8 h-8 rounded-full bg-gray-100 text-gray-400 hover:bg-gray-200 flex items-center justify-center transition-colors">
                <font-awesome-icon icon="fa-solid fa-times" />
            </button>
          </div>
        </div>

        <!-- Chat Area -->
        <div class="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50" ref="chatContainer">
          <!-- Welcome Message -->
          <div class="flex gap-3">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs shrink-0 mt-1 shadow-md"
                 :class="isAllPowerfulMode ? 'bg-gradient-to-br from-red-500 to-orange-500' : 'bg-gradient-to-br from-purple-500 to-blue-500'">
              <font-awesome-icon :icon="isAllPowerfulMode ? 'fa-solid fa-dragon' : 'fa-solid fa-robot'" />
            </div>
            <div class="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm text-sm text-gray-700 max-w-[85%] border border-gray-100">
              <p v-if="!isAllPowerfulMode">你好！我是你的 AI 行程助手。我可以回答關於你行程的問題，或是提供旅遊建議。請問有什麼我可以幫你的嗎？</p>
              <p v-else>已切換至全能模式！我可以協助您<span class="font-bold">修改現有行程</span>、調整順序或重新規劃。請告訴我您想怎麼調整？(修改操作需要您的確認)</p>
            </div>
          </div>

          <!-- Messages -->
          <div v-for="(msg, idx) in messages" :key="idx" class="flex gap-3" :class="{'flex-row-reverse': msg.role === 'user'}">
            <!-- Avatar -->
            <div v-if="msg.role === 'model'" class="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs shrink-0 mt-1 shadow-md"
                 :class="isAllPowerfulMode ? 'bg-gradient-to-br from-red-500 to-orange-500' : 'bg-gradient-to-br from-purple-500 to-blue-500'">
              <font-awesome-icon :icon="isAllPowerfulMode ? 'fa-solid fa-dragon' : 'fa-solid fa-robot'" />
            </div>
            <div v-else class="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-xs shrink-0 mt-1">
              <font-awesome-icon icon="fa-solid fa-user" />
            </div>

            <!-- Bubble -->
            <div 
              class="p-3 rounded-2xl shadow-sm text-sm max-w-[85%] break-words"
              :class="msg.role === 'user' ? 'bg-jp-dark text-white rounded-tr-none' : 'bg-white text-gray-700 rounded-tl-none border border-gray-100'"
            >
              <div v-if="msg.role === 'model'" v-html="renderAiMarkdown(msg.text)" class="markdown-body"></div>
              <div v-else class="whitespace-pre-wrap">{{ msg.text }}</div>
              <SearchSuggestions v-if="msg.grounding" :grounding="msg.grounding" class="mt-2" />

              <!-- Action Confirmation Card -->
              <div v-if="msg.pendingAction && msg.actionStatus === 'pending'" class="mt-3 bg-gray-50 rounded-xl p-3 border border-gray-200">
                <div class="flex items-center gap-2 mb-2 text-xs font-bold text-gray-600">
                  <font-awesome-icon icon="fa-solid fa-bolt" class="text-yellow-500" />
                  建議操作：{{ 
                    msg.pendingAction.action === 'add_event' ? '新增行程' : 
                    msg.pendingAction.action === 'add_guide' ? '新增攻略' : 
                    msg.pendingAction.action === 'modify_days' ? '修改行程' : '新增會話' 
                  }}
                </div>
                
                <div class="text-xs text-gray-500 mb-3 bg-white p-2 rounded border border-gray-100 overflow-y-auto"
                     :class="msg.pendingAction.action === 'modify_days' ? 'max-h-80' : 'max-h-40'">
                  <div v-if="msg.pendingAction.action === 'add_event'">
                    <span class="font-bold">{{ msg.pendingAction.event.title }}</span><br>
                    {{ msg.pendingAction.event.time }} @ {{ msg.pendingAction.event.location }}
                  </div>
                  <div v-else-if="msg.pendingAction.action === 'add_guide'">
                    <span class="font-bold">{{ msg.pendingAction.name }}</span><br>
                    {{ msg.pendingAction.guide.desc }}
                  </div>
                  <div v-else-if="msg.pendingAction.action === 'modify_days'">
                    <div v-if="msg.pendingAction.reason" class="mb-2 text-gray-600">
                      <font-awesome-icon icon="fa-solid fa-lightbulb" class="text-yellow-500 mr-1" />{{ msg.pendingAction.reason }}
                    </div>
                    <div v-for="dd in getDayDiffs(msg.pendingAction)" :key="dd.dayIndex" class="mb-3 bg-gray-50 p-2 rounded-lg">
                      <div class="flex items-center justify-between font-bold text-gray-700 mb-2 border-b border-gray-200 pb-1">
                        <span>Day {{ dd.dayIndex + 1 }} 差異預覽</span>
                        <span v-if="!dd.missing" class="flex gap-1 text-[10px] font-normal">
                          <span v-if="dd.summary.added" class="px-1.5 rounded bg-green-100 text-green-700">+{{ dd.summary.added }} 新增</span>
                          <span v-if="dd.summary.modified" class="px-1.5 rounded bg-amber-100 text-amber-700">~{{ dd.summary.modified }} 調整</span>
                          <span v-if="dd.summary.removed" class="px-1.5 rounded bg-red-100 text-red-600">-{{ dd.summary.removed }} 移除</span>
                          <span v-if="!dd.summary.added && !dd.summary.modified && !dd.summary.removed" class="px-1.5 rounded bg-gray-100 text-gray-500">無變更</span>
                        </span>
                      </div>
                      <div v-if="dd.missing" class="text-[10px] text-red-500 italic">找不到這一天，套用時會略過</div>
                      <div v-else-if="dd.items.length === 0" class="text-[10px] text-gray-300 italic text-center">這天沒有行程</div>
                      <div v-else class="space-y-1 text-[10px]">
                        <div v-for="(it, i) in dd.items" :key="i"
                             class="rounded px-2 py-1 border-l-2"
                             :class="{
                               'bg-green-50 border-green-400 text-green-800': it.status === 'added',
                               'bg-red-50 border-red-300 text-red-500 line-through': it.status === 'removed',
                               'bg-amber-50 border-amber-400 text-amber-800': it.status === 'modified',
                               'bg-white border-gray-200 text-gray-400': it.status === 'unchanged'
                             }">
                          <div class="flex items-center gap-1 truncate">
                            <span class="w-3 shrink-0 font-bold">{{ it.status === 'added' ? '+' : it.status === 'removed' ? '−' : it.status === 'modified' ? '~' : '' }}</span>
                            <span class="font-mono">{{ (it.after || it.before)?.time }}</span>
                            <span class="truncate" :class="{ 'font-bold': it.status !== 'unchanged' }">{{ (it.after || it.before)?.title }}</span>
                          </div>
                          <div v-for="c in it.changes" :key="c.key" class="pl-4 text-[10px] text-amber-700 truncate">
                            {{ c.label }}：<span class="line-through text-gray-400">{{ c.before || '（空）' }}</span> → <span class="font-bold">{{ c.after || '（空）' }}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <label v-if="countRemoved(msg.pendingAction) > 0" class="flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer select-none">
                      <input type="checkbox" v-model="msg.keepRemovedAsBackup" class="accent-jp-dark" />
                      將被移除的 {{ countRemoved(msg.pendingAction) }} 個活動移到「備案」，之後還能加回來
                    </label>
                  </div>
                  <div v-else>
                    <span class="font-bold">{{ msg.pendingAction.phrase.chinese }}</span><br>
                    {{ msg.pendingAction.phrase.japanese }}
                  </div>
                </div>

                <div class="flex gap-2">
                  <button 
                    @click="confirmAction(idx)"
                    class="flex-1 bg-jp-dark text-white py-1.5 rounded-lg text-xs font-bold hover:bg-gray-700 transition-colors"
                  >
                    確認{{ msg.pendingAction.action === 'modify_days' ? '修改' : '新增' }}
                  </button>
                  <button 
                    @click="cancelAction(idx)"
                    class="flex-1 bg-gray-200 text-gray-600 py-1.5 rounded-lg text-xs font-bold hover:bg-gray-300 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </div>

              <!-- Action Result -->
              <div v-if="msg.actionStatus === 'confirmed'" class="mt-2 text-xs text-green-600 flex items-center gap-2 flex-wrap">
                <span class="flex items-center gap-1">
                  <font-awesome-icon icon="fa-solid fa-check-circle" />
                  已完成操作
                </span>
                <button
                  v-if="msg.undoSnapshot"
                  @click="undoAction(idx)"
                  class="ml-auto flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-jp-dark font-bold transition-colors"
                >
                  <font-awesome-icon icon="fa-solid fa-rotate-left" />
                  復原修改
                </button>
              </div>
              <div v-if="msg.actionStatus === 'reverted'" class="mt-2 text-xs text-gray-500 flex items-center gap-1">
                <font-awesome-icon icon="fa-solid fa-rotate-left" />
                已復原為修改前的行程
              </div>
              <div v-if="msg.actionStatus === 'cancelled'" class="mt-2 text-xs text-gray-400 flex items-center gap-1">
                <font-awesome-icon icon="fa-solid fa-ban" />
                已取消操作
              </div>
            </div>
          </div>

          <!-- Loading Indicator -->
          <div v-if="isLoading" class="flex gap-3">
            <div class="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs shrink-0 mt-1 shadow-md"
                 :class="isAllPowerfulMode ? 'bg-gradient-to-br from-red-500 to-orange-500' : 'bg-gradient-to-br from-purple-500 to-blue-500'">
              <font-awesome-icon :icon="isAllPowerfulMode ? 'fa-solid fa-dragon' : 'fa-solid fa-robot'" />
            </div>
            <div class="bg-white p-3 rounded-2xl rounded-tl-none shadow-sm text-sm text-gray-500 border border-gray-100 flex items-center gap-2">
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75"></div>
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150"></div>
            </div>
          </div>
          
          <!-- Error Message -->
           <div v-if="error" class="text-center py-2">
             <span class="bg-red-100 text-red-600 text-xs px-3 py-1 rounded-full border border-red-200">
               <font-awesome-icon icon="fa-solid fa-circle-exclamation" class="mr-1" />
               {{ error }}
             </span>
           </div>
        </div>

        <!-- Input Area -->
        <div class="p-4 bg-white border-t border-gray-100 shrink-0 relative">
          <!-- Lock Overlay -->
          <div v-if="hasPendingAction" class="absolute inset-0 bg-white/80 backdrop-blur-[1px] z-10 flex items-center justify-center">
            <div class="bg-white shadow-lg border border-gray-200 rounded-full px-4 py-2 text-xs font-bold text-gray-600 flex items-center gap-2 animate-pulse">
                <font-awesome-icon icon="fa-solid fa-lock" />
                等待確認中...
            </div>
          </div>

          <div v-if="!hasApiKey" class="text-center py-2 space-y-2">
            <p class="text-xs text-gray-500">請先登入並輸入邀請碼，或輸入自己的 Gemini API Key。</p>
            <button @click="emit('open-settings')" class="bg-jp-mustard text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-yellow-600 transition-colors">
              前往設定
            </button>
          </div>
          <div v-else class="space-y-3">
            <!-- Suggested Questions -->
            <div class="flex gap-2 overflow-x-auto pb-2 no-scrollbar mask-gradient-right" v-if="messages.length === 0">
              <button 
                v-for="q in suggestedQuestions" 
                :key="q"
                @click="useSuggestion(q)"
                class="whitespace-nowrap px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-full text-xs text-gray-600 hover:bg-purple-50 hover:border-purple-200 hover:text-purple-700 transition-colors flex-shrink-0"
              >
                {{ q }}
              </button>
            </div>

            <div class="flex gap-2 relative">
            <textarea 
              v-model="inputText" 
              @keydown.enter="e => shouldSubmitOnEnter(e, { allowShiftNewline: true }) && sendMessage()"
              rows="1"
              class="w-full bg-gray-50 p-3 pr-12 rounded-xl outline-none text-sm resize-none max-h-32 focus:ring-2 focus:ring-purple-100 border border-gray-200 transition-all"
              :placeholder="isAllPowerfulMode ? '全能模式：請輸入修改指令...' : '輸入訊息...'"
              :disabled="isLoading"
            ></textarea>
            <button 
              @click="sendMessage" 
              :disabled="!inputText.trim() || isLoading"
              class="absolute right-2 bottom-2 w-8 h-8 bg-jp-dark text-white rounded-lg flex items-center justify-center hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
            >
              <font-awesome-icon icon="fa-solid fa-paper-plane" class="text-xs" />
            </button>
          </div>
          </div>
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
import SearchSuggestions from './SearchSuggestions.vue'
import { groundings } from '../services/grounding'
import type { Grounding } from '../../shared/grounding'
import { shouldSubmitOnEnter } from '../utils/ime'
import { ref, computed, watch, nextTick, toRef } from 'vue'
import { useTripStore } from '../stores/trip'
import { useConversationStore } from '../stores/conversations'
import { TIME_ADJUSTMENT_AI_DOCS } from '../utils/TimeAdjustmentUtil'
import { chat, toAiError } from '../services/geminiClient'
import ConfirmModal from './ConfirmModal.vue'
import { renderAiMarkdown } from '../utils/aiMarkdown'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useLayoutMode } from '../composables/useLayoutMode'
import { buildDayDiffs } from '../utils/itineraryDiff'
import type { Event } from '../stores/types'
import { experience, historyFor, pastTripCount } from '../services/experience'
import { historyPrompt } from '../utils/experience'
import { aiKind, KIND_ENUM } from '../utils/placeKind'
import { foodLinkFor, isJapanTrip, tabelogSearchUrl } from '../utils/foodLink'
import { upgradeTabelogLinks } from '../services/tabelogLookup'

const props = defineProps<{
  isOpen: boolean
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const { isPhone } = useLayoutMode()

const emit = defineEmits(['close', 'open-settings'])
const store = useTripStore()
// 經驗回流：這次對話要不要參考過去的旅行
const useHistory = ref(true)
const historyTrips = computed(() => (experience.useHistory ? pastTripCount({ id: store.id || '', title: store.title, startDate: store.startDate }) : 0))
const conversationStore = useConversationStore()

/** 套用 modify_days 前留下的快照，用於一鍵復原 */
interface UndoSnapshot {
  /** 套用前各天的行程（深拷貝） */
  before: { dayIndex: number; events: Event[] }[]
  /** 套用後各天的行程 JSON，用來偵測之後是否又被手動改過 */
  afterJson: string
  /** 因「移到備案」而新增到 store.backups 的活動 id */
  addedBackupIds: string[]
}

interface ChatMessage {
  role: 'user' | 'model'
  text: string
  pendingAction?: any
  actionStatus?: 'pending' | 'confirmed' | 'cancelled' | 'reverted'
  /** modify_days：被移除的活動是否移到備案 */
  keepRemovedAsBackup?: boolean
  undoSnapshot?: UndoSnapshot
  /** 這則回覆用到的 Google 搜尋建議 */
  grounding?: Grounding
}

const messages = ref<ChatMessage[]>([])
const inputText = ref('')
const isLoading = ref(false)
const error = ref('')
const chatContainer = ref<HTMLElement | null>(null)
const isAllPowerfulMode = ref(false)

const hasPendingAction = computed(() => {
    return messages.value.some(m => m.pendingAction && m.actionStatus === 'pending')
})

const suggestedQuestions = computed(() => {
  if (isAllPowerfulMode.value) {
    return [
      '幫我把第二天的午餐改到 13:00',
      '重新規劃第一天的行程',
      '把第三天的行程跟第四天對調',
      '幫我優化所有行程的路線順序',
      '刪除第一天晚上的行程'
    ]
  }
  return [
    '幫我檢查行程順不順',
    '這趟旅程總預算多少？',
    '第三天有什麼推薦美食？',
    '要注意什麼天氣或交通？',
    '有什麼必買的伴手禮？'
  ]
})

const useSuggestion = (text: string) => {
  inputText.value = text
  sendMessage()
}

const hasApiKey = useAiAvailable()

// Auto-scroll to bottom
const scrollToBottom = async () => {
  await nextTick()
  if (chatContainer.value) {
    chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  }
}

watch(() => messages.value.length, scrollToBottom)
watch(() => props.isOpen, (newVal) => {
  if (newVal) scrollToBottom()
})

const toggleMode = () => {
    isAllPowerfulMode.value = !isAllPowerfulMode.value
    messages.value = [] // Clear history on mode switch to avoid context confusion
}

// Confirm Modal Logic
const confirmModalOpen = ref(false)
const confirmTitle = ref('')
const confirmMessage = ref('')
const showCancel = ref(true)
const confirmCallback = ref<(() => void) | null>(null)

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
  confirmModalOpen.value = false
}

const clearChat = () => {
    openConfirmModal('清除對話', '確定要清除所有對話紀錄嗎？', () => {
        messages.value = []
    })
}

const getSystemInstruction = () => {
  const tripData = {
    title: store.title,
    startDate: store.startDate,
    days: store.days,
    backups: store.backups,
    // 記帳裡記的是旅伴 ID，給 AI 看的換成名字
    expenses: store.expenses.map(e => ({ ...e, payer: store.nameOf(e.payer), split: (e.split || []).map(store.nameOf), involved: e.involved?.map(store.nameOf) })),
    travelers: store.travelerList.map(t => t.name)
  }
  
  const history = historyPrompt(historyFor({ id: store.id || '', title: store.title, startDate: store.startDate }, useHistory.value))
  let instruction = `
    You are a helpful travel assistant for a trip to ${store.destination.placeEn}.
    Here is the user's current itinerary JSON data:
    ${JSON.stringify(tripData)}
    ${history ? `\n    ${history.replace(/\n/g, '\n    ')}\n` : ''}
    Use Traditional Chinese (Taiwan) for your responses.

    You can perform the following actions if the user asks:
    1. Add an event to the itinerary.
    2. Create a travel guide card.
    3. Add a ${store.destination.languageName} (${store.destination.language}) conversation phrase.
  `

  if (isAllPowerfulMode.value) {
      instruction += `
    4. MODIFY existing itinerary days (reorder, change times, replace events).
      `
  }

  instruction += `
    If the user's request implies one of these actions, output a JSON object with the specific schema embedded in your response.
    
    Schema for adding an event:
    {
      "action": "add_event",
      "dayIndex": number, // 0-based index
      "event": {
        "title": "Title",
        "location": "Location",
        "time": "HH:MM",
        "category": "fun" | "food" | "shop" | "stay" | "transport",
        "kind": "${KIND_ENUM.join('" | "')}", // only if the place itself is one of these, otherwise omit
        "cost": number,
        "notes": "Description",
        "localName": "Restaurants only: the shop name in the local language (Japanese name incl. branch in Japan)",
        "link": "Restaurants only, outside Japan: official website URL, empty if unsure"
      }
    }

    Schema for adding a guide:
    {
      "action": "add_guide",
      "name": "Guide Name",
      "guide": {
        "desc": "Description",
        "tags": ["tag1"],
        "highlights": ["h1"],
        "tips": "Tips",
        "link": "URL",
        "color": "from-blue-500 to-blue-600",
        "icon": "fa-solid fa-map-pin"
      }
    }

    Schema for adding a conversation:
    {
      "action": "add_conversation",
      "categoryId": "dining" | "transport" | "shopping" | "hotel" | "general",
      "phrase": {
        "chinese": "Chinese",
        "japanese": "The phrase in ${store.destination.languageName} (this key name is kept for compatibility)",
        "romaji": "Pronunciation guide in Latin letters (optional)"
      }
    }
  `

  if (isAllPowerfulMode.value) {
      instruction += `
    Schema for MODIFYING days (Use this when user wants to change/reorder/optimize existing days):
    {
      "action": "modify_days",
      "reason": "Explanation of changes",
      "modifications": [
        {
          "dayIndex": number, // 0-based index of the day to modify
          "events": [ /* The COMPLETE new list of events for this day. Ensure you include ALL events for that day, sorted by time. */ ]
        }
      ]
    }
      `
  }

  instruction += isJapan()
    ? `
    When you recommend restaurants in Japan, add a Tabelog search link for each one as a Markdown link,
    using its Japanese name: [Tabelog](${tabelogSearchUrl('日本語の店名')}) (replace the keyword with the real Japanese name).
    Never invent a Tabelog restaurant page URL (tabelog.com/.../A1234/...); only use this search format.
  `
    : `
    When you recommend restaurants, add the restaurant's official website as a Markdown link only if you are sure it exists. Never invent URLs.
  `

  instruction += `
    IMPORTANT: 
    - Output the JSON object on a separate line.
    - You can provide a brief explanation before or after the JSON.
  `
  
  instruction += TIME_ADJUSTMENT_AI_DOCS
  
  return instruction
}

const handleAiAction = (response: string) => {
  try {
    const jsonMatch = response.match(/\{[\s\S]*"action":\s*"(add_event|add_guide|add_conversation|modify_days)"[\s\S]*\}/)
    if (!jsonMatch) return { text: response }

    const data = JSON.parse(jsonMatch[0])
    const text = response.replace(jsonMatch[0], '').trim()
    
    return {
      text: text || '我已準備好為您執行此操作，請確認：',
      pendingAction: data,
      actionStatus: 'pending',
      keepRemovedAsBackup: data.action === 'modify_days' ? true : undefined
    }
  } catch (e) {
    console.error('Failed to parse AI action:', e)
    return { text: response }
  }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

const getDayDiffs = (action: any) => buildDayDiffs(store.days, action?.modifications || [])

const countRemoved = (action: any) =>
  getDayDiffs(action).reduce((sum, d) => sum + d.summary.removed, 0)

const snapshotDays = (dayIndexes: number[]) =>
  JSON.stringify(dayIndexes.map(i => store.days[i]?.events ?? null))

const isJapan = () => isJapanTrip({ destId: store.destination.id, country: store.destination.country, currency: store.settings.currency })

/** AI 回傳的類型只收看得懂的；原本選好的優先 */
const withKind = (evt: any, mine?: Event['kind']) => {
  const { kind, ...rest } = evt || {}
  return { ...rest, ...(mine ? { kind: mine } : aiKind(kind, rest)) }
}

const applyModifyDays = (msg: ChatMessage) => {
  const data = msg.pendingAction
  const diffs = getDayDiffs(data)
  const validMods = (data.modifications || []).filter((mod: any) => store.days[mod.dayIndex])

  // 1. 先留快照，供復原使用
  const before = validMods.map((mod: any) => ({
    dayIndex: mod.dayIndex,
    events: clone(store.days[mod.dayIndex].events)
  }))

  // 2. 被移除的活動移到備案（可選）
  const addedBackupIds: string[] = []
  if (msg.keepRemovedAsBackup) {
    diffs.forEach(d => d.items.forEach(it => {
      if (it.status !== 'removed' || !it.before) return
      const backup = clone(it.before) as Event
      // 新給一個 id，避免與原行程中的活動 id 混淆，也方便復原時精準移除
      backup.id = crypto.randomUUID()
      store.backups.push(backup)
      addedBackupIds.push(backup.id)
    }))
  }

  // 3. 套用 AI 的新行程（全能模式：直接替換 events 列表）；自己選過的地點類型，AI 沒帶回來也要留著
  const kinds = new Map(store.days.flatMap(d => d.events || []).map(e => [e.id, e.kind] as const))
  validMods.forEach((mod: any) => {
    store.days[mod.dayIndex].events = (mod.events || []).map((evt: any) => ({
      ...withKind(evt, kinds.get(evt.id)),
      // 新排進來的日本餐廳沒連結：補 Tabelog 搜尋
      ...(evt.category === 'food' && !evt.link && isJapan() && evt.title ? { link: foodLinkFor({ japan: true, title: String(evt.title) }) } : {}),
      id: evt.id || crypto.randomUUID(),
      transports: evt.transports || []
    }))
    store.validateConflicts(mod.dayIndex)
  })
  store.saveData()

  msg.undoSnapshot = {
    before,
    afterJson: snapshotDays(before.map((b: { dayIndex: number }) => b.dayIndex)),
    addedBackupIds
  }
}

const revertModifyDays = (msg: ChatMessage) => {
  const snap = msg.undoSnapshot
  if (!snap) return
  snap.before.forEach(({ dayIndex, events }) => {
    if (store.days[dayIndex]) {
      store.days[dayIndex].events = clone(events)
      store.validateConflicts(dayIndex)
    }
  })
  if (snap.addedBackupIds.length) {
    const ids = new Set(snap.addedBackupIds)
    store.backups = store.backups.filter(b => !b.id || !ids.has(b.id))
  }
  store.saveData()
  msg.undoSnapshot = undefined
  msg.actionStatus = 'reverted'
}

const undoAction = (msgIndex: number) => {
  const msg = messages.value[msgIndex]
  const snap = msg?.undoSnapshot
  if (!snap || !store.guardEdit()) return

  // 若之後還有其他 AI 修改套用在同一天，提醒使用者復原會一併蓋掉
  const laterTouched = messages.value.slice(msgIndex + 1).some(m =>
    m.undoSnapshot && m.undoSnapshot.before.some(b => snap.before.some(sb => sb.dayIndex === b.dayIndex))
  )
  const editedSince = snapshotDays(snap.before.map(b => b.dayIndex)) !== snap.afterJson
  const days = snap.before.map(b => `Day ${b.dayIndex + 1}`).join('、')

  let message = `要將 ${days} 復原成 AI 修改前的樣子嗎？`
  if (snap.addedBackupIds.length) message += `\n這次移到備案的 ${snap.addedBackupIds.length} 個活動也會一併從備案移除。`
  if (editedSince || laterTouched) message += `\n\n⚠️ 這幾天在 AI 修改後又有變動，復原會一併蓋掉這些變動。`

  openConfirmModal('復原 AI 修改', message, () => revertModifyDays(msg))
}

const confirmAction = async (msgIndex: number) => {
  const msg = messages.value[msgIndex]
  if (!msg.pendingAction || !store.guardEdit()) return

  const data = msg.pendingAction
  
  if (data.action === 'add_event') {
    // 使用封裝的 action 新增事件
    const { localName, link: aiLink, ...ev } = data.event || {}
    const link = ev.category === 'food'
      ? foodLinkFor({ japan: isJapan(), title: String(ev.title || ''), localName, aiLink: /^https?:\/\//.test(String(aiLink || '')) ? String(aiLink) : '' })
      : ''
    const newEvent = {
        id: crypto.randomUUID(),
        ...withKind(ev),
        ...(link ? { link } : {}),
        transports: []
    }
    msg.actionStatus = 'confirmed'
    // 日本餐廳：先去 Tabelog 找真正的店家頁（最多等幾秒，找不到用搜尋連結）
    await upgradeTabelogLinks([newEvent], [store.destination.city || ''])
    store.insertEvent(data.dayIndex, newEvent)
  } else if (data.action === 'add_guide') {
    // 使用封裝的 action 新增 Guide
    store.updateGuide(data.name, data.guide)
  } else if (data.action === 'add_conversation') {
    // 一律存到「我的對話」，標上目的地語言
    conversationStore.addCustomPhrase({ ...data.phrase, lang: store.destination.lang })
  } else if (data.action === 'modify_days') {
      applyModifyDays(msg)
  }

  msg.actionStatus = 'confirmed'
}

const cancelAction = (msgIndex: number) => {
  messages.value[msgIndex].actionStatus = 'cancelled'
}

const sendMessage = async () => {
  if (!inputText.value.trim() || isLoading.value || !hasApiKey.value) return

  const userMsg = inputText.value.trim()
  messages.value.push({ role: 'user', text: userMsg })
  inputText.value = ''
  isLoading.value = true
  error.value = ''

  try {
    // messages 已包含剛剛 push 的這則使用者訊息，直接整段送出即可；
    // 以前用 chats.create({ history }) 再 sendMessage(userMsg)，同一句話會被送兩次
    const rawResponse = await chat({
      config: store.settings.aiSettings,
      systemInstruction: getSystemInstruction(),
      feature: 'assistant',
      history: messages.value.map(m => ({ role: m.role, text: m.text })),
    })
    
    // Handle potential actions
    const processed = handleAiAction(rawResponse)

    messages.value.push({ 
      role: 'model', 
      text: processed.text,
      grounding: groundings.assistant,
      pendingAction: (processed as any).pendingAction,
      actionStatus: (processed as any).actionStatus,
      keepRemovedAsBackup: (processed as any).keepRemovedAsBackup
    })

  } catch (e: any) {
    console.error('AI Error:', e)
    error.value = toAiError(e).message
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.slide-left-enter-active,
.slide-left-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.slide-left-enter-from,
.slide-left-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

/* Markdown Styles */
:deep(.markdown-body) {
  font-size: 0.875rem;
  line-height: 1.6;
}

:deep(.markdown-body p) {
  margin-bottom: 0.5rem;
}

:deep(.markdown-body p:last-child) {
  margin-bottom: 0;
}

:deep(.markdown-body ul), :deep(.markdown-body ol) {
  padding-left: 1.25rem;
  margin-bottom: 0.5rem;
  list-style-type: disc;
}

:deep(.markdown-body ol) {
  list-style-type: decimal;
}

:deep(.markdown-body li) {
  margin-bottom: 0.25rem;
}

:deep(.markdown-body strong) {
  font-weight: 700;
  color: #1a202c;
}

:deep(.markdown-body a) {
  color: #3b82f6;
  text-decoration: underline;
}

:deep(.markdown-body h1), :deep(.markdown-body h2), :deep(.markdown-body h3) {
  font-weight: 700;
  margin-top: 1rem;
  margin-bottom: 0.5rem;
  color: #2d3748;
}

/* No Scrollbar Utility */
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.mask-gradient-right {
  mask-image: linear-gradient(to right, black 90%, transparent 100%);
}
</style>
