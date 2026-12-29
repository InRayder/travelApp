<template>
  <GuideDetail v-if="isPhone && !isEditing" :isOpen="isOpen && !!guide" :guideKey="guide?.title || ''" @close="closeModal" @edit="startEdit" />
  <transition v-else name="slide-up">
    <div v-if="isOpen && guide" class="fixed inset-0 flex items-end justify-center pointer-events-none md:items-center md:p-6" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/40 pointer-events-auto transition-opacity backdrop-blur-sm" @click="closeModal"></div>
      <div class="bg-white w-full max-w-md h-[min(92dvh,calc(100dvh-env(safe-area-inset-top)-12px))] rounded-t-3xl md:max-w-2xl md:h-[88vh] md:rounded-3xl pointer-events-auto shadow-2xl flex flex-col relative z-[100] overflow-hidden">
        
        <!-- 主視覺區塊 (Hero Section) -->
        <div class="h-48 relative shrink-0 overflow-hidden group">
          <div class="absolute inset-0 bg-gradient-to-br transition-all duration-500" :class="displayData.color"></div>
          <!-- Background Image -->
          <div v-if="displayData.thumbnail_url" class="absolute inset-0 bg-cover bg-center transition-opacity duration-500 z-0" :style="{ backgroundImage: `url('${displayData.thumbnail_url}')` }">
            <div class="absolute inset-0 bg-black/30"></div>
          </div>
          <a v-if="displayData.thumbnail_url && displayData.thumbnail_credit" :href="webUrl(displayData.thumbnail_page) || undefined" target="_blank" rel="noopener"
            class="absolute bottom-1.5 right-2 z-20 text-[10px] text-white/80 bg-black/30 rounded px-1.5 py-0.5 max-w-[70%] truncate" data-test="guide-image-credit">{{ displayData.thumbnail_credit }}</a>

          <div class="absolute inset-0 flex items-center justify-center text-white/20">
            <font-awesome-icon :icon="displayData.icon" class="text-9xl transform -rotate-12 translate-x-10 translate-y-4" />
          </div>
          <button v-if="!isPhone" @click="closeModal" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 text-white flex items-center justify-center backdrop-blur-md hover:bg-black/30 transition-colors z-20">
            <font-awesome-icon icon="fa-solid fa-times" />
          </button>
          <!-- 編輯/儲存按鈕 -->
          <button v-if="!isEditing" @click="startEdit" class="absolute top-4 right-14 w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center backdrop-blur-md hover:bg-white/30 transition-colors z-20 border border-white/30">
            <font-awesome-icon icon="fa-solid fa-pen" class="text-xs" />
          </button>
          <button v-else-if="!isPhone" @click="saveEdit" class="absolute top-4 right-14 w-8 h-8 rounded-full bg-jp-mustard text-white flex items-center justify-center shadow-lg hover:bg-yellow-600 transition-colors z-20">
            <font-awesome-icon icon="fa-solid fa-check" class="text-xs" />
          </button>
          
          <div class="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/60 to-transparent">
            <div class="flex gap-2 mb-2">
              <span v-for="tag in displayData.tags" :key="tag" class="text-[10px] bg-white/20 text-white backdrop-blur-md px-2 py-0.5 rounded-full border border-white/20">#{{ tag }}</span>
            </div>
            <h2 class="text-3xl font-black text-white tracking-wide shadow-black drop-shadow-md">{{ guide.title || '新的地方' }}</h2>
             <div v-if="displayData.location?.name" class="flex items-center text-white/80 text-xs mt-1">
                <font-awesome-icon icon="fa-solid fa-location-dot" class="mr-1" />
                {{ displayData.location.name }}
            </div>
          </div>
        </div>

        <!-- 內容 (Content) - View Mode -->
        <div v-if="!isEditing" class="flex-1 overflow-y-auto p-6 bg-white relative">
          <div v-if="guide && !isNew && poolVisible" class="mb-6"><GuideVotes :pool-id="poolIdOf(guide.title, guide.data)" /></div>
          <div class="prose prose-sm max-w-none text-gray-600 mb-8 leading-relaxed whitespace-pre-wrap">{{ displayData.desc }}</div>

           <!-- User Notes -->
           <div v-if="displayData.user_notes" class="bg-yellow-50 p-4 rounded-xl border border-yellow-100 mb-8">
                <h4 class="text-xs font-bold text-yellow-600 mb-1 flex items-center gap-1">
                    <font-awesome-icon icon="fa-solid fa-note-sticky" />
                    筆記
                </h4>
                <p class="text-sm text-gray-700 leading-relaxed">{{ displayData.user_notes }}</p>
           </div>

          <!-- 必做事項 (Must Do) -->
          <div class="mb-8">
            <h3 class="font-bold text-jp-dark text-lg mb-4 flex items-center gap-2">
              <span class="w-1 h-5 bg-jp-mustard rounded-full"></span> Must Do 必體驗
            </h3>
            <div class="space-y-3">
              <div v-for="(item, i) in displayData.highlights" :key="i" class="flex items-start gap-3 bg-jp-cream p-3 rounded-xl border border-dashed border-gray-200">
                <div class="w-6 h-6 rounded-full bg-jp-mustard text-white flex items-center justify-center shrink-0 text-xs font-bold">{{ i + 1 }}</div>
                <span class="text-sm font-medium text-gray-700 pt-0.5">{{ item }}</span>
              </div>
            </div>
          </div>

          <!-- 達人撇步 (Pro Tips) -->
          <div class="bg-blue-50/50 rounded-2xl p-5 border border-blue-100 relative mb-8">
            <font-awesome-icon icon="fa-solid fa-lightbulb" class="text-yellow-400 text-xl absolute -top-3 -left-2 drop-shadow-sm filter" />
            <h3 class="font-bold text-blue-800 text-sm mb-2 ml-4">Traveler's Tips</h3>
            <p class="text-xs text-blue-900/70 leading-relaxed whitespace-pre-wrap">{{ displayData.tips }}</p>
          </div>

          <!-- 外部連結 (External Link) -->
          <a v-if="webUrl(displayData.original_url)" :href="webUrl(displayData.original_url)" target="_blank" class="block w-full py-4 bg-gray-900 text-white text-center rounded-xl font-bold shadow-lg shadow-gray-200 hover:bg-gray-800 transition-colors">
            <font-awesome-icon icon="fa-solid fa-globe" class="mr-2" /> 訪問官方網站 / 更多資訊
          </a>
          <GuideComments v-if="guide && !isNew && poolVisible" class="mt-8" :pool-id="poolIdOf(guide.title, guide.data)" />
          <div class="h-8"></div>
        </div>

        <!-- 編輯模式 (Edit Mode) -->
        <div v-else class="flex-1 overflow-y-auto p-6 bg-gray-50 relative space-y-4 max-md:[&_:is(input,textarea,select)]:text-base">
          <ScopeSave v-if="!isPhone" kind="all" />
          <ScopeMark v-else kind="all" />
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">景點名稱</label>
            <input v-model="editForm.title" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm font-bold text-jp-dark" placeholder="景點名稱">
          </div>

           <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="text-xs font-bold text-gray-500 block mb-1">地點</label>
                    <input v-model="editForm.location.name" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm" placeholder="例如 福岡・博多">
                </div>
                 <div>
                    <label class="text-xs font-bold text-gray-500 block mb-1">狀態</label>
                    <select v-model="editForm.status" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm">
                        <!-- 排好了沒看行程，這裡只記去過了沒 -->
                        <option :value="editForm.status === 'planned' ? 'planned' : 'want_to_go'">還沒去</option>
                        <option value="visited">已去過</option>
                    </select>
                </div>
            </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">背景圖片連結</label>
            <input v-model="editForm.thumbnail_url" @input="editForm.thumbnail_credit = ''; editForm.thumbnail_page = ''" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm" placeholder="https://...">
            <button type="button" class="mt-2 h-9 px-3 rounded-lg bg-jp-dark text-white text-xs font-bold disabled:opacity-50" :disabled="imgLoading || !editForm.title" data-test="find-guide-image" @click="findImages">
              <font-awesome-icon :icon="imgLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-images'" :spin="imgLoading" class="mr-1" />從圖庫找圖片
            </button>
            <p v-if="imgMessage" class="mt-1 text-[11px] text-gray-500">{{ imgMessage }}</p>
            <div v-if="imgCandidates.length" class="mt-2 grid grid-cols-4 gap-2" data-test="guide-image-candidates">
              <button v-for="c in imgCandidates" :key="c.url" type="button" class="aspect-square rounded-lg overflow-hidden border-2"
                :class="editForm.thumbnail_url === c.url ? 'border-jp-mustard' : 'border-transparent'" :title="c.credit" @click="pickImage(c)">
                <img :src="c.url" :alt="c.credit" class="w-full h-full object-cover" loading="lazy" />
              </button>
            </div>
            <div class="mt-2 text-[10px] text-gray-400 flex gap-2">
              <span>推薦資源:</span>
              <a href="https://unsplash.com/" target="_blank" class="text-blue-500 hover:underline">Unsplash</a>
              <a href="https://www.pexels.com/" target="_blank" class="text-blue-500 hover:underline">Pexels</a>
              <a href="https://pixabay.com/" target="_blank" class="text-blue-500 hover:underline">Pixabay</a>
            </div>
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">簡介</label>
            <textarea v-model="editForm.desc" rows="4" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm resize-none"></textarea>
          </div>

          <div>
             <label class="text-xs font-bold text-gray-500 block mb-1">筆記</label>
             <textarea v-model="editForm.user_notes" rows="2" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm resize-none" placeholder="為什麼想去？"></textarea>
           </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">標籤（用逗號分開）</label>
            <input v-model="tagsInput" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm" placeholder="標籤1, 標籤2">
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">必看重點（一行一個）</label>
            <textarea v-model="highlightsInput" rows="4" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm resize-none" placeholder="重點1&#10;重點2&#10;重點3"></textarea>
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">參觀小撇步</label>
            <textarea v-model="editForm.tips" rows="3" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm resize-none"></textarea>
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">相關連結</label>
            <input v-model="editForm.original_url" class="w-full bg-white p-3 rounded-xl outline-none border border-gray-200 text-sm" placeholder="https://...">
          </div>
          
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-2">主題顏色</label>
            <div class="grid grid-cols-5 gap-2">
              <button 
                v-for="color in PRESET_COLORS" 
                :key="color" 
                @click="editForm.color = color"
                class="h-8 rounded-lg transition-all border-2 bg-gradient-to-br"
                :class="[color, editForm.color === color ? 'border-jp-dark scale-110 shadow-md' : 'border-transparent hover:scale-105']"
              ></button>
            </div>
            <!-- Custom Input Fallback -->
            <div class="mt-2">
               <input v-model="editForm.color" class="w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-[10px] font-mono text-gray-400" placeholder="自訂 Tailwind Class (Optional)">
            </div>
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-2">圖示</label>
            <div class="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto p-1">
              <button 
                v-for="icon in PRESET_ICONS" 
                :key="icon" 
                @click="editForm.icon = icon"
                class="h-10 rounded-lg flex items-center justify-center transition-all border-2 bg-white"
                :class="editForm.icon === icon ? 'border-jp-mustard text-jp-mustard shadow-md' : 'border-gray-100 text-gray-400 hover:border-gray-200'"
              >
                <font-awesome-icon :icon="icon" class="text-lg" />
              </button>
            </div>
            <!-- Custom Input Fallback -->
             <div class="mt-2">
               <input v-model="editForm.icon" class="w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-[10px] font-mono text-gray-400" placeholder="自訂 FontAwesome Class (Optional)">
            </div>
          </div>

          <div class="h-8"></div>
        </div>
        <div v-if="isEditing && isPhone" class="shrink-0 flex flex-wrap gap-2 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] bg-[#F3ECDA]">
          <ScopeSave kind="all" class="w-full px-1" />
          <button type="button" class="w-24 h-[52px] rounded-2xl bg-white font-bold text-[#2E2C29]" @click="cancelEdit">取消</button>
          <button type="button" class="flex-1 h-[52px] rounded-2xl bg-[#E6B422] font-black text-[#2E2C29] disabled:opacity-50" :disabled="!editForm.title.trim()" data-test="guide-save" @click="saveEdit">儲存</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import ScopeMark from './scope/ScopeMark.vue'
import ScopeSave from './scope/ScopeSave.vue'
import { webUrl } from '../utils/discounts'
import { ref, computed, watch, toRef } from 'vue'
import type { Guide } from '../stores/trip.ts'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { findGuideImages, type ImageCandidate } from '../services/guideImages'
import GuideVotes from './pool/GuideVotes.vue'
import GuideComments from './pool/GuideComments.vue'
import { poolIdOf, poolVisible } from '../services/ideaPool'
import { useLayoutMode } from '../composables/useLayoutMode'
import GuideDetail from './phone/guides/GuideDetail.vue'

const props = defineProps<{
  isOpen: boolean
  guide: { title: string, data: Guide } | null
  initialEditMode?: boolean
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close', 'save'])
const tripStore = useTripStore()
const { isPhone } = useLayoutMode()

// 還沒存進行程的新攻略不能投票、留言
const isNew = computed(() => !props.guide || !tripStore.attractionGuides[props.guide.title])

const PRESET_COLORS = [
  'from-pink-500 to-red-600',
  'from-red-600 to-red-800',
  'from-orange-400 to-red-500',
  'from-yellow-400 to-orange-500',
  'from-yellow-600 to-orange-600', // Mustard
  'from-green-400 to-emerald-600',
  'from-teal-400 to-cyan-600',
  'from-cyan-400 to-blue-500',
  'from-blue-500 to-indigo-600',
  'from-indigo-500 to-purple-600',
  'from-purple-500 to-pink-500',
  'from-gray-600 to-gray-800',
]

const PRESET_ICONS = [
  'fa-solid fa-map-location-dot',
  'fa-solid fa-utensils',
  'fa-solid fa-camera',
  'fa-solid fa-bag-shopping',
  'fa-solid fa-hotel',
  'fa-solid fa-train',
  'fa-solid fa-mountain-sun',
  'fa-solid fa-landmark'
]

// 從圖庫找圖（維基百科、Wikimedia Commons）
const imgCandidates = ref<ImageCandidate[]>([])
const imgLoading = ref(false)
const imgMessage = ref('')
const findImages = async () => {
  imgLoading.value = true
  imgMessage.value = ''
  try {
    imgCandidates.value = await findGuideImages(editForm.value.title, { place: editForm.value.location?.name, lang: tripStore.destination.lang, useCache: false })
    if (!imgCandidates.value.length) imgMessage.value = '找不到圖片，可以換個景點名稱（例如加上原文）再試'
  } catch {
    imgMessage.value = '圖庫連不上，請稍後再試'
  } finally {
    imgLoading.value = false
  }
}
const pickImage = (c: ImageCandidate) => {
  editForm.value.thumbnail_url = c.url
  editForm.value.thumbnail_credit = c.credit
  editForm.value.thumbnail_page = c.page
}

const isEditing = ref(false)
const editForm = ref<Guide & { title: string }>({
  id: '',
  title: '',
  color: '',
  icon: '',
  desc: '',
  tags: [] as string[],
  highlights: [] as string[],
  tips: '',
  original_url: '',
  thumbnail_url: '',
  media_type: 'web',
  location: { name: '' },
  user_notes: '',
  status: 'want_to_go'
})

const tagsInput = ref('')
const highlightsInput = ref('')

const displayData = computed<Guide>(() => {
  if (isEditing.value) return editForm.value
  return props.guide?.data || {
    id: '',
    color: '',
    icon: '',
    tags: [],
    desc: '',
    highlights: [],
    tips: '',
    original_url: '',
    thumbnail_url: '',
    media_type: 'web',
    location: { name: '' },
    user_notes: '',
    status: 'want_to_go' as const
  }
})

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    imgCandidates.value = []
    imgMessage.value = ''
    if (props.initialEditMode) {
      startEdit()
    } else {
      isEditing.value = false
    }
  }
})

const startEdit = () => {
  if (!props.guide) return
  editForm.value = {
    title: props.guide.title,
    ...JSON.parse(JSON.stringify(props.guide.data))
  }
  tagsInput.value = editForm.value.tags.join(', ')
  highlightsInput.value = editForm.value.highlights.join('\n')
  isEditing.value = true
}

const saveEdit = () => {
  if (!props.guide) return
  const name = editForm.value.title.trim()
  if (!name) return
  // 同名的會互相蓋掉
  if (name !== props.guide.title && tripStore.attractionGuides[name]) {
    useNotificationStore().add(`已經有「${name}」了，換個名稱`, 'warning')
    return
  }
  editForm.value.title = name

  // Process inputs
  editForm.value.tags = tagsInput.value.split(',').map(t => t.trim()).filter(t => t)
  editForm.value.highlights = highlightsInput.value.split('\n').map(h => h.trim()).filter(h => h)
  
  const { title, ...data } = editForm.value
  const dataToSave = JSON.parse(JSON.stringify(data))
  emit('save', title, dataToSave, props.guide.title) // Emit new title, data, and old title
  isEditing.value = false
}

/** 手機：編輯到一半按取消，回到剛剛看的那一篇；新的就直接關掉 */
const cancelEdit = () => {
  isEditing.value = false
  if (isNew.value) emit('close')
}

const closeModal = () => {
  isEditing.value = false
  emit('close')
}
</script>
