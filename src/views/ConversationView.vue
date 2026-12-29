<template>
  <div class="h-full flex" :class="isPhone ? 'flex-col bg-gray-50' : 'flex-row bg-[#FDFCF6] text-[#33312D]'">
    <!-- iPad／桌面：左側情境分類（POC「會話 平板版」） -->
    <aside v-if="!isPhone" aria-label="情境分類" class="w-[240px] lg:w-[280px] shrink-0 flex flex-col gap-1 px-4 pt-[max(28px,env(safe-area-inset-top))] pb-28 border-r border-[#ECE6D6] bg-[#F7F4EA] overflow-y-auto">
      <ScopeMark kind="me" class="mx-2 mb-1 self-start" />
      <h1 class="mx-2 mb-4 text-[26px] font-black leading-tight">實用{{ dest.languageName }}會話</h1>
      <button
        v-for="category in store.categories" :key="category.id" type="button"
        class="flex items-center gap-3 min-h-12 px-3 rounded-xl text-[15px] text-left transition-colors"
        :class="selectedCategory === category.id ? 'bg-[#2E2C29] text-white font-bold' : 'hover:bg-white'"
        :aria-current="selectedCategory === category.id ? 'true' : undefined"
        @click="selectedCategory = category.id"
      >
        <font-awesome-icon :icon="['fas', category.icon.replace('fa-', '')]" class="w-4" />
        <span class="flex-1 truncate">{{ category.name }}</span>
        <span class="text-[13px] opacity-70 tabular-nums">{{ category.phrases.length }}</span>
      </button>
    </aside>
    <!-- Header -->
    <div v-if="isPhone" class="bg-[#FDFCF6] px-6 pt-1 pb-2 shadow-sm z-10">
      <!-- Category Tabs -->
      <div class="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-6 px-6">
        <button 
          v-for="category in store.categories" 
          :key="category.id"
          @click="selectedCategory = category.id"
          class="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-300 border"
          :class="selectedCategory === category.id 
            ? 'bg-jp-red text-white border-jp-red shadow-md transform scale-105' 
            : 'bg-white text-gray-600 border-gray-200 hover:border-jp-red/30 hover:bg-jp-red/5'"
        >
          <font-awesome-icon :icon="['fas', category.icon.replace('fa-', '')]" />
          {{ category.name }}
        </button>
      </div>
    </div>

    <!-- Content Area -->
    <div class="flex-1 min-w-0 overflow-y-auto p-6 pb-24" :class="{ 'px-8 pt-[max(28px,env(safe-area-inset-top))] pb-32': !isPhone }">
      <div class="grid gap-4">
        <!-- 給店員、司機看的大字卡 -->
        <div class="max-w-[1100px] w-full mx-auto grid grid-cols-2 gap-3" data-test="show-cards">
          <button type="button" class="min-h-[76px] px-4 py-3 rounded-2xl bg-[#F6D568] text-[#2E2C29] text-left flex items-center gap-3" data-test="open-taxi" @click="showCards.mode = 'pick'">
            <font-awesome-icon icon="fa-solid fa-taxi" class="text-2xl" /><span class="min-w-0"><b class="block text-[17px]">計程車卡</b><span class="block text-[13px] leading-snug">給司機看地址</span></span>
          </button>
          <button type="button" class="min-h-[76px] px-4 py-3 rounded-2xl bg-[#F9C9BE] text-[#2E2C29] text-left flex items-center gap-3" data-test="open-food" @click="showCards.mode = 'diet'">
            <font-awesome-icon icon="fa-solid fa-utensils" class="text-2xl" /><span class="min-w-0"><b class="block text-[17px]">飲食卡</b><span class="block text-[13px] leading-snug">不吃、會過敏</span></span>
          </button>
        </div>
        <div v-if="!store.hasDefaultsForLang" class="max-w-[1100px] w-full mx-auto rounded-2xl border border-dashed border-jp-mustard/60 bg-white p-5 text-center space-y-3" data-test="generate-defaults">
          <p class="text-sm text-gray-700">這趟去{{ dest.country }}，還沒有{{ dest.languageName }}的常用句。</p>
          <button
            v-if="aiAvailable"
            type="button"
            class="bg-jp-mustard text-white px-4 py-2 rounded-full text-sm font-bold disabled:opacity-50"
            :disabled="isGeneratingDefaults"
            @click="generateDefaults"
          >
            <font-awesome-icon :icon="isGeneratingDefaults ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :class="{ 'animate-spin': isGeneratingDefaults }" />
            {{ isGeneratingDefaults ? `產生中…` : `用 AI 產生 ${dest.languageName}常用句` }}
          </button>
          <p v-else class="text-xs text-gray-500">開通 AI 後可以一鍵產生；也可以在「我的對話」自己新增。</p>
        </div>
        <div v-if="currentCategory" :class="isPhone ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start max-w-[1100px] w-full mx-auto'">
          <div class="col-span-full flex items-center justify-between mb-2 px-1">
            <div class="flex items-center gap-2 text-gray-500 text-sm">
              <font-awesome-icon :icon="['fas', currentCategory.icon.replace('fa-', '')]" />
              <span>{{ currentCategory.name }}情境</span>
              <span class="bg-gray-200 text-gray-600 text-xs px-2 py-0.5 rounded-full">{{ currentCategory.phrases.length }} 句</span>
            </div>
            
            <button 
              v-if="selectedCategory === 'custom' || !isPhone"
              @click="selectedCategory = 'custom'; openAddModal()"
              class="text-xs bg-jp-mustard text-white px-3 py-1.5 rounded-full font-bold shadow-sm hover:bg-yellow-600 transition-colors flex items-center gap-1"
            >
              <font-awesome-icon icon="fa-solid fa-plus" /> 新增對話
            </button>
          </div>
          
          <div v-if="currentCategory.phrases.length === 0 && (selectedCategory === 'custom' || store.hasDefaultsForLang)" class="col-span-full text-center py-10 text-gray-400 bg-white rounded-xl border border-dashed border-gray-200">
            <font-awesome-icon icon="fa-solid fa-pen-to-square" class="text-2xl mb-2 opacity-50" />
            <p class="text-sm">還沒有自訂對話</p>
            <button @click="openAddModal" class="mt-3 text-jp-mustard font-bold text-sm hover:underline">立即新增</button>
          </div>

          <ConversationCard 
            v-for="phrase in currentCategory.phrases" 
            :key="phrase.id" 
            data-tour="phrase"
            :phrase="phrase" 
            :isCustom="selectedCategory === 'custom'"
            @edit="handleEditPhrase"
          />
        </div>
      </div>
    </div>

    <!-- Add/Edit Phrase Modal -->
    <div v-if="showAddModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" @click.self="showAddModal = false">
      <div class="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-xl animate-scale-up">
        <div class="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 class="font-bold text-gray-800">{{ editingPhraseId ? '編輯對話' : '新增自訂對話' }}</h3>
          <button @click="showAddModal = false" class="w-8 h-8 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center hover:bg-gray-300 transition-colors">
            <font-awesome-icon icon="fa-solid fa-times" />
          </button>
        </div>
        
        <div class="p-4 space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-500 mb-1">中文 / 情境</label>
            <textarea 
              v-model="newPhrase.chinese" 
              rows="3"
              class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-jp-mustard focus:ring-1 focus:ring-jp-mustard transition-all"
              placeholder="例如：我想買去東京的票"
            ></textarea>
          </div>

          <div class="flex justify-end gap-2">
             <button 
               @click="handleAiAction('translate')" 
               :disabled="!newPhrase.chinese || isGenerating || isTranslating"
               class="text-xs bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg font-bold hover:bg-gray-200 transition-colors flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
             >
               <font-awesome-icon :icon="isTranslating ? 'fa-solid fa-spinner' : 'fa-solid fa-language'" :class="{ 'animate-spin': isTranslating }" />
               {{ isTranslating ? '翻譯中...' : '翻譯' }}
             </button>

             <button 
               v-if="aiAvailable"
               @click="handleAiAction('scenario')" 
               :disabled="!newPhrase.chinese || isGenerating || isTranslating"
               class="text-xs bg-jp-accent-blue/10 text-jp-accent-blue px-3 py-1.5 rounded-lg font-bold hover:bg-jp-accent-blue/20 transition-colors flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
             >
               <font-awesome-icon :icon="isGenerating ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :class="{ 'animate-spin': isGenerating }" />
               {{ isGenerating ? '生成中...' : 'AI 情境推薦' }}
             </button>
          </div>

          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="block text-xs font-bold text-gray-500">{{ dest.languageName }}翻譯</label>
              <button 
                v-if="newPhrase.japanese"
                @click="speakLocal"
                class="text-xs text-jp-dark hover:text-jp-red transition-colors flex items-center gap-1"
              >
                <font-awesome-icon icon="fa-solid fa-volume-high" /> 播放
              </button>
            </div>
            <textarea 
              v-model="newPhrase.japanese" 
              rows="3"
              class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-jp-mustard focus:ring-1 focus:ring-jp-mustard transition-all font-jp"
              placeholder="AI 生成或手動輸入..."
            ></textarea>
          </div>
        </div>

        <div class="p-4 border-t border-gray-100 flex gap-3">
          <button @click="showAddModal = false" class="flex-1 py-2.5 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors text-sm">取消</button>
          <button 
            @click="savePhrase" 
            :disabled="!newPhrase.chinese || !newPhrase.japanese"
            class="flex-1 py-2.5 rounded-xl font-bold text-white bg-jp-mustard hover:bg-yellow-600 transition-colors text-sm shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ editingPhraseId ? '更新' : '儲存' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { voiceFor } from '../services/displayPrefs'
import { showCards } from '../composables/useShowCards'
import { ref, computed, watch } from 'vue'
import { useConversationStore } from '../stores/conversations'
import { useTripStore } from '../stores/trip.ts'
import ConversationCard from '../components/ConversationCard.vue'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useAiAvailable } from '../composables/useAiAvailable'
import { FAST_AI_MODEL } from '../services/aiModels'
import { generateJson, generateText, toAiError, Type } from '../services/geminiClient'
import { speak } from '../utils/speech'

const store = useConversationStore()
const tripStore = useTripStore()
const aiAvailable = useAiAvailable()
const { isPhone } = useLayoutMode()
const dest = computed(() => tripStore.destination)
// 會話語言跟著行程目的地
watch(() => dest.value.lang, (lang) => store.setLang(lang), { immediate: true })
const selectedCategory = ref(store.categories[0]?.id || 'custom')
watch(() => store.categories.map(c => c.id).join(','), () => {
  if (!store.categories.some(c => c.id === selectedCategory.value)) selectedCategory.value = store.categories[0]?.id || 'custom'
})

// 內建句子翻成目的地語言（一次翻完，存在這台裝置）
const isGeneratingDefaults = ref(false)
const generateDefaults = async () => {
  if (isGeneratingDefaults.value) return
  isGeneratingDefaults.value = true
  const targetLang = dest.value.lang
  try {
    const sources = store.defaultPhraseSources()
    const data = await generateJson<{ items: { id: string; text: string }[] }>({
      config: tripStore.settings.aiSettings,
      model: FAST_AI_MODEL,
      useSearch: false,
      timeoutMs: 60_000,
      prompt: `You are helping a Taiwanese traveler in ${dest.value.placeEn}. Translate each Traditional Chinese phrase into natural, polite ${dest.value.languageName} (${dest.value.language}) that a traveler would actually say. Adapt local details (e.g. replace Japanese place or card names with local equivalents). Return every id exactly once.\n\n${JSON.stringify(sources)}`,
      schema: {
        type: Type.OBJECT,
        properties: {
          items: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: { type: Type.STRING }, text: { type: Type.STRING } }, required: ['id', 'text'] } }
        },
        required: ['items']
      }
    })
    const valid = new Set(sources.map(s => s.id))
    const map: Record<string, string> = {}
    for (const item of data.items || []) if (valid.has(item.id) && item.text?.trim()) map[item.id] = item.text.trim()
    if (!Object.keys(map).length) throw new Error('AI 沒有產生任何句子，請再試一次')
    store.setTranslatedDefaults(targetLang, map)
  } catch (e) {
    alert(toAiError(e).message)
  } finally {
    isGeneratingDefaults.value = false
  }
}

const currentCategory = computed(() => 
  store.categories.find(c => c.id === selectedCategory.value)
)

// Add/Edit Phrase Logic
const showAddModal = ref(false)
const newPhrase = ref({ chinese: '', japanese: '' })
const editingPhraseId = ref<string | null>(null)
const isGenerating = ref(false)
const isTranslating = ref(false)

const openAddModal = () => {
  newPhrase.value = { chinese: '', japanese: '' }
  editingPhraseId.value = null
  showAddModal.value = true
}

const handleEditPhrase = (phrase: any) => {
  console.log('Editing phrase:', phrase)
  newPhrase.value = { chinese: phrase.chinese, japanese: phrase.japanese }
  editingPhraseId.value = phrase.id
  showAddModal.value = true
}

const handleAiAction = async (mode: 'translate' | 'scenario') => {
  if (isTranslating.value || isGenerating.value) return
  if (!newPhrase.value.chinese) return
  
  // Set loading state immediately to prevent double clicks
  if (mode === 'translate') isTranslating.value = true
  else isGenerating.value = true

  if (!aiAvailable.value) {
    // Reset loading state before alert so UI doesn't get stuck if they close it
    isTranslating.value = false
    isGenerating.value = false

    if (mode === 'translate') {
      const text = encodeURIComponent(newPhrase.value.chinese)
      window.open(`https://translate.google.com/?sl=zh-TW&tl=${dest.value.lang}&text=${text}&op=translate`, '_blank')
    } else {
      alert('請先登入並輸入邀請碼，或在「設定 → AI 設定」輸入自己的 Gemini API Key')
    }
    return
  }

  try {
    // Use fastest model for translation, otherwise use user setting
    const modelName = mode === 'translate' ? FAST_AI_MODEL : undefined

    let prompt = ''
    if (mode === 'translate') {
      prompt = `
        Translate the following Chinese text into ${dest.value.languageName} (${dest.value.language}).
        Input: "${newPhrase.value.chinese}"
        
        Output ONLY the translation. No explanations.
      `
    } else {
      prompt = `
        Generate a natural, polite ${dest.value.languageName} (${dest.value.language}) phrase that a traveler in ${dest.value.placeEn} would say in this situation:
        Input: "${newPhrase.value.chinese}"
        
        If the input is already a specific sentence, polish it into natural polite ${dest.value.languageName}.
        Output ONLY the phrase. No explanations.
      `
    }

    const response = await generateText({
      config: tripStore.settings.aiSettings,
      model: modelName,
      prompt,
      useSearch: false,
      timeoutMs: 30_000,
    })
    newPhrase.value.japanese = response
  } catch (e) {
    console.error('AI Generation Error:', e)
    alert(toAiError(e).message)
  } finally {
    isTranslating.value = false
    isGenerating.value = false
  }
}

const speakLocal = () => {
  speak(newPhrase.value.japanese, dest.value.language, voiceFor(dest.value.language, tripStore.settings.voiceURI))
}

const savePhrase = () => {
  console.log('savePhrase called', { 
    chinese: newPhrase.value.chinese, 
    japanese: newPhrase.value.japanese, 
    editingPhraseId: editingPhraseId.value 
  })

  if (newPhrase.value.chinese && newPhrase.value.japanese) {
    try {
      if (editingPhraseId.value) {
        console.log('Updating phrase...')
        if (store.updateCustomPhrase) {
          store.updateCustomPhrase(editingPhraseId.value, {
            chinese: newPhrase.value.chinese,
            japanese: newPhrase.value.japanese
          })
        } else {
          console.error('store.updateCustomPhrase is undefined')
          alert('更新失敗：Store 方法未定義，請重新整理頁面')
        }
      } else {
        console.log('Adding new phrase...')
        store.addCustomPhrase({
          chinese: newPhrase.value.chinese,
          japanese: newPhrase.value.japanese
        })
      }
      showAddModal.value = false
    } catch (e) {
      console.error('Error saving phrase:', e)
      alert('儲存失敗：' + (e as Error).message)
    }
  }
}
</script>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.font-jp {
  font-family: "Noto Sans JP", sans-serif;
}
.animate-scale-up {
  animation: scaleUp 0.2s ease-out;
}
@keyframes scaleUp {
  from { transform: scale(0.95); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>
