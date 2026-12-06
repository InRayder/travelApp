<template>
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end justify-center pointer-events-none md:items-center md:p-6" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/30 pointer-events-auto transition-opacity" @click="emit('close')"></div>
      <div class="bg-white w-full max-w-md rounded-t-3xl p-6 md:max-w-2xl md:rounded-3xl md:p-8 pointer-events-auto shadow-2xl modal-body flex flex-col relative z-50">
        
        <div class="flex justify-between items-center mb-4 shrink-0">
          <h3 class="font-bold text-lg">{{ isBackup ? (isAdding ? '新增備案' : '編輯備案') : (isAdding ? '新增行程' : '編輯行程') }}</h3>
          <div class="flex gap-2">
            <button v-if="!isBackup && !isAdding" @click="emit('move-to-backup')" class="text-gray-400 hover:text-orange-500" title="移至備案">
              <font-awesome-icon icon="fa-solid fa-arrow-down-long" />
            </button>
            <button v-if="!isAdding" @click="emit('delete')" class="text-gray-400 hover:text-red-500" title="刪除">
              <font-awesome-icon icon="fa-solid fa-trash" />
            </button>
            <button @click="emit('close')" class="text-gray-400 hover:text-gray-600">
              <font-awesome-icon icon="fa-solid fa-times" />
            </button>
          </div>
        </div>

        <div class="space-y-5 overflow-y-auto flex-1 pb-6 px-1 hide-scrollbar">
          <!-- 類別 (Category) -->
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-2">類別</label>
            <div class="grid grid-cols-6 gap-2">
              <button v-for="cat in store.categories" :key="cat.id" @click="form.category = cat.id as any" class="flex flex-col items-center justify-center p-2 rounded-xl border transition-all" :class="form.category === cat.id ? 'bg-jp-dark text-white border-jp-dark' : 'bg-gray-50 text-gray-400 border-transparent'">
                <font-awesome-icon :icon="cat.icon" class="text-sm mb-1" />
                <span class="text-[9px]">{{ cat.name }}</span>
              </button>
            </div>
          </div>

          <!-- 標題 (Title) -->
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">標題</label>
            <input v-model="form.title" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard transition-all" placeholder="行程名稱">
          </div>

          <!-- 關聯導覽 (Linked Guide) -->
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">關聯深度導覽 (Guide Link)</label>
            <div class="flex gap-2">
              <select v-model="form.linkedGuide" class="flex-1 bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard transition-all text-sm">
                <option :value="undefined">-- 自動偵測 (Auto) --</option>
                <option v-for="(_, k) in store.attractionGuides" :key="k" :value="k">{{ k }}</option>
              </select>
              <button 
                v-if="store.settings.aiSettings?.apiKey"
                @click="generateGuide" 
                :disabled="isGuideGenerating || !form.title"
                class="bg-gradient-to-r from-purple-500 to-blue-500 text-white px-3 rounded-xl text-xs font-bold hover:shadow-md transition-all flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                title="AI 自動生成深度導覽"
              >
                <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />
                <span v-if="isGuideGenerating">生成中...</span>
                <span v-else>AI 生成</span>
              </button>
            </div>
          </div>

          <!-- 時間 (Time) -->
          <div v-if="!isBackup" class="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-3">
            <div>
              <label class="text-xs font-bold text-gray-500 block mb-1">預計抵達時間 <span class="text-red-400">*</span></label>
              <TimeInput v-model="form.time" @change="onTimeChange" :class="timeInputClass" />
            </div>
            <div class="flex gap-2">
              <div class="flex-1">
                <label class="text-xs font-bold text-gray-500 block mb-1">預計離開時間</label>
                <TimeInput v-model="form.endTime" @change="onEndTimeChange" :class="timeInputClass" />
              </div>
              <div class="flex items-center pt-4 text-gray-400 text-xs">OR</div>
              <div class="flex-1">
                <label class="text-xs font-bold text-gray-500 block mb-1">停留時間 (分)</label>
                <input v-model.number="form.duration" type="number" @input="onDurationChange" class="w-full bg-white p-2 rounded-lg outline-none focus:ring-2 focus:ring-jp-mustard font-mono" placeholder="min">
              </div>
            </div>
          </div>

          <!-- 類別專屬欄位 (Category Specific Fields) -->
          <StayInfoFields
            v-if="form.category === 'stay' && form.stayInfo"
            :stay-info="form.stayInfo"
            v-model:booking-link="form.bookingLink"
          />

          <div v-if="form.category === 'food' && store.settings.currency === 'JPY'" class="animate-fade-in">
            <label class="text-xs font-bold text-orange-500 block mb-1"><font-awesome-icon icon="fa-solid fa-utensils" /> Tabelog / 餐廳連結</label>
            <input v-model="form.link" class="w-full bg-orange-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-orange-200 transition-all text-sm text-orange-800 placeholder-orange-300" placeholder="https://tabelog.com/...">
          </div>

          <div v-if="form.category === 'fun'" class="animate-fade-in">
            <label class="text-xs font-bold text-orange-500 block mb-1"><font-awesome-icon icon="fa-solid fa-ticket" /> Klook/KKday 購票連結</label>
            <input v-model="form.ticketLink" class="w-full bg-orange-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-orange-200 transition-all text-sm text-orange-800 placeholder-orange-300" placeholder="https://www.klook.com/...">
          </div>

          <div v-if="form.category === 'shop'" class="animate-fade-in border border-red-200 bg-red-50/30 p-3 rounded-xl">
            <label class="text-xs font-bold text-red-500 block mb-2"><font-awesome-icon icon="fa-solid fa-tags" /> 優惠券管理</label>
            <div class="space-y-2">
              <div v-for="(disc, idx) in form.discounts" :key="idx" class="flex gap-2 mb-2">
                <input v-model="disc.name" class="w-1/3 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="名稱">
                <input v-model="disc.url" class="flex-1 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="連結">
                <button @click="removeDiscount(idx)" class="w-8 h-8 rounded-lg bg-white border border-red-100 text-red-400 flex items-center justify-center hover:bg-red-50"><font-awesome-icon icon="fa-solid fa-trash" /></button>
              </div>
              <button @click="addDiscount" class="w-full py-2 rounded-lg border border-dashed border-red-300 text-red-500 text-xs font-bold hover:bg-red-50">+ 新增優惠券</button>
            </div>
          </div>

          <!-- 交通 (Transport) -->
          <div v-if="!isBackup" class="space-y-4" ref="transportSection">
            <TransportSegmentEditor
              v-for="(t, index) in form.transports"
              :key="index"
              :transport="t"
              :index="index"
              :total="form.transports?.length || 0"
              :can-suggest="!!store.settings.aiSettings?.apiKey"
              :ai-loading="isAiLoading"
              :reasoning="aiReasoning?.index === index ? aiReasoning.text : null"
              @suggest="suggestTransport(index)"
              @remove="removeTransportSegment(index)"
              @dismiss-reasoning="aiReasoning = null"
            />

            <!-- Add Segment Button -->
            <button @click="addTransportSegment" class="w-full py-2 rounded-xl border border-dashed border-blue-300 text-blue-500 text-xs font-bold hover:bg-blue-50 transition-colors">
              <font-awesome-icon icon="fa-solid fa-plus" /> {{ form.transports && form.transports.length > 0 ? '新增轉乘段 (Add Segment)' : '新增前往目的地交通方式' }}
            </button>
          </div>

          <!-- 地點與連結 (Location) -->
          <EventLocationFields
            :title="form.title"
            v-model:location="form.location"
            v-model:map-url="form.mapUrl"
            v-model:lat="form.lat"
            v-model:lng="form.lng"
          />

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">預算</label>
            <div class="flex gap-2">
              <select v-model="form.currency" class="w-1/4 bg-gray-50 p-3 rounded-xl outline-none text-xs font-bold text-gray-600">
                <option v-for="(_, code) in store.currencies" :key="code" :value="code">{{ code }}</option>
              </select>
              <div class="flex-1 relative">
                <input :value="costDisplay" @input="onCostInput" @focus="onCostFocus" @blur="onCostBlur" type="text" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard font-mono">
                <div v-if="convertedCost" class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 font-bold bg-gray-50 pl-2 pointer-events-none">
                   ≈ {{ convertedCost }}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">備註</label>
            <textarea v-model="form.notes" rows="2" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard resize-none"></textarea>
          </div>
        </div>

        <div class="pt-4 border-t border-gray-100 flex gap-3 shrink-0">
          <button @click="emit('close')" class="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold">取消</button>
          <button @click="save" class="flex-[2] py-3 rounded-xl bg-jp-mustard text-white font-bold shadow-lg shadow-jp-mustard/30">儲存{{ isBackup ? '備案' : '變更' }}</button>
        </div>
      </div>
    </div>
  </transition>
  <!-- Loading Animation -->
  <LoadingAnimation 
    :show="isGuideGenerating || isAiLoading" 
    :message="loadingMessage"
  />

  <!-- Guide Review Modal -->
  <GuideModal 
    :is-open="showGuideReview"
    :guide="generatedGuideData"
    :initial-edit-mode="true"
    @close="showGuideReview = false"
    @save="handleGuideSave"
  />
</template>

<script setup lang="ts">
import { ref, watch, toRaw, nextTick, computed, toRef } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import type { Event as TripEvent } from '../stores/trip.ts'
import { diffMinutes, addMinutes } from '../utils/time.ts'
import { toAiError } from '../services/geminiClient'
import { generateEventGuide, suggestEventTransport, type GeneratedGuide } from '../services/eventAi'
import {
  applyAiTransportSuggestion,
  createEmptyEventForm,
  createEmptyTransport,
  findPreviousStop,
  prepareEventForm,
  sumTransportCost
} from '../utils/eventForm'
import { useCostInput } from '../composables/useCostInput'
import LoadingAnimation from './LoadingAnimation.vue'
import GuideModal from './GuideModal.vue'
import TimeInput from './common/TimeInput.vue'
import StayInfoFields from './event-edit/StayInfoFields.vue'
import TransportSegmentEditor from './event-edit/TransportSegmentEditor.vue'
import EventLocationFields from './event-edit/EventLocationFields.vue'
import { useDynamicZIndex } from '../composables/useZIndex'

const store = useTripStore()

const props = defineProps<{
  isOpen: boolean
  initialData?: TripEvent | null
  initialDate?: string
  isBackup?: boolean
  isAdding?: boolean
  scrollToTransport?: boolean
  dayIndex?: number
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close', 'save', 'delete', 'move-to-backup'])

const timeInputClass = 'w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue'

const isAiLoading = ref(false)
const isGuideGenerating = ref(false)
const aiReasoning = ref<{ index: number, text: string } | null>(null)

const showGuideReview = ref(false)
const generatedGuideData = ref<{ title: string, data: any } | null>(null)

const loadingMessage = computed(() => {
  if (isGuideGenerating.value) return 'AI 正在為您規劃深度導覽...'
  if (isAiLoading.value) return 'AI 正在分析最佳交通方案...'
  return ''
})

const form = ref<TripEvent>({ ...createEmptyEventForm('JPY'), transports: [] })
const transportSection = ref<HTMLElement | null>(null)

const { costDisplay, convertedCost, onCostFocus, onCostBlur, onCostInput } = useCostInput(form)

// 開啟時初始化表單 (Initialize form when opening)
watch(() => props.isOpen, (newVal) => {
  if (!newVal) return

  if (props.initialData) {
    try {
      form.value = prepareEventForm(toRaw(props.initialData), store.settings.currency)
    } catch (e) {
      console.error('Clone error', e)
      form.value = { ...toRaw(props.initialData) }
    }
  } else {
    form.value = createEmptyEventForm(store.settings.currency)
  }

  if (props.scrollToTransport) {
    nextTick(() => {
      transportSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
})

// ============================================
// AI 功能 (AI Features)
// ============================================
const generateGuide = async () => {
  const aiSettings = store.settings.aiSettings
  if (!aiSettings?.apiKey) {
    alert('請先在設定中輸入 Google AI Studio API Key')
    return
  }
  if (!form.value.title) {
    alert('請先輸入「標題」才能進行 AI 導覽生成')
    return
  }

  isGuideGenerating.value = true
  try {
    const guide: GeneratedGuide | null = await generateEventGuide(aiSettings, form.value.title, form.value.location)
    if (guide) {
      generatedGuideData.value = { title: form.value.title, data: guide }
      showGuideReview.value = true
    }
  } catch (e) {
    console.error('AI Guide Generation Error:', e)
    alert(toAiError(e).message)
  } finally {
    isGuideGenerating.value = false
  }
}

const handleGuideSave = (title: string, data: any, oldTitle?: string) => {
  const guideId = title || `guide_${Date.now()}`
  const newGuide: any = { id: guideId, title, ...data }

  store.updateGuide(guideId, newGuide, oldTitle)
  form.value.linkedGuide = guideId

  showGuideReview.value = false
  generatedGuideData.value = null
}

const suggestTransport = async (transportIndex: number) => {
  const aiSettings = store.settings.aiSettings
  if (!aiSettings?.apiKey) {
    alert('請先在設定中輸入 Google AI Studio API Key')
    return
  }
  if (!form.value.location) {
    alert('請先輸入「地點」才能進行 AI 推薦')
    return
  }
  if (props.dayIndex === undefined) {
    console.warn('dayIndex is undefined')
    alert('無法定位行程日期，無法使用 AI 推薦交通。')
    return
  }

  const prev = findPreviousStop(store.days, props.dayIndex, !!props.isAdding, props.initialData?.id)
  if (!prev) {
    alert('找不到上一個行程地點，無法計算交通方式。')
    return
  }

  isAiLoading.value = true
  aiReasoning.value = null
  try {
    const data = await suggestEventTransport(aiSettings, {
      fromLocation: prev.location,
      fromTime: prev.time,
      toLocation: form.value.location,
      toTime: form.value.time
    })
    if (data) {
      if (!form.value.transports) form.value.transports = []
      applyAiTransportSuggestion(form.value.transports, transportIndex, data)
      if (data.reasoning) aiReasoning.value = { index: transportIndex, text: data.reasoning }
    }
  } catch (e) {
    console.error('AI Suggestion Error:', e)
    alert(toAiError(e).message)
  } finally {
    isAiLoading.value = false
  }
}

// ============================================
// 時間計算 (Time Calculation)
// ============================================
const onTimeChange = () => {
  if (form.value.time && form.value.duration) form.value.endTime = addMinutes(form.value.time, form.value.duration)
  else if (form.value.time && form.value.endTime) form.value.duration = diffMinutes(form.value.time, form.value.endTime)
}

const onEndTimeChange = () => {
  if (form.value.time && form.value.endTime) form.value.duration = diffMinutes(form.value.time, form.value.endTime)
}

const onDurationChange = () => {
  if (form.value.time && form.value.duration) form.value.endTime = addMinutes(form.value.time, form.value.duration)
}

// ============================================
// 優惠券與交通段 (Discounts & Transport Segments)
// ============================================
const addDiscount = () => {
  if (!form.value.discounts) form.value.discounts = []
  form.value.discounts.push({ name: '', url: '' })
}

const removeDiscount = (idx: number) => {
  form.value.discounts?.splice(idx, 1)
}

const addTransportSegment = () => {
  if (!form.value.transports) form.value.transports = []
  form.value.transports.push(createEmptyTransport())
}

const removeTransportSegment = (idx: number) => {
  form.value.transports?.splice(idx, 1)
}

// 交通類別的預算 = 所有交通段車資加總
watch(() => form.value.transports, (newTransports) => {
  if (form.value.category === 'transport' && newTransports) {
    form.value.cost = sumTransportCost(newTransports)
  }
}, { deep: true })

const save = () => {
  const dataToSave = { ...form.value }
  if (dataToSave.category === 'transport' && dataToSave.transports) {
    dataToSave.cost = sumTransportCost(dataToSave.transports)
  }
  emit('save', dataToSave)
}
</script>
