<template>
  <div class="flex flex-col h-full">
    <!-- iPad 橫向／桌面：時間軸＋大地圖（方案 A） -->
    <ItineraryThreePane
      v-if="layoutMode === 'tablet-landscape'"
      :days="days"
      :currentDayIndex="currentDayIndex"
      :selectedIndex="selectedEventIndex"
      :conflictIds="store.eventConflictIds"
      :backups="store.backups"
      :cost="costSummary"
      :checkoutHotel="checkoutHotel"
      :checkCount="checkWarnCount"
      :bookingCount="bookingTodoCount"
      @check="checkOpen = true"
      @bookings="bookingsOpen = true"
      @kinds="kindsOpen = true"
      @reorder="handleTabletReorder"
      @insert="openInsertModal"
      @delete-day="confirmTabletDeleteDay"
      @add-backup="openAddModal(true)"
      @edit-backup="editBackup"
      @promote-backup="promoteBackup"
      @delete-backup="deleteBackup"
      @select-day="selectDay"
      @select-event="(i: number) => selectedEventIndex = i"
      @add="openAddModal(false)"
      @ai-fill="openAiFill"
      @edit="openEditModal"
      @open-guide="openGuide"
      @open-expense="openExpense"
      @open-transport="openTransport"
      @open-discount="openDiscount"
    />
    <!-- iPad 直向：地圖優先＋底部抽屜 -->
    <ItineraryMapSheet
      v-else-if="layoutMode === 'tablet-portrait'"
      :days="days"
      :currentDayIndex="currentDayIndex"
      :selectedIndex="selectedEventIndex"
      :conflictIds="store.eventConflictIds"
      :backups="store.backups"
      :cost="costSummary"
      :checkoutHotel="checkoutHotel"
      :checkCount="checkWarnCount"
      :bookingCount="bookingTodoCount"
      @check="checkOpen = true"
      @bookings="bookingsOpen = true"
      @kinds="kindsOpen = true"
      @reorder="handleTabletReorder"
      @insert="openInsertModal"
      @delete-day="confirmTabletDeleteDay"
      @add-backup="openAddModal(true)"
      @edit-backup="editBackup"
      @promote-backup="promoteBackup"
      @delete-backup="deleteBackup"
      @select-day="selectDay"
      @select-event="(i: number) => selectedEventIndex = i"
      @add="openAddModal(false)"
      @edit="openEditModal"
      @open-guide="openGuide"
      @open-expense="openExpense"
      @open-transport="openTransport"
      @open-discount="openDiscount"
    />
    <!-- 手機版（維持原樣） -->
    <template v-else>
    <DateSelector :days="days" :currentDayIndex="currentDayIndex" @select-day="selectDay" />

    <!-- View Toggle -->
    <div class="px-4 py-2 bg-white border-b border-gray-100 flex justify-center shrink-0 z-10 relative">
      <button type="button" class="absolute left-3 top-1/2 -translate-y-1/2 h-8 px-2.5 rounded-full border border-gray-200 text-xs font-bold text-gray-600 flex items-center gap-1" data-test="open-bookings" aria-label="預訂總表" @click="bookingsOpen = true">
        <font-awesome-icon icon="fa-solid fa-calendar-check" />預訂
        <span v-if="bookingTodoCount" class="min-w-[16px] h-4 px-1 rounded-full bg-[#E6B422] text-[#2E2C29] text-[10px] flex items-center justify-center">{{ bookingTodoCount }}</span>
      </button>
      <button type="button" class="absolute right-3 top-1/2 -translate-y-1/2 h-8 px-2.5 rounded-full border border-gray-200 text-xs font-bold text-gray-600 flex items-center gap-1" data-tour="check" data-test="open-trip-check" aria-label="行程體檢" @click="checkOpen = true">
        <font-awesome-icon icon="fa-solid fa-stethoscope" />體檢
        <span v-if="checkWarnCount" class="min-w-[16px] h-4 px-1 rounded-full bg-[#B4533A] text-white text-[10px] flex items-center justify-center">{{ checkWarnCount }}</span>
      </button>
      <div class="bg-gray-100 p-1 rounded-lg flex gap-1">
        <button 
          @click="setViewMode('list')" 
          class="px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1"
          :class="viewMode === 'list' ? 'bg-white text-jp-dark shadow-sm' : 'text-gray-400 hover:text-gray-600'"
        >
          <font-awesome-icon icon="fa-solid fa-list" /> 行程
        </button>
        <button 
          @click="setViewMode('map')" 
          class="px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1"
          :class="viewMode === 'map' ? 'bg-white text-jp-dark shadow-sm' : 'text-gray-400 hover:text-gray-600'"
        >
          <font-awesome-icon icon="fa-solid fa-map" /> 地圖
        </button>
      </div>
    </div>

    <div class="flex-1 relative overflow-hidden flex flex-col">
      <main 
        v-show="viewMode === 'list'"
        class="flex-1 overflow-y-auto relative bg-jp-cream scroll-smooth" 
        id="main-scroll"
        @touchstart="handleTouchStart"
        @touchend="handleTouchEnd"
      >
      <div class="pt-6 pb-24 min-h-full">
        <!-- 飯店退房提示 (Hotel Checkout Info) -->
        <div v-if="checkoutHotel" class="mb-4 mx-4 bg-white rounded-xl p-4 shadow-sm border border-purple-100 flex items-start gap-3 relative overflow-hidden">
          <div class="absolute left-0 top-0 bottom-0 w-1 bg-purple-400"></div>
          <div class="w-10 h-10 rounded-full bg-purple-50 text-purple-500 flex items-center justify-center shrink-0">
            <font-awesome-icon icon="fa-solid fa-suitcase-rolling" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex justify-between items-start">
              <h3 class="font-bold text-jp-dark text-sm truncate">{{ checkoutHotel.title }}</h3>
              <span class="text-[10px] font-bold text-purple-500 bg-purple-50 px-2 py-0.5 rounded-full">CHECK-OUT</span>
            </div>
            <div class="text-xs text-gray-500 mt-1 flex items-center gap-1">
              <font-awesome-icon icon="fa-regular fa-clock" class="text-[10px]" />
              <span class="font-mono font-bold">{{ formatTime(checkoutHotel.stayInfo?.checkOut || '11:00', displayPrefs.timeFormat) }}</span>
            </div>
            <div v-if="checkoutHotel.stayInfo?.notes" class="text-[10px] text-gray-400 mt-1 truncate">
              {{ checkoutHotel.stayInfo.notes }}
            </div>
          </div>
        </div>

        <OrderBar :dayIndex="currentDayIndex" class="mx-4 mb-4" />

        <!-- 拖曳容器 (Draggable Container) -->
        <div ref="eventsList" class="sortable-list">
          <div v-for="(item, idx) in currentDay.events" :key="item.id" class="flex flex-col relative event-wrapper group" :data-id="idx">
            
            <!-- Transport Row -->
            <div class="flex w-full relative">
              <!-- Empty Time Column -->
              <div class="w-16 flex-shrink-0"></div>
              
              <!-- Axis Column (Line only) -->
              <div class="w-8 flex-shrink-0 flex flex-col items-center relative">
                <!-- Line connecting from previous event -->
                <div class="absolute top-0 bottom-0 timeline-line z-0" :class="{ 'top-1/2': idx === 0 }"></div>
              </div>
              
              <!-- Content Column (Transport) -->
              <div class="flex-1 pr-4 min-w-0">
                <TransportConnector 
                  :current-event="item"
                  :index="idx"
                  @open-transport="openTransport"
                  @add-transport="(item: Event, idx: number) => openEditModal(item, idx, true)"
                />
              </div>
            </div>

            <!-- Event Row -->
            <div class="flex relative event-item">
              <!-- 時間軸欄位 (Timeline Columns) -->
              <div class="w-16 flex-shrink-0 flex flex-col items-end text-right pr-3 pt-1 transition-opacity duration-200" :class="{ 'opacity-30': isDragging }">
                <span class="text-sm font-bold text-jp-dark font-mono">{{ formatTime(item.time, displayPrefs.timeFormat) }}</span>
                <span v-if="item.endTime" class="text-[10px] text-gray-400 mt-0.5">{{ formatTime(item.endTime, displayPrefs.timeFormat) }}</span>
              </div>
              
              <div class="w-8 flex-shrink-0 flex flex-col items-center relative timeline-axis timeline-insert-zone">
                <!-- Upper Line (Connects to Transport Row) -->
                <div class="absolute top-0 h-3 timeline-line z-0"></div>
                <!-- Lower Line (Connects to next event) -->
                <div class="absolute top-3 bottom-[-1.5rem] timeline-line lower-line z-0"></div>
                
                <div class="w-3 h-3 bg-white border-2 border-gray-300 rounded-full z-10 relative mt-2 transition-transform duration-200" :class="{ 'scale-125 border-jp-mustard': isDragging }"></div>
                <div class="absolute -bottom-4 left-1/2 -translate-x-1/2 z-30 timeline-insert-btn opacity-0 transition-all duration-200 transform scale-50" data-tour="add">
                  <button @click.stop="openInsertModal(idx)" class="w-8 h-8 rounded-full bg-jp-mustard text-white flex items-center justify-center shadow-lg hover:scale-110" title="在此處插入行程">
                    <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
                  </button>
                </div>
              </div>
              
              <!-- 內容欄位 (Content Column) -->
              <div class="flex-1 pb-4 pr-4 min-w-0">
                <EventCard 
                  data-tour="event"
                  :item="item" 
                  :index="idx"
                  :class="{ 'ring-2 ring-red-500 ring-offset-2 rounded-xl': store.eventConflictIds.includes(item.id || '') }"
                  @click-edit="openEditModal"
                  @open-guide="openGuide"
                  @open-expense="openExpense"
                  @open-discount="openDiscount"
                  @kinds="kindsOpen = true"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- 空狀態 (Empty State) -->
        <div v-if="!currentDay.events || currentDay.events.length === 0" class="flex flex-col items-center justify-center -mt-4 pb-5 text-gray-400">
          <EmptyDayScene :key="currentDayIndex" class="mb-3" />
          <div class="flex flex-col gap-2.5">
            <button @click="openAddModal(false)" class="bg-[#E6B422] text-[#2E2C29] px-6 py-3 rounded-full font-bold hover:bg-[#D9A81B] transition-colors flex items-center justify-center gap-2">
              <font-awesome-icon icon="fa-solid fa-plus" /> 新增第一個行程
            </button>
            
            <!-- AI 行程生成引導 - 僅在有設定 API Key 時顯示 -->
            <button 
              v-if="aiAvailable"
              data-test="ai-fill-days"
              @click="openAiFill"
              class="bg-[#2E2C29] text-white px-6 py-3 rounded-full font-bold hover:bg-[#45423D] transition-colors flex items-center justify-center gap-2"
            >
              <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#F3D06B]" /> 用 AI 生成行程
            </button>
            
            <!-- 沒有 API Key 時顯示設定提示 -->
            <button 
              v-else
              @click="store.setSettingsOpen(true, 'system')"
              class="text-gray-400 text-sm underline hover:text-gray-600 transition-colors"
            >
              設定 AI 功能來自動生成行程 →
            </button>
          </div>
        </div>
      </div>
      </main>

      <!-- Map View -->
      <div v-show="viewMode === 'map'" class="absolute inset-0 z-10 bg-white">
        <div ref="mapContainer" class="w-full h-full"></div>
      </div>
    </div>

    <!-- 頁尾 (Footer) -->
    <div v-show="viewMode === 'list'" class="bg-white border-t border-gray-100 z-30 shadow-[0_-5px_20px_rgba(0,0,0,0.03)] shrink-0 transition-all duration-300 ease-in-out" 
         :class="isFooterExpanded ? 'pb-[calc(110px+env(safe-area-inset-bottom))]' : 'pb-[calc(76px+env(safe-area-inset-bottom))]'">
      <div class="p-4">

        <div class="flex justify-between items-center cursor-pointer" @click="isFooterExpanded = !isFooterExpanded">
          <!-- Collapsed State: Simple Expand Button -->
          <div v-if="!isFooterExpanded" class="w-full flex items-center justify-center gap-2 text-gray-400 py-2">
            <font-awesome-icon icon="fa-solid fa-chevron-up" class="text-xs animate-bounce" />
            <span class="text-xs font-bold tracking-widest">展開顯示備案與詳情</span>
          </div>

          <!-- Expanded State: Header with Title and Collapse Button -->
          <div v-else class="w-full flex justify-between items-center">
            <div class="text-[10px] text-gray-400 uppercase tracking-wider font-bold flex items-center gap-2">
              預估花費
            </div>
            <button class="w-6 h-6 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 transition-all">
              <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
            </button>
          </div>
        </div>
        
        <div class="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out" :class="{'grid-rows-[1fr]': isFooterExpanded}">
          <div class="overflow-hidden">
            <div class="pt-2 space-y-4">
              <!-- 預算詳情 (Budget Details) -->
              <!-- 預算詳情 (Budget Details) -->
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <p class="text-[10px] text-gray-400 font-bold mb-1">當日預估花費</p>
                  <div class="flex items-baseline gap-2">
                    <span class="text-xl font-bold text-jp-dark font-mono">{{ store.currentCurrency.symbol }}{{ Math.round(dailyTotal).toLocaleString() }}</span>
                    <span v-if="store.settings.currency !== 'TWD'" class="text-[10px] text-gray-400 font-bold">≈ NT$ {{ toTwd(dailyTotal).toLocaleString() }}</span>
                  </div>
                </div>
                <div>
                  <p class="text-[10px] text-gray-400 font-bold mb-1">總共預估花費</p>
                  <div class="flex items-baseline gap-2">
                    <span class="text-xl font-bold text-jp-dark font-mono">{{ store.currentCurrency.symbol }}{{ Math.round(totalEstimatedCost).toLocaleString() }}</span>
                    <span v-if="store.settings.currency !== 'TWD'" class="text-[10px] text-gray-400 font-bold">≈ NT$ {{ toTwd(totalEstimatedCost).toLocaleString() }}</span>
                  </div>
                </div>
              </div>

              <!-- 備案區塊 (Backup Section in Footer) -->
              <div class="border-t border-dashed border-gray-200 pt-4">
                <div class="flex items-center justify-between mb-3">
                  <h3 class="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                    <font-awesome-icon icon="fa-solid fa-umbrella-beach" class="text-gray-400" /> 行程備案
                  </h3>
                  <button @click.stop="openAddModal(true)" class="text-[10px] bg-gray-100 text-gray-600 px-2 py-1 rounded-full hover:bg-gray-200 font-bold">
                    <font-awesome-icon icon="fa-solid fa-plus" /> 新增
                  </button>
                </div>
                <div class="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                  <div v-for="(backup, bIdx) in store.backups" :key="bIdx" class="bg-gray-50 border border-gray-100 rounded-lg p-2 flex justify-between items-center group hover:bg-white hover:shadow-sm transition-all">
                    <div class="flex-1 min-w-0 pr-2">
                      <div class="flex items-center gap-1.5 mb-0.5">
                        <span class="text-[8px] px-1 rounded border" :class="getCategoryColor(backup.category).replace('bg-', 'text-').replace('border-l-4', '') + ' border-current'">{{ getCategoryLabel(backup.category) }}</span>
                        <span class="text-xs font-bold text-gray-700 truncate">{{ backup.title }}</span>
                      </div>
                      <div class="text-[9px] text-gray-400 truncate">{{ backup.location }}</div>
                    </div>
                    <div class="flex gap-1 shrink-0">
                      <button @click.stop="editBackup(backup, bIdx)" class="w-6 h-6 rounded bg-white border border-gray-200 text-gray-400 flex items-center justify-center hover:bg-jp-dark hover:text-white transition-colors" title="編輯備案">
                        <font-awesome-icon icon="fa-solid fa-pen" class="text-[10px]" />
                      </button>
                      <button @click.stop="promoteBackup(bIdx)" class="w-6 h-6 rounded bg-white border border-gray-200 text-jp-mustard flex items-center justify-center hover:bg-jp-mustard hover:text-white transition-colors" title="加入行程">
                        <font-awesome-icon icon="fa-solid fa-arrow-up" class="text-[10px]" />
                      </button>
                      <button @click.stop="deleteBackup(bIdx)" class="w-6 h-6 rounded bg-white border border-gray-200 text-gray-300 flex items-center justify-center hover:bg-red-50 hover:text-red-400 transition-colors">
                        <font-awesome-icon icon="fa-solid fa-trash" class="text-[10px]" />
                      </button>
                    </div>
                  </div>
                  <div v-if="!store.backups || store.backups.length === 0" class="text-center py-4 text-[10px] text-gray-300 border border-dashed border-gray-100 rounded-lg">尚未設定備案</div>
                </div>
                <button v-if="store.canEditTrip" type="button" class="mt-2 w-full min-h-11 rounded-lg border border-dashed border-gray-300 text-xs font-bold text-gray-600" data-test="backup-import-list" @click.stop="openListImport"><font-awesome-icon icon="fa-solid fa-map-location-dot" class="mr-1.5" />匯入 Google 地圖清單</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    </template>
    <!-- 模態視窗 (Modals) -->
    <EditEventModal 
      :isOpen="editModalOpen"
      :initialData="editingItem"
      :isBackup="isAddingBackup"
      :isAdding="isAdding"
      :scrollToTransport="scrollToTransport"
      :dayIndex="currentDayIndex"
      :insertIndex="insertAtIndex > 0 ? insertAtIndex : undefined"
      @close="closeEditModal"
      @save="saveEdit"
      @delete="deleteEvent"
      @move-to-backup="moveToBackup"
    />

    <TripCheckModal :isOpen="checkOpen" :initialTab="checkTab" @close="closeCheck" @go="goToIssue" />
    <OrderModal />
    <DayAiModal :isOpen="dayAiOpen" :dayIndex="currentDayIndex" @close="dayAiOpen = false" @more="openFullFill" />
    <TripWizardModal fill :isOpen="aiFillOpen" @close="aiFillOpen = false" />
    <KindSheet :isOpen="kindsOpen" @close="kindsOpen = false" @go="(d, id) => { kindsOpen = false; goToIssue(d, id) }" />
    <BookingsModal :isOpen="bookingsOpen" :initialFilter="bookingsFilter" @close="bookingsOpen = false" @go="goToBooking" />

    <InsertSelectionModal
      :isOpen="insertModalOpen"
      :backups="store.backups"
      @close="insertModalOpen = false"
      @new-event="handleInsertNew"
      @from-backup="handleInsertFromBackup"
    />

    <GuideModal
      :key="guideUpdateCount"
      :isOpen="guideModalOpen"
      :guide="activeGuide"
      @close="guideModalOpen = false"
      @save="handleGuideSave"
    />

    <ExpenseModal
      :isOpen="expenseModalOpen"
      :initialData="editingExpense"
      @close="expenseModalOpen = false"
      @save="saveExpense"
    />

    <TransportModal
      :isOpen="!!activeTransport"
      :transportData="activeTransport"
      @close="activeTransport = null"
      @edit="handleTransportEdit"
    />

    <DiscountModal
      :isOpen="!!activeDiscountItem"
      :discounts="activeDiscountItem?.discounts"
      @close="activeDiscountItem = null"
    />

    <ConfirmModal
      :isOpen="confirmModalOpen"
      :title="confirmTitle"
      :message="confirmMessage"
      :showCancel="showCancel"
      @close="confirmModalOpen = false"
      @confirm="handleConfirmAction"
    />

  </div>
</template>

<script setup lang="ts">
import { displayPrefs } from '../services/displayPrefs'
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import { useAiAvailable } from '../composables/useAiAvailable'
import { formatTime, addMinutes, diffMinutes, parseTime, stringifyTime } from '../utils/time.ts'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers, replaceBaseLayers } from '../utils/mapTiles'
import { escapeHtml } from '../utils/escapeHtml'
import { useNotificationStore } from '../stores/notification'

const isFooterExpanded = ref(false)
import { storeToRefs } from 'pinia'
// @ts-ignore
import Sortable from 'sortablejs'
import DateSelector from '../components/DateSelector.vue'
import EventCard from '../components/EventCard.vue'
import TransportConnector from '../components/TransportConnector.vue'
import { drawLegLines } from '../utils/legLines'
import { addMetroLayer, type MetroLayer } from '../utils/metroLayer'
import EditEventModal from '../components/EditEventModal.vue'
import InsertSelectionModal from '../components/InsertSelectionModal.vue'
import TripCheckModal from '../components/TripCheckModal.vue'
import BookingsModal from '../components/BookingsModal.vue'
import KindSheet from '../components/kind/KindSheet.vue'
import { listBookings, type BookingFilter } from '../utils/booking'
import { localChecks } from '../services/tripCheck'
import { dislikedFor } from '../services/experience'
import { dislikedChecks } from '../utils/experience'
import GuideModal from '../components/GuideModal.vue'
import ExpenseModal from '../components/ExpenseModal.vue'
import TransportModal from '../components/TransportModal.vue'
import DiscountModal from '../components/DiscountModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import ItineraryThreePane from '../components/tablet/ItineraryThreePane.vue'
import { openListImport } from '../composables/useListImport'
import ItineraryMapSheet from '../components/tablet/ItineraryMapSheet.vue'
import TripWizardModal from '../components/TripWizardModal.vue'
import DayAiModal from '../components/DayAiModal.vue'
import OrderBar from '../components/order/OrderBar.vue'
import OrderModal from '../components/order/OrderModal.vue'
import EmptyDayScene from '../components/mascot/EmptyDayScene.vue'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useConfirmModal } from '../composables/useConfirmModal'
import { useRoute, useRouter } from 'vue-router'
import { tripPhase } from '../utils/today'
import type { Event, Expense, Transport } from '../stores/trip.ts'

const store = useTripStore()
const aiAvailable = useAiAvailable()
const notificationStore = useNotificationStore()
const { days, attractionGuides } = storeToRefs(store)

const currentDayIndex = ref(0)
const route = useRoute()
/** 空白的天按「用 AI 生成行程」：一個畫面排好這一天；想一次補多天再開完整規劃（只補空白的天） */
const dayAiOpen = ref(false)
const aiFillOpen = ref(false)
const openAiFill = () => {
  if (!store.guardEdit()) return
  dayAiOpen.value = true
}
const openFullFill = () => {
  dayAiOpen.value = false
  aiFillOpen.value = true
}
const router = useRouter()
// iPad／桌面版目前選取的行程（手機版不使用）
const selectedEventIndex = ref(0)
const { mode: layoutMode, isPhone } = useLayoutMode()

// --- iPad／桌面版專用 ---
/** dailyTotal／totalEstimatedCost 已經是預設幣別的金額；匯率都是「1 日圓 = ? 該幣別」，換台幣要先除回日圓 */
const toTwd = (n: number) => Math.round(n / (store.currentCurrency.rate || 1) * (store.currencies.TWD?.rate || 0.22))
const costSummary = computed(() => {
  const fmt = (n: number) => `${store.currentCurrency.symbol}${Math.round(n).toLocaleString()}`
  const twd = (n: number) => `NT$ ${toTwd(n).toLocaleString()}`
  const showTwd = store.settings.currency !== 'TWD'
  return {
    day: fmt(dailyTotal.value),
    total: fmt(totalEstimatedCost.value),
    dayTwd: showTwd ? twd(dailyTotal.value) : undefined,
    totalTwd: showTwd ? twd(totalEstimatedCost.value) : undefined
  }
})
const handleTabletReorder = (oldIndex: number, newIndex: number) => {
  const moved = currentDay.value.events[oldIndex]
  handleDragEnd({ oldIndex, newIndex })
  selectedEventIndex.value = Math.max(0, currentDay.value.events.indexOf(moved))
}
const confirmTabletDeleteDay = (index: number) => {
  const count = days.value[index]?.events?.length || 0
  const msg = count > 0 ? `確定要刪除 Day ${index + 1} 嗎？該天的 ${count} 個行程將會移至備案。` : `確定要刪除 Day ${index + 1} 嗎？`
  openConfirmModal('刪除這一天', msg, () => {
    store.removeDay(index)
    selectDay(0)
  })
}
const eventsList = ref<HTMLElement | null>(null)
const isDragging = ref(false)
let sortableInstance: Sortable | null = null

const currentDay = computed(() => days.value[currentDayIndex.value] || { events: [] })
const totalEstimatedCost = computed(() => {
  const globalRate = store.currentCurrency.rate
  return store.days.reduce((total: number, day: any) => {
    return total + (day.events || []).reduce((sum: number, item: Event) => {
      const cost = item.cost || 0
      const itemRate = store.currencies[item.currency || 'JPY']?.rate || 1
      return sum + (cost / itemRate * globalRate)
    }, 0)
  }, 0)
})
const dailyTotal = computed(() => {
  const globalRate = store.currentCurrency.rate
  return (currentDay.value.events || []).reduce((sum: number, item: Event) => {
    const cost = item.cost || 0
    const itemRate = store.currencies[item.currency || 'JPY']?.rate || 1
    return sum + (cost / itemRate * globalRate)
  }, 0)
})

const checkoutHotel = computed(() => {
  if (!store.startDate) return null
  
  // Robust date calculation (Timezone independent)
  // Parse YYYY-MM-DD manually to avoid local timezone shifts
  const [y, m, d] = store.startDate.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + currentDayIndex.value))
  const currentStr = date.toISOString().split('T')[0]
  
  // Find stay event where endDate matches current date
  for (const day of store.days) {
    for (const event of day.events) {
      if (event.category === 'stay' && event.stayInfo && event.stayInfo.endDate === currentStr) {
        return event
      }
    }
  }
  return null
})
// 模態視窗狀態 (Modal States)
const editModalOpen = ref(false)
const insertModalOpen = ref(false)
const guideModalOpen = ref(false)
const expenseModalOpen = ref(false)
const editingItem = ref<Event | null>(null)
const editingExpense = ref<Expense | null>(null)
const editingIndex = ref(-1)
const isAddingBackup = ref(false)
const isAdding = ref(false)
const insertAtIndex = ref(-1)
const promotedBackupIdx = ref(-1)
const activeGuide = ref<any>(null)
const activeTransport = ref<{ transports: Transport[], time: string, currency?: string } | null>(null)
const activeTransportIndex = ref(-1)
const activeTransportItem = ref<Event | null>(null)
const activeDiscountItem = ref<Event | null>(null)
const scrollToTransport = ref(false)

// Map Logic
const viewMode = ref<'list' | 'map'>('list')
const mapContainer = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let markers: L.Marker[] = []
let legLayer: L.LayerGroup | null = null
let cancelLegs = () => {}
let metro: MetroLayer | null = null
let baseLayers: L.Layer[] = []

const initMap = () => {
  if (!mapContainer.value) return
  if (map) return // Already initialized

  // Default to Fukuoka
  map = L.map(mapContainer.value).setView([33.5902, 130.4207], 13)
  
  baseLayers = addBaseLayers(map, displayPrefs.mapStyle)
  metro = addMetroLayer(map)
  
  updateMap()
}

const updateMap = () => {
  if (!map) return
  
  // Clear existing
  markers.forEach(m => map!.removeLayer(m))
  markers = []
  cancelLegs()
  if (legLayer) map.removeLayer(legLayer)
  legLayer = null
  metro?.dim(false)
  
  const currentDay = days.value[currentDayIndex.value]
  if (!currentDay || !currentDay.events) return
  
  const latlngs: L.LatLngExpression[] = []
  
  currentDay.events.forEach((event, idx) => {
    if (event.lat && event.lng) {
      const latlng: L.LatLngExpression = [event.lat, event.lng]
      latlngs.push(latlng)
      
      const iconHtml = `<div class="custom-pin text-jp-dark font-bold text-xs">${idx + 1}</div>`
      const icon = L.divIcon({
        className: 'custom-pin-container',
        html: iconHtml,
        iconSize: [30, 30],
        iconAnchor: [15, 30]
      })
      
      const marker = L.marker(latlng, { icon }).addTo(map!)
        .bindPopup(`<b>${escapeHtml(event.time)} ${escapeHtml(event.title)}</b><br>${escapeHtml(event.location)}`)
      
      markers.push(marker)
    }
  })
  
  if (latlngs.length > 0) {
    legLayer = L.layerGroup().addTo(map)
    cancelLegs = drawLegLines(legLayer, currentDay.events, '#C08F00', () => metro?.dim(true))
    map.fitBounds(L.latLngBounds(latlngs).pad(0.2))
  }
}

const setViewMode = (mode: 'list' | 'map') => {
  viewMode.value = mode
  if (mode === 'map') {
    nextTick(() => {
      if (!map) {
        initMap()
      } else {
        map.invalidateSize()
        updateMap()
      }
    })
  }
}

// 確認視窗狀態 - 使用共用 composable
const {
  isOpen: confirmModalOpen,
  title: confirmTitle,
  message: confirmMessage,
  showCancel,
  openAlert,
  open: openConfirmModal,
  confirm: handleConfirmAction
} = useConfirmModal()

const handleDragEnd = (evt: any) => {
  isDragging.value = false
  if (!store.canEditTrip) return
  const { oldIndex, newIndex } = evt
  
  console.log(`Drag End: ${oldIndex} -> ${newIndex}`)

  // Capture the time of the first event before modification
  // This helps if we are moving something to the top, we want it to start at the original start time.
  const originalFirstTime = currentDay.value.events.length > 0 ? currentDay.value.events[0].time : '09:00'

  // 1. Move the item in the array
  const item = currentDay.value.events.splice(oldIndex, 1)[0]
  currentDay.value.events.splice(newIndex, 0, item)
  
  // 2. Adjust times starting from the earliest affected position
  const events = currentDay.value.events
  const startIndex = Math.min(oldIndex, newIndex)
  
  console.log(`Ripple starting from index ${startIndex}`)

  // Iterate from the start index to the end of the list
  for (let i = startIndex; i < events.length; i++) {
    const current = events[i]
    let targetStartTime = current.time
    
    if (i === 0) {
      // If it's the first item, set it to the original first item's time
      // This ensures if we drag something to the top, it takes the "Start of Day" slot.
      targetStartTime = originalFirstTime
    } else {
      const prev = events[i - 1]
      // Default duration 60 mins if no endTime
      const prevStart = parseTime(prev.time)
      let prevEnd = parseTime(prev.endTime || '')
      
      // If no end time or end time is invalid (less than start), assume 60 mins
      if (!prev.endTime || prevEnd < prevStart) {
         prevEnd = prevStart + 60
      }
      
      targetStartTime = stringifyTime(prevEnd)
    }
    
    // Calculate shift needed
    const shift = diffMinutes(current.time, targetStartTime)
    
    if (shift !== 0) {
      console.log(`Adjusting item ${i} (${current.title}): ${current.time} -> ${targetStartTime} (Shift: ${shift}m)`)
      
      const oldTime = current.time
      const oldEndTime = current.endTime
      
      current.time = targetStartTime
      
      // Maintain duration
      if (oldEndTime) {
        const duration = diffMinutes(oldTime, oldEndTime)
        // Ensure duration is positive
        if (duration > 0) {
            current.endTime = addMinutes(current.time, duration)
        } else {
            // Fallback if duration calculation failed
            current.endTime = addMinutes(current.time, 60)
        }
      } else {
        // If no end time, we don't set one, but the next iteration will assume 60m duration
      }
      
      // Adjust Transport if exists
      if (current.transports) {
        current.transports.forEach(t => {
            if (t.dep) t.dep = addMinutes(t.dep, shift)
            if (t.arr) t.arr = addMinutes(t.arr, shift)
            
            if (t.schedules) {
              t.schedules.forEach((s: any) => {
                if (s.dep) s.dep = addMinutes(s.dep, shift)
                if (s.arr) s.arr = addMinutes(s.arr, shift)
              })
            }
        })
      }
    }
  }

  store.validateConflicts(currentDayIndex.value)
  store.saveData()
}

/**
 * 初始化 SortableJS 拖曳排序功能
 * (Initialize SortableJS)
 */
const initSortable = () => {
  if (eventsList.value) {
    if (sortableInstance) sortableInstance.destroy()
    // @ts-ignore
    sortableInstance = new Sortable(eventsList.value, {
      animation: 150,
      handle: '.drag-handle',
      delay: 100,
      delayOnTouchOnly: true,
      onStart: () => { store.guardEdit(); isDragging.value = true },
      onMove: () => store.canEditTrip,
      onEnd: handleDragEnd
    })
  }
}

// 行程體檢
const checkOpen = ref(false)
const checkTab = ref<'issues' | 'savings'>('issues')
const closeCheck = () => {
  checkOpen.value = false
  checkTab.value = 'issues'
}
// 今天頁的周遊券任務、精靈建立完會帶 ?savings=1 過來，直接開「省錢」
watch(() => route.query.savings, v => {
  if (!v) return
  checkTab.value = 'savings'
  checkOpen.value = true
  router.replace({ query: {} })
}, { immediate: true })
/** 這趟有哪些地點類型（點行程上的類型圖示打開） */
const kindsOpen = ref(false)
const checkWarnCount = computed(() => [...localChecks(store.days), ...dislikedChecks(store.days, dislikedFor({ id: store.id || '', title: store.title, startDate: store.startDate }))].filter(i => i.level === 'warn').length)
// 預訂總表（今天頁的「還有 N 筆待訂」會帶 ?bookings=todo 過來）
const bookingsOpen = ref(false)
const bookingsFilter = ref<BookingFilter>('all')
const bookingTodoCount = computed(() => listBookings(store.days, store.startDate).filter(i => i.booking.status === 'todo').length)
const goToBooking = (dayIndex: number, eventId?: string) => {
  bookingsOpen.value = false
  goToIssue(dayIndex, eventId)
}
if (route.query.bookings) {
  bookingsFilter.value = route.query.bookings === 'todo' || route.query.bookings === 'cancel' ? route.query.bookings : 'all'
  bookingsOpen.value = true
  router.replace({ query: {} })
}

const goToIssue = (dayIndex: number, eventId?: string) => {
  selectDay(dayIndex)
  const i = eventId ? (store.days[dayIndex]?.events || []).findIndex(e => e.id === eventId) : -1
  if (i >= 0) nextTick(() => { selectedEventIndex.value = i })
}

const selectDay = (index: number) => {
  currentDayIndex.value = index
  selectedEventIndex.value = 0
  nextTick(() => {
    initSortable()
    if (viewMode.value === 'map') {
      updateMap()
    }
  })
}


onMounted(() => {
  store.loadData()
  // 從「今天」點進來帶 ?day=N；旅途中直接打開時跳到今天那一天
  const q = Number(route.query.day)
  const phase = tripPhase(store.startDate, store.days.length, new Date())
  if (Number.isInteger(q) && q >= 0 && q < store.days.length) currentDayIndex.value = q
  else if (phase.phase === 'during') currentDayIndex.value = phase.dayIndex
  nextTick(() => initMap())
})

// 已經在這一頁時網址換了 ?day=N（導覽會用到），也跟著翻過去
watch(() => route.query.day, d => {
  const n = Number(d)
  if (d !== undefined && d !== null && store.days[n]) currentDayIndex.value = n
})

onUnmounted(() => {
  store.setHeaderCollapsed(false)
})

watch(() => displayPrefs.mapStyle, (style) => {
  if (map) baseLayers = replaceBaseLayers(map, baseLayers, style)
})

watch(currentDayIndex, () => {
  nextTick(() => initSortable())
})

// 從 iPad／桌面切回手機寬度時，手機版的拖曳排序需要重新綁定
watch(isPhone, (phone) => {
  if (phone) nextTick(() => initSortable())
})

// 行程被刪除後，避免選取索引超出範圍
watch(() => currentDay.value.events?.length || 0, (len) => {
  if (selectedEventIndex.value >= len) selectedEventIndex.value = Math.max(0, len - 1)
})

// Watch for conflicts and notify
watch(
  [() => store.eventConflictIds.length, () => store.transportConflictIds.length], 
  ([newE, newT], oldValues) => {
    // Safely handle oldValues which can be undefined on first immediate run
    const safeOldVals = oldValues || [0, 0]
    const preE = safeOldVals[0] || 0
    const preT = safeOldVals[1] || 0
    
    const hasConflict = newE > 0 || newT > 0
    const hadConflict = preE > 0 || preT > 0
    
    // Notify if we have conflicts and (it's new OR it's the first immediate check)
    if (hasConflict && !hadConflict) {
      notificationStore.add('偵測到行程時間衝突，請檢查紅框標示的項目。', 'warning')
    }
  }, 
  { immediate: true }
)

// --- 模態視窗邏輯 (Modal Logic) ---

const closeEditModal = () => {
  editModalOpen.value = false
  editingItem.value = null
  editingIndex.value = -1
  scrollToTransport.value = false
}

/**
 * 開啟編輯視窗
 * @param {Object} item - 要編輯的行程物件
 * @param {Number} idx - 行程索引
 */
const openEditModal = (item: Event, idx: number, scroll: boolean = false) => {
  console.log('openEditModal called', item, idx)
  editingItem.value = item
  editingIndex.value = idx
  isAddingBackup.value = false
  isAdding.value = false
  scrollToTransport.value = scroll
  editModalOpen.value = true
}

/**
 * 開啟新增視窗
 * @param {Boolean} backup - 是否為新增備案
 * @param {String} defaultTime - 預設時間
 */
const openAddModal = (backup = false, defaultTime = '') => {
  if (defaultTime) {
    // Create a partial event with the default time
    editingItem.value = { time: defaultTime } as Event
  } else {
    editingItem.value = null
  }
  editingIndex.value = -1
  isAddingBackup.value = backup
  isAdding.value = true
  editModalOpen.value = true
}

/**
 * 開啟插入選擇視窗
 * @param {Number} idx - 插入位置索引
 */
const openInsertModal = (idx: number) => {
  insertAtIndex.value = idx + 1
  insertModalOpen.value = true
}

const handleInsertNew = () => {
  insertModalOpen.value = false
  
  // Calculate default time based on previous event
  let defaultTime = ''
  if (insertAtIndex.value > 0) {
    const prevEvent = currentDay.value.events[insertAtIndex.value - 1]
    if (prevEvent) {
      defaultTime = prevEvent.endTime || prevEvent.time
    }
  }
  
  openAddModal(false, defaultTime)
}

const handleInsertFromBackup = (idx: number) => {
  insertModalOpen.value = false
  promotedBackupIdx.value = idx
  const backup = store.backups[idx]
  
  // Clone backup to avoid direct mutation until saved
  const newItem = { ...backup }
  
  // Calculate default time based on previous event
  if (insertAtIndex.value > 0) {
    const prevEvent = currentDay.value.events[insertAtIndex.value - 1]
    if (prevEvent) {
      newItem.time = prevEvent.endTime || prevEvent.time
    }
  }

  editingItem.value = newItem
  editingIndex.value = -1
  isAddingBackup.value = false
  isAdding.value = true 
  editModalOpen.value = true
}

/**
 * 儲存編輯後的行程
 * @param {Object} data - 編輯後的資料
 */
const saveEdit = (data: Event) => {
  const newItem = { ...data }
  
  if (isAdding.value) {
    if (isAddingBackup.value) {
      // 新增備案 - 使用封裝的 action
      store.addBackup(newItem)
    } else {
      // 新增事件 - 處理從備案升級的情況
      if (promotedBackupIdx.value !== -1) {
        // 使用 promoteBackupToEvent 一次完成升級
        store.promoteBackupToEvent(promotedBackupIdx.value, currentDayIndex.value, newItem)
        promotedBackupIdx.value = -1
      } else {
        // 一般新增事件
        const insertIdx = insertAtIndex.value !== -1 ? insertAtIndex.value : undefined
        store.insertEvent(currentDayIndex.value, newItem, insertIdx)
        insertAtIndex.value = -1
      }
    }
  } else {
    // 編輯現有項目
    if (isAddingBackup.value) {
      // 編輯備案 - 使用封裝的 action
      if (editingIndex.value !== -1) {
        store.updateBackup(editingIndex.value, newItem)
      }
    } else {
      // 編輯事件 - 使用現有的 updateEvent action
      if (editingIndex.value !== -1 && editingItem.value?.id) {
        store.updateEvent(currentDayIndex.value, editingItem.value.id, newItem)
      }
    }
  }

  editModalOpen.value = false
}

/**
 * 刪除行程
 */
const deleteEvent = () => {
  const title = isAddingBackup.value ? '刪除備案' : '刪除行程'
  const msg = isAddingBackup.value ? '確定要刪除此備案嗎？' : '確定要刪除此行程嗎？'

  openConfirmModal(title, msg, () => {
    editModalOpen.value = false
    
    if (isAddingBackup.value) {
      // 刪除備案 - 使用封裝的 action
      if (editingIndex.value !== -1) {
        store.removeBackup(editingIndex.value)
      }
    } else {
      // 刪除事件 - 使用封裝的 action
      if (editingItem.value?.id) {
        store.removeEvent(currentDayIndex.value, editingItem.value.id)
      }
    }
  })
}

/**
 * 將行程移至備案
 */
const moveToBackup = () => {
  if (editingItem.value?.id && !isAddingBackup.value) {
    // 使用封裝的 action 移動事件到備案
    store.moveEventToBackup(currentDayIndex.value, editingItem.value.id)
    editModalOpen.value = false
  }
}

const promoteBackup = (idx: number) => {
  promotedBackupIdx.value = idx
  const backup = store.backups[idx]
  
  // Open edit modal to allow user to set time and review details
  const newItem = { ...backup } // Clone to avoid direct mutation
  
  // Calculate default time based on the last event of the day
  const events = currentDay.value.events
  if (events && events.length > 0) {
    const lastEvent = events[events.length - 1]
    newItem.time = lastEvent.endTime || lastEvent.time
  }

  editingItem.value = newItem
  editingIndex.value = -1 // Treating as new event for the day
  isAddingBackup.value = false
  isAdding.value = true
  editModalOpen.value = true
}

const editBackup = (item: Event, idx: number) => {
  editingItem.value = item
  editingIndex.value = idx
  isAddingBackup.value = true
  isAdding.value = false
  editModalOpen.value = true
}

const deleteBackup = (idx: number) => {
  openConfirmModal('刪除備案', '確定要刪除此備案嗎？', () => {
    // 使用封裝的 action
    store.removeBackup(idx)
  })
}

// 導覽邏輯 (Guide Logic)
const getGuideKey = (item: Event) => {
    if (!item) return null;
    if (item.linkedGuide && attractionGuides.value[item.linkedGuide]) {
        return item.linkedGuide;
    }
    const title = item.title;
    if (!title) return null;
    for (const key of Object.keys(attractionGuides.value)) {
        if (title.includes(key)) {
            return key;
        }
    }
    return null;
}

const openGuide = (item: Event | string) => {
  let key
  if (typeof item === 'string') {
    key = item
  } else {
    key = getGuideKey(item)
  }

  if (key && attractionGuides.value[key]) {
    activeGuide.value = {
      title: key,
      data: attractionGuides.value[key]
    }
    guideModalOpen.value = true
  }
}

const openExpense = (item: Event) => {
  if (!store.guardExpense()) return
  // 預填支出視窗資料 (Pre-fill expense modal)
  const expenseData = {
    title: item.title,
    amount: item.cost || null,
    category: item.category,
    payer: store.travelers[0],
    splitMethod: 'average',
    involved: [...store.travelers],
    customShares: {} as Record<string, number>,
    date: currentDay.value.dateStr.split(' ')[0],
    currency: item.currency || store.settings.currency
  }
  store.travelers.forEach(t => expenseData.customShares[t] = 0)
  
  // 我們需要將此傳遞給 ExpenseModal，但 ExpenseModal 通常在 AccountingView 中。
  // 不過，我們可以將 ExpenseModal 添加到 ItineraryView 或使用全域 store 狀態來控制模態視窗。
  // 為了簡單起見，我們將 ExpenseModal 也添加到 ItineraryView 中。
  editingExpense.value = expenseData as Expense
  editingIndex.value = -1 // New expense
  expenseModalOpen.value = true
}



// ...

const openTransport = (item: Event, idx: number) => {
  const t = item.transports || []
  if (t.length === 0) return
  activeTransport.value = {
    transports: t,
    time: item.time,
    currency: item.currency
  }
  activeTransportIndex.value = idx
  activeTransportItem.value = item
}

const handleTransportEdit = () => {
  // 關閉交通模態視窗 (Close transport modal)
  activeTransport.value = null
  // 為該項目開啟編輯視窗 (Open edit modal for the item)
  if (activeTransportItem.value && activeTransportIndex.value !== -1) {
    openEditModal(activeTransportItem.value, activeTransportIndex.value)
  }
}

const openDiscount = (item: Event) => {
  if (item.discounts && item.discounts.length > 0) {
    activeDiscountItem.value = item
  }
}

const guideUpdateCount = ref(0)

const handleGuideSave = (title: string, data: any) => {
  if (title && data) {
    console.log('Saving guide:', title, data)
    // 使用封裝的 action 更新 Guide
    store.updateGuide(title, data)

    // Update Active Guide directly with new data
    if (activeGuide.value && activeGuide.value.title === title) {
      activeGuide.value = {
        title: title,
        data: data 
      }
      guideUpdateCount.value++
    }
  }
}

const saveExpense = (data: Expense) => {
  // 使用封裝的 action
  store.addExpenseRecord(data)
  expenseModalOpen.value = false
  openAlert('支出已新增')
}

// 輔助函式 (Helpers)
const getCategoryLabel = (cat: string) => {
  const found = store.categories.find(c => c.id === cat)
  return found ? found.name : '其他'
}
const getCategoryColor = (cat: string) => {
  const map: Record<string, string> = { flight: 'bg-blue-400', transport: 'bg-jp-accent-blue', stay: 'bg-purple-400', food: 'bg-orange-400', fun: 'bg-jp-mustard', shop: 'bg-pink-400' }
  return map[cat] || 'bg-gray-400'
}
// 觸控滑動邏輯 (Touch Swipe Logic)
const touchStartX = ref(0)
const touchStartY = ref(0)

const handleTouchStart = (e: TouchEvent) => {
  touchStartX.value = e.changedTouches[0].screenX
  touchStartY.value = e.changedTouches[0].screenY
}

const handleTouchEnd = (e: TouchEvent) => {
  const touchEndX = e.changedTouches[0].screenX
  const touchEndY = e.changedTouches[0].screenY
  
  handleSwipeGesture(touchStartX.value, touchStartY.value, touchEndX, touchEndY)
}

const handleSwipeGesture = (startX: number, startY: number, endX: number, endY: number) => {
  const diffX = endX - startX
  const diffY = endY - startY
  
  // 閾值設定 (Thresholds)
  const minSwipeDistance = 50 // 最小滑動距離
  const maxVerticalDistance = 30 // 最大垂直偏移 (避免誤觸捲動)

  if (Math.abs(diffX) > minSwipeDistance && Math.abs(diffY) < maxVerticalDistance) {
    if (diffX > 0) {
      // 向右滑 (Swipe Right) -> 上一天
      if (currentDayIndex.value > 0) {
        selectDay(currentDayIndex.value - 1)
      }
    } else {
      // 向左滑 (Swipe Left) -> 下一天
      if (currentDayIndex.value < days.value.length - 1) {
        selectDay(currentDayIndex.value + 1)
      }
    }
  }
}

</script>
<style>
/* Leaflet Custom Styles */
.custom-pin-container {
    background: transparent;
    border: none;
}
</style>
