<template>
  <div class="space-y-4">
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

      <label class="block text-xs font-bold text-gray-500 mt-4">模型選擇 (Model)</label>
      <select 
        :value="store.settings.aiSettings?.model" 
        @change="(e) => updateAiSetting('model', (e.target as HTMLSelectElement).value)"
        class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard"
      >
        <option v-for="option in AI_MODEL_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>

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
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import { AI_MODEL_OPTIONS, DEFAULT_AI_MODEL } from '../../services/aiModels'

const store = useTripStore()
const showApiKeyGuide = ref(false)

type AiSettingKey = 'apiKey' | 'model' | 'customPrompt' | 'enableGoogleSearch'

const updateAiSetting = (key: AiSettingKey, value: string | boolean) => {
  const currentAiSettings = store.settings.aiSettings || { apiKey: '', model: DEFAULT_AI_MODEL }
  store.updateSettings({
    aiSettings: { ...currentAiSettings, [key]: value }
  })
}

// undefined 視為預設開啟，維持既有行為
const enableGoogleSearch = computed(() => store.settings.aiSettings?.enableGoogleSearch !== false)
</script>
