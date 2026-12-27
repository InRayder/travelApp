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
    <!-- 手機：時間軸＋往下拉的地圖 -->
    <PhoneItinerary
      v-else
      :days="days"
      :currentDayIndex="currentDayIndex"
      :selectedIndex="selectedEventIndex"
      :conflictIds="store.eventConflictIds"
      :backups="store.backups"
      :cost="costSummary"
      :checkoutHotel="checkoutHotel"
      :checkCount="checkWarnCount"
      :bookingCount="bookingTodoCount"
      :focus="focusStop"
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
      @open-discount="openDiscount"
    />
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
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import { addMinutes, diffMinutes, parseTime, stringifyTime } from '../utils/time.ts'
import { useNotificationStore } from '../stores/notification'

import { storeToRefs } from 'pinia'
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
import ItineraryMapSheet from '../components/tablet/ItineraryMapSheet.vue'
import TripWizardModal from '../components/TripWizardModal.vue'
import DayAiModal from '../components/DayAiModal.vue'
import OrderModal from '../components/order/OrderModal.vue'
import PhoneItinerary from '../components/phone/PhoneItinerary.vue'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useConfirmModal } from '../composables/useConfirmModal'
import { useRoute, useRouter } from 'vue-router'
import { tripPhase } from '../utils/today'
import type { Event, Expense, Transport } from '../stores/trip.ts'

const store = useTripStore()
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
// 目前選取的行程（手機是地圖上那一站）
const selectedEventIndex = ref(0)
const { mode: layoutMode } = useLayoutMode()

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
  if (i < 0) return
  focusStop.value = { id: eventId!, n: (focusStop.value?.n || 0) + 1 }
  nextTick(() => { selectedEventIndex.value = i })
}
/** 手機要打開並捲到的那一站 */
const focusStop = ref<{ id: string; n: number } | null>(null)

const selectDay = (index: number) => {
  currentDayIndex.value = index
  selectedEventIndex.value = 0
}


onMounted(() => {
  store.loadData()
  // 從「今天」點進來帶 ?day=N；旅途中直接打開時跳到今天那一天
  const q = Number(route.query.day)
  const phase = tripPhase(store.startDate, store.days.length, new Date())
  if (Number.isInteger(q) && q >= 0 && q < store.days.length) currentDayIndex.value = q
  else if (phase.phase === 'during') currentDayIndex.value = phase.dayIndex
  openFromQuery()
})
/** 「找東西」「怎麼去」跳過來的 ?stop=（&edit=transport 直接改交通） */
function openFromQuery() {
  const { stop, edit } = route.query
  if (typeof stop !== 'string') return
  const d = store.days.findIndex(x => x.events.some(e => e.id === stop)), i = store.days[d]?.events.findIndex(e => e.id === stop) ?? -1
  void router.replace({ query: {} })
  if (i < 0) return
  goToIssue(d, stop)
  if (edit === 'transport') openEditModal(store.days[d].events[i], i, true)
}
watch(() => route.query.stop, openFromQuery)

// 已經在這一頁時網址換了 ?day=N（導覽會用到），也跟著翻過去
watch(() => route.query.day, d => {
  const n = Number(d)
  if (d !== undefined && d !== null && store.days[n]) currentDayIndex.value = n
})

onUnmounted(() => {
  store.setHeaderCollapsed(false)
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

</script>
