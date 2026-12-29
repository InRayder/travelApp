<template>
  <!-- 手機：底部抽屜（維持原樣）；iPad／桌面：右側編輯面板，左欄基本資料、右欄交通 -->
  <transition :name="isPhone ? 'slide-up' : 'slide-left'">
    <div v-if="isOpen" class="fixed inset-0 flex items-end justify-center pointer-events-none md:items-stretch md:justify-end" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/30 md:bg-black/20 pointer-events-auto transition-opacity" @click="emit('close')"></div>
      <div
        class="bg-white w-full max-w-md rounded-t-3xl p-6 pointer-events-auto shadow-2xl modal-body flex flex-col relative z-50 md:max-w-none md:w-[min(960px,100%)] md:h-full md:max-h-none! md:rounded-none md:rounded-l-[28px] md:p-0 md:bg-[#FDFCF6] md:text-[#33312D]"
        data-test="edit-event-panel"
      >

        <!-- 手機標題列 -->
        <div v-if="isPhone" class="flex justify-between items-center mb-4 shrink-0">
          <div class="flex items-center gap-2.5"><h3 class="font-bold text-lg">{{ heading }}</h3><ScopeMark kind="all" /></div>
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

        <!-- iPad／桌面標題列：大標題＋類別膠囊＋文字操作鈕 -->
        <header v-else class="shrink-0 px-8 pt-[max(24px,env(safe-area-inset-top))] pb-4 border-b border-[#ECE6D6]">
          <div class="flex items-center gap-2">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 text-[13px] text-[#6E695F]">{{ isBackup ? '備案' : '行程' }}<ScopeMark kind="all" /></div>
              <h3 class="text-[26px] leading-tight font-black truncate">{{ form.title || heading }}</h3>
            </div>
            <button v-if="!isBackup && !isAdding" type="button" class="h-10 px-3.5 rounded-xl border border-[#E5DFCE] bg-white text-sm text-[#55504A] flex items-center gap-1.5 hover:border-orange-300 hover:text-orange-600" @click="emit('move-to-backup')">
              <font-awesome-icon icon="fa-solid fa-arrow-down-long" />移至備案
            </button>
            <button v-if="!isAdding" type="button" class="h-10 px-3.5 rounded-xl border border-[#E5DFCE] bg-white text-sm text-[#55504A] flex items-center gap-1.5 hover:border-red-300 hover:text-red-600" @click="emit('delete')">
              <font-awesome-icon icon="fa-solid fa-trash" />刪除
            </button>
            <button type="button" class="w-10 h-10 rounded-xl text-[#6E695F] hover:bg-[#F6F3EA] flex items-center justify-center" aria-label="關閉" @click="emit('close')">
              <font-awesome-icon icon="fa-solid fa-xmark" class="text-lg" />
            </button>
          </div>
          <div class="flex flex-wrap gap-2 mt-4" role="radiogroup" aria-label="類別">
            <button
              v-for="cat in store.categories" :key="cat.id" type="button" role="radio" :aria-checked="form.category === cat.id"
              class="h-10 px-4 rounded-full border text-sm flex items-center gap-2 transition-colors"
              :class="form.category === cat.id ? 'bg-[#2E2C29] text-white border-[#2E2C29] font-bold' : 'bg-white border-[#E5DFCE] text-[#55504A] hover:border-[#E6B422]'"
              @click="form.category = cat.id as any"
            >
              <font-awesome-icon :icon="cat.icon" class="text-xs" />{{ cat.name }}
            </button>
          </div>
        </header>

        <div class="overflow-y-auto flex-1 hide-scrollbar" :class="isPhone ? 'space-y-5 pb-6 px-1' : 'grid grid-cols-2 gap-6 px-8 py-6 items-start'">
        <div class="space-y-5" :class="isPhone ? 'contents' : ''">
          <!-- 類別 (Category)：手機版 -->
          <div v-if="isPhone">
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

          <KindField v-if="canHaveKind(form.category)" v-model="form.kind" :title="form.title" :location="form.location" :category="form.category" />
          <FoodField v-if="form.category === 'food'" v-model="form.dish" :title="form.title" />

          <!-- 關聯導覽 (Linked Guide) -->
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-1">關聯深度導覽 (Guide Link)</label>
            <div class="flex gap-2">
              <select v-model="form.linkedGuide" class="flex-1 bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard transition-all text-sm">
                <option :value="undefined">-- 自動偵測 (Auto) --</option>
                <option v-for="(_, k) in store.attractionGuides" :key="k" :value="k">{{ k }}</option>
              </select>
              <button 
                v-if="aiAvailable"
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
            <SearchSuggestions feature="event-guide" class="mt-2" />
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

          <div v-if="form.category === 'food'" class="animate-fade-in">
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-bold text-orange-500"><font-awesome-icon icon="fa-solid fa-utensils" /> {{ japanTrip ? 'Tabelog 連結' : '餐廳官網' }}</label>
              <button v-if="japanTrip && form.title && (!form.link || isTabelogSearch(form.link))" type="button" @click="fillTabelog" :disabled="tabelogLoading" class="text-xs font-bold text-orange-600 hover:underline disabled:opacity-50" data-test="fill-tabelog">{{ tabelogLoading ? '找店家中…' : '找 Tabelog 店家頁' }}</button>
            </div>
            <input v-model="form.link" class="w-full bg-orange-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-orange-200 transition-all text-sm text-orange-800 placeholder-orange-300" :placeholder="japanTrip ? 'https://tabelog.com/...' : 'https://...'">
          </div>

          <div v-if="form.category === 'fun'" class="animate-fade-in">
            <label class="text-xs font-bold text-orange-500 block mb-1"><font-awesome-icon icon="fa-solid fa-ticket" /> Klook/KKday 購票連結</label>
            <input v-model="form.ticketLink" class="w-full bg-orange-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-orange-200 transition-all text-sm text-orange-800 placeholder-orange-300" placeholder="https://www.klook.com/...">
          </div>

          <BookingFields
            v-if="isOpen"
            :key="bookingKey"
            v-model="form.booking"
            :suggested="bookingSuggested(form)"
          />
          <button v-if="!isAdding && form.id" type="button" class="w-full min-h-11 px-3 rounded-xl border border-[#E9DDB4] bg-[#FFFBEF] flex items-center gap-2 text-xs font-bold text-[#8A6A06]" data-test="edit-tickets" @click="openTickets(form, 'edit')">
            <font-awesome-icon icon="fa-solid fa-qrcode" />{{ ticketsOf(form.id).length ? `票券截圖 ${ticketsOf(form.id).length} 張` : '放票券截圖（門票、訂房、登機證）' }}
            <font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-auto text-[10px]" />
          </button>
          <div v-if="form.category === 'shop'" class="animate-fade-in">
            <label class="text-xs font-bold text-red-500 block mb-1"><font-awesome-icon icon="fa-solid fa-store" /> 店家官網</label>
            <input v-model="form.link" class="w-full bg-red-50/50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200 transition-all text-sm text-red-800 placeholder-red-300" placeholder="https://..." data-test="shop-link">
          </div>

          <div v-if="form.category !== 'flight'" class="animate-fade-in border border-red-200 bg-red-50/30 p-3 rounded-xl">
            <label class="text-xs font-bold text-red-500 block mb-2"><font-awesome-icon icon="fa-solid fa-tags" /> 優惠券、折扣碼</label>
            <div class="space-y-2">
              <div v-for="(disc, idx) in form.discounts" :key="idx" class="flex flex-wrap gap-2 mb-2">
                <input v-model="disc.name" class="w-1/3 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="名稱">
                <input v-model="disc.url" class="flex-1 min-w-0 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="連結">
                <input v-model="disc.code" class="w-1/3 order-1 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="折扣碼（選填）" data-test="discount-code-input">
                <input v-model="disc.terms" class="flex-1 min-w-0 order-1 bg-white p-2 rounded-lg text-xs outline-none border border-red-100" placeholder="怎麼用（選填）">
                <button @click="removeDiscount(idx)" class="w-8 h-8 rounded-lg bg-white border border-red-100 text-red-400 flex items-center justify-center hover:bg-red-50"><font-awesome-icon icon="fa-solid fa-trash" /></button>
              </div>
              <button @click="addDiscount" class="w-full py-2 rounded-lg border border-dashed border-red-300 text-red-500 text-xs font-bold hover:bg-red-50">+ 新增優惠券</button>
            </div>
          </div>

          <!-- 交通 (Transport) -->
          <div v-if="!isBackup && isPhone" class="space-y-4" ref="transportSection">
            <LegRoutePanel v-if="isOpen && dayIndex !== undefined" :key="bookingKey" :from="previousEvent" :to="form" :can-read-shot="aiAvailable" v-model:transports="form.transports" />
            <TransportSegmentEditor
              v-for="(t, index) in form.transports"
              :key="index"
              :transport="t"
              :currency="form.currency"
              :index="index"
              :total="form.transports?.length || 0"
              :can-suggest="aiAvailable"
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
            <textarea v-model="form.notes" :rows="isPhone ? 2 : 4" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-mustard resize-none"></textarea>
          </div>
        </div>
          <!-- 交通 (Transport)：iPad／桌面右欄 -->
          <section v-if="!isPhone" class="space-y-4 rounded-[20px] bg-white border border-[#EEE8D8] p-5" ref="transportSection" aria-label="交通">
            <h4 class="text-[17px] font-bold flex items-center gap-2"><font-awesome-icon icon="fa-solid fa-route" class="text-[#8C877D]" />怎麼到這裡</h4>
            <p v-if="isBackup" class="text-sm text-[#6E695F]">備案不需要設定交通，加入行程後再設定。</p>
            <template v-else>
            <LegRoutePanel v-if="isOpen && dayIndex !== undefined" :key="bookingKey" :from="previousEvent" :to="form" :can-read-shot="aiAvailable" v-model:transports="form.transports" />
            <TransportSegmentEditor
              v-for="(t, index) in form.transports"
              :key="index"
              :transport="t"
              :currency="form.currency"
              :index="index"
              :total="form.transports?.length || 0"
              :can-suggest="aiAvailable"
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
          </template>
          </section>

        </div>

        <ScopeSave v-if="isPhone" kind="all" class="shrink-0 pt-3 border-t border-gray-100" />
        <div class="flex gap-3 shrink-0" :class="isPhone ? (scopeVisible ? 'pt-3' : 'pt-4 border-t border-gray-100') : 'pt-4 border-t md:px-8 md:pb-[max(20px,env(safe-area-inset-bottom))] md:border-[#ECE6D6] md:justify-end'">
          <ScopeSave v-if="!isPhone" kind="all" class="mr-auto" />
          <button @click="emit('close')" class="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold" :class="isPhone ? '' : 'md:flex-none md:px-8'">取消</button>
          <button @click="save" class="flex-[2] py-3 rounded-xl bg-jp-mustard text-white font-bold shadow-lg shadow-jp-mustard/30" :class="isPhone ? '' : 'md:flex-none md:px-10'">儲存{{ isBackup ? '備案' : '變更' }}</button>
        </div>
      </div>
    </div>
  </transition>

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
import ScopeMark from './scope/ScopeMark.vue'
import ScopeSave from './scope/ScopeSave.vue'
import { scopeVisible } from '../composables/useScope'
import SearchSuggestions from './SearchSuggestions.vue'
import { setGrounding } from '../services/grounding'
import { ref, watch, toRaw, nextTick, computed, toRef } from 'vue'
import { withWait } from '../composables/useWait'
import { useTripStore } from '../stores/trip.ts'
import type { Event as TripEvent } from '../stores/trip.ts'
import { diffMinutes, addMinutes } from '../utils/time.ts'
import { toAiError } from '../services/geminiClient'
import { generateEventGuide, suggestEventTransport, type GeneratedGuide } from '../services/eventAi'
import {
  applyAiTransportSuggestion,
  createEmptyEventForm,
  createEmptyTransport,
  findPreviousEvent,
  findPreviousStop,
  prepareEventForm,
  sumTransportCost
} from '../utils/eventForm'
import { useCostInput } from '../composables/useCostInput'
import { useLayoutMode } from '../composables/useLayoutMode'
import GuideModal from './GuideModal.vue'
import TimeInput from './common/TimeInput.vue'
import StayInfoFields from './event-edit/StayInfoFields.vue'
import BookingFields from './event-edit/BookingFields.vue'
import FoodField from './kind/FoodField.vue'
import KindField from './kind/KindField.vue'
import { canHaveKind } from '../utils/placeKind'
import { bookingSuggested, cleanBooking } from '../utils/booking'
import { openTickets } from '../composables/useTickets'
import { ticketsOf } from '../services/tickets'
import TransportSegmentEditor from './event-edit/TransportSegmentEditor.vue'
import LegRoutePanel from './event-edit/LegRoutePanel.vue'
import EventLocationFields from './event-edit/EventLocationFields.vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { isJapanTrip, searchNameOf, tabelogSearchUrl } from '../utils/foodLink'
import { findTabelogShop, isTabelogSearch, queryOf } from '../services/tabelogLookup'

const store = useTripStore()
const japanTrip = computed(() => isJapanTrip({ destId: store.destination.id, country: store.destination.country, currency: store.settings.currency }))
const tabelogLoading = ref(false)
/** 先去 Tabelog 找真正的店家頁；找不到（或沒登入）就放店名搜尋連結 */
const fillTabelog = async () => {
  const q = form.value.link ? queryOf(form.value) : searchNameOf(form.value.title || '')
  tabelogLoading.value = true
  try {
    const url = await findTabelogShop(q, [form.value.location || '', store.destination.city || ''])
    form.value.link = url || tabelogSearchUrl(q)
  } finally {
    tabelogLoading.value = false
  }
}
const aiAvailable = useAiAvailable()

const props = defineProps<{
  isOpen: boolean
  initialData?: TripEvent | null
  initialDate?: string
  isBackup?: boolean
  isAdding?: boolean
  scrollToTransport?: boolean
  dayIndex?: number
  /** 新增在兩站之間時，會排在當天的第幾個 */
  insertIndex?: number
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const { isPhone } = useLayoutMode()
const heading = computed(() => props.isBackup ? (props.isAdding ? '新增備案' : '編輯備案') : (props.isAdding ? '新增行程' : '編輯行程'))

const emit = defineEmits(['close', 'save', 'delete', 'move-to-backup'])

const timeInputClass = 'w-full bg-white p-2 rounded-lg outline-none border border-gray-200 text-xs font-mono font-bold text-center focus:border-jp-accent-blue'

const isAiLoading = ref(false)
const isGuideGenerating = ref(false)
const aiReasoning = ref<{ index: number, text: string } | null>(null)

const showGuideReview = ref(false)
const generatedGuideData = ref<{ title: string, data: any } | null>(null)

const form = ref<TripEvent>({ ...createEmptyEventForm('JPY'), transports: [] })
const previousEvent = computed(() => props.dayIndex === undefined ? null
  : findPreviousEvent(store.days, props.dayIndex, !!props.isAdding, props.initialData?.id, props.insertIndex))
const transportSection = ref<HTMLElement | null>(null)

const { costDisplay, convertedCost, onCostFocus, onCostBlur, onCostInput } = useCostInput(form)

// 開啟時初始化表單 (Initialize form when opening)
// 每次打開重建預訂區塊（決定要不要預設展開）
const bookingKey = ref(0)
watch(() => props.isOpen, (newVal) => {
  if (!newVal) return
  bookingKey.value++
  // 上一站的搜尋建議不要留到這一站
  setGrounding('event-guide', null)
  setGrounding('event-transport', null)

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
  if (!aiSettings || !aiAvailable.value) {
    alert('請先登入並輸入邀請碼，或在「設定 → AI 設定」輸入自己的 Gemini API Key')
    return
  }
  if (!form.value.title) {
    alert('請先輸入「標題」才能進行 AI 導覽生成')
    return
  }

  isGuideGenerating.value = true
  const target = form.value, { title, location } = form.value
  try {
    const guide: GeneratedGuide | null = await withWait('阿琵去找導覽資料', () => generateEventGuide(aiSettings, title, location, store.destination.placeEn), '寫好會先給你看', true)
    if (guide && props.isOpen && form.value === target) {
      generatedGuideData.value = { title, data: guide }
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
  if (!aiSettings || !aiAvailable.value) {
    alert('請先登入並輸入邀請碼，或在「設定 → AI 設定」輸入自己的 Gemini API Key')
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

  const prev = findPreviousStop(store.days, props.dayIndex, !!props.isAdding, props.initialData?.id, props.insertIndex)
  if (!prev) {
    alert('找不到上一個行程地點，無法計算交通方式。')
    return
  }

  isAiLoading.value = true
  aiReasoning.value = null
  // 等的時候可以先離開；回來前如果換了別張卡片，結果就不要填進去
  const target = form.value, destination = form.value.location, destinationTime = form.value.time
  try {
    const data = await withWait('阿琵去查怎麼搭車', () => suggestEventTransport(aiSettings, {
      fromLocation: prev.location,
      fromTime: prev.time,
      toLocation: destination,
      toTime: destinationTime,
      place: store.destination.placeEn
    }), '查好會直接填進去', true)
    if (data && props.isOpen && form.value === target) {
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
  // 改回「不用訂」時留 undefined，更新時才會把舊的預訂拿掉
  dataToSave.booking = cleanBooking(dataToSave.booking)
  // 改回「自動判斷」時也一樣要拿掉
  dataToSave.kind = dataToSave.kind || undefined
  dataToSave.dish = dataToSave.category === 'food' ? dataToSave.dish || undefined : undefined
  if (dataToSave.category === 'transport' && dataToSave.transports) {
    dataToSave.cost = sumTransportCost(dataToSave.transports)
  }
  emit('save', dataToSave)
}
</script>
