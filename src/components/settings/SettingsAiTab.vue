<template>
  <div class="space-y-4">
    <!-- App 提供的 AI（邀請碼制） -->
    <section v-if="auth.configured" class="rounded-xl border border-purple-100 bg-purple-50/60 p-3 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-bold text-purple-800">App 提供的 AI</p>
        <span v-if="appAiReady" class="text-[11px] font-bold text-purple-700">今天已用 {{ aiAccess.used }} / {{ aiAccess.limit }} 次</span>
      </div>
      <p v-if="!auth.isSignedIn" class="text-[11px] text-purple-700">
        登入後輸入邀請碼，不用自己申請金鑰就能用 AI。請到「帳號與同步」登入。
      </p>
      <template v-else-if="!aiAccess.checked">
        <p class="text-[11px] text-purple-700">讀取中…</p>
      </template>
      <template v-else-if="aiAccess.error">
        <p class="text-[11px] text-red-600">{{ aiAccess.error }}</p>
        <button type="button" class="text-[11px] font-bold text-purple-700 underline" @click="reload">再試一次</button>
      </template>
      <template v-else-if="!aiAccess.available">
        <p class="text-[11px] text-purple-700">App 提供的 AI 目前暫停使用，可以先用自己的 API Key。</p>
      </template>
      <template v-else-if="!aiAccess.hasAccess">
        <p class="text-[11px] text-purple-700">輸入邀請碼開通（每天有使用次數上限，台灣時間午夜重置）。</p>
        <form class="flex gap-2" @submit.prevent="redeem">
          <input v-model="inviteCode" class="flex-1 min-w-0 p-2 rounded-lg bg-white border border-purple-200 text-sm uppercase tracking-widest outline-none focus:border-purple-400" placeholder="ABCD-2345" autocomplete="off" maxlength="12">
          <button type="submit" class="px-3 rounded-lg bg-purple-600 text-white text-xs font-bold disabled:opacity-50" :disabled="redeeming || !inviteCode.trim()">{{ redeeming ? '開通中…' : '開通' }}</button>
        </form>
        <p class="text-xs leading-relaxed text-purple-800" data-test="ai-notice">滿 18 歲才能使用。按下 AI 功能時，會把那次需要的文字或照片送給 Google Gemini。AI 可能寫錯，請自己確認。開通會記下你的名字和 email，細節看<LegalLink page="privacy" class="font-bold underline">隱私權政策</LegalLink>。</p>
        <p v-if="redeemError" class="text-[11px] text-red-600">{{ redeemError }}</p>
      </template>
      <p v-else class="text-[11px] text-purple-700">
        {{ store.settings.aiSettings?.apiKey ? '已開通。下面填了自己的 API Key，會優先用你自己的；清空就改用 App 提供的 AI。' : '已開通，所有 AI 功能都會使用 App 提供的 AI。' }}
      </p>
      <SettingsAiAdmin v-if="aiAccess.isAdmin" />
    </section>

    <div class="space-y-3">
      <label class="block text-xs font-bold text-gray-500" data-setting="api-key">{{ auth.configured ? '或使用自己的 Google AI Studio API Key（選填）' : 'Google AI Studio API Key' }}</label>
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
      
      <p class="text-xs leading-relaxed text-gray-600" data-test="key-notice">滿 18 歲才能使用。免費金鑰送出的內容，Google 可能拿去改善產品，也可能有人看到，不要送證件、訂位代號或別人的個資。</p>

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
        <label class="block text-xs font-bold text-gray-500" data-setting="ai-model">模型選擇 (Model)</label>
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

      <label class="block text-xs font-bold text-gray-500 mt-4" data-setting="ai-prompt">自訂 AI 提示詞 (Custom Prompt)</label>
      <textarea 
        :value="store.settings.aiSettings?.customPrompt"
        @input="(e) => updateAiSetting('customPrompt', (e.target as HTMLTextAreaElement).value)"
        class="w-full p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs outline-none focus:border-jp-mustard resize-none"
        rows="3"
        placeholder="例如：請優先建議地鐵路線，避免公車。導覽內容請多介紹歷史背景。"
      ></textarea>

      <!-- Google 即時搜尋開關 -->
      <div data-setting="ai-search" class="flex items-center justify-between mt-4 bg-gray-50 rounded-lg border border-gray-200 p-3">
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

      <!-- 經驗回流總開關 -->
      <div data-setting="ai-experience" class="flex items-center justify-between mt-4 bg-gray-50 rounded-lg border border-gray-200 p-3">
        <div class="pr-3">
          <p class="text-xs font-bold text-gray-600">參考我過去的旅行</p>
          <p class="text-[10px] text-gray-400 mt-0.5">開著時，AI 排行程、AI 助理會參考旅行護照裡你按讚、踩雷的地方和步調，體檢也會提醒踩雷過的店。只用你自己的評價。關掉就完全不參考（存在這台裝置）。</p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="experience.useHistory"
          aria-label="參考我過去的旅行"
          data-test="use-history-toggle"
          @click="setUseHistory(!experience.useHistory)"
          class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors"
          :class="experience.useHistory ? 'bg-jp-mustard' : 'bg-gray-300'"
        >
          <span
            class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
            :class="experience.useHistory ? 'translate-x-6' : 'translate-x-1'"
          />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import LegalLink from '../LegalLink.vue'
import { ref, computed, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import { AI_MODEL_OPTIONS, DEFAULT_AI_MODEL, resolveAiModel, loadCachedModelOptions, saveCachedModelOptions, type CachedModelOptions } from '../../services/aiModels'
import { listAvailableModels } from '../../services/geminiClient'
import { aiAccess, redeemAiInvite, refreshAiAccess } from '../../services/aiProxy'
import { useAuthStore } from '../../stores/auth'
import SettingsAiAdmin from './SettingsAiAdmin.vue'
import { experience, setUseHistory } from '../../services/experience'
import { clearPendingAiInvite, pendingAiInvite } from '../../services/aiInviteLink'

const store = useTripStore()
const auth = useAuthStore()
const showApiKeyGuide = ref(false)

// ===== App 提供的 AI =====
const appAiReady = computed(() => auth.isSignedIn && aiAccess.available && aiAccess.hasAccess)
// 從邀請連結打開、但自動開通失敗時，邀請碼先幫忙填好
const inviteCode = ref(pendingAiInvite.code)
const redeeming = ref(false)
const redeemError = ref('')
const reload = () => refreshAiAccess(auth.isSignedIn)
const redeem = async () => {
  if (redeeming.value) return
  redeeming.value = true
  redeemError.value = ''
  try {
    await redeemAiInvite(inviteCode.value)
    inviteCode.value = ''
    clearPendingAiInvite()
  } catch (e) {
    redeemError.value = e instanceof Error ? e.message : String(e)
  } finally {
    redeeming.value = false
  }
}
// 打開設定時更新今天的用量
if (auth.isSignedIn) void reload()

type AiSettingKey = 'apiKey' | 'model' | 'customPrompt' | 'enableGoogleSearch'

const updateAiSetting = (key: AiSettingKey, value: string | boolean) => {
  const currentAiSettings = store.settings.aiSettings || { apiKey: '', model: DEFAULT_AI_MODEL }
  store.updateSettings({
    aiSettings: { ...currentAiSettings, [key]: value }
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

const selectedModel = computed(() => resolveAiModel(store.settings.aiSettings?.model))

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
</script>
