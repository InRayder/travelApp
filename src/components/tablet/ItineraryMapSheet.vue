<template>
  <!-- iPad 直向：地圖鋪滿＋可拉高的底部抽屜（POC 方案 D） -->
  <div class="relative h-full overflow-hidden bg-[#ECEFE2] text-[#33312D]">
    <div class="absolute inset-0 z-0 isolate">
      <TripMap ref="mapRef" :events="events" :selected-index="selectedIndex" :fit-padding="[210, 90, 660, 50]" card-at="top" @select="i => emit('select-event', i)" />
    </div>

    <header class="absolute top-[max(16px,env(safe-area-inset-top))] left-5 right-5 z-10 rounded-[22px] bg-[#FDFCF6]/95 backdrop-blur shadow-[0_6px_20px_rgba(0,0,0,0.10)] px-4 py-3.5">
      <div class="flex items-center gap-2.5">
        <div class="flex-1 min-w-0">
          <div class="text-[13px] text-[#6E695F]">{{ days.length }} 天・預估 {{ tripTotal }}</div>
          <h1 data-tour="trip" class="text-[22px] font-black truncate">{{ store.title || '我的旅程' }}</h1>
        </div>
        <ScopeMark kind="all" />
        <button type="button" class="relative w-11 h-11 rounded-xl border border-[#DCD4BF] bg-white flex items-center justify-center" aria-label="預訂總表" data-test="open-bookings" @click="emit('bookings')">
          <font-awesome-icon icon="fa-solid fa-calendar-check" />
          <span v-if="bookingCount" class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E6B422] text-[#2E2C29] text-[11px] font-bold flex items-center justify-center">{{ bookingCount }}</span>
        </button>
        <button type="button" class="relative w-11 h-11 rounded-xl border border-[#DCD4BF] bg-white flex items-center justify-center" aria-label="行程體檢" data-tour="check" data-test="open-trip-check" @click="emit('check')">
          <font-awesome-icon icon="fa-solid fa-stethoscope" />
          <span v-if="checkCount" class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B4533A] text-white text-[11px] font-bold flex items-center justify-center">{{ checkCount }}</span>
        </button>
        <button type="button" class="w-11 h-11 rounded-xl bg-[#2E2C29] text-white flex items-center justify-center" aria-label="新增行程" data-tour="add" @click="emit('add')">
          <font-awesome-icon icon="fa-solid fa-plus" />
        </button>
      </div>
      <ScrollRow data-tour="days" wrap-class="mt-3" row-class="flex gap-2" :active-key="currentDayIndex" role="tablist" aria-label="選擇天數">
        <button
          v-for="(day, i) in days" :key="i" type="button" role="tab" :aria-selected="i === currentDayIndex"
          class="shrink-0 h-11 px-4 rounded-xl border text-sm whitespace-nowrap"
          :class="i === currentDayIndex ? 'bg-[#2E2C29] text-white border-[#2E2C29] font-bold' : 'bg-white border-[#E5DFCE]'"
          @click="emit('select-day', i)"
        >Day {{ i + 1 }}・{{ shortDate(day.dateStr) }}</button>
        <button type="button" class="shrink-0 w-11 h-11 rounded-xl border border-dashed border-[#C9BF9F] text-[#6E695F]" aria-label="新增一天" @click="store.addDay()">
          <font-awesome-icon icon="fa-solid fa-plus" />
        </button>
      </ScrollRow>
    </header>

    <div class="absolute right-5 top-[190px] z-10 flex flex-col gap-2.5">
      <button type="button" class="fab" aria-label="顯示全部地點" @click="mapRef?.fitAll()"><font-awesome-icon icon="fa-solid fa-expand" /></button>
      <button v-if="hasAi" type="button" class="fab !bg-[#E6B422]" aria-label="AI 助理" @click="store.isAiAssistantOpen = true"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /></button>
    </div>

    <section
      class="absolute left-0 right-0 bottom-0 z-20 bg-[#FDFCF6] rounded-t-[28px] shadow-[0_-8px_30px_rgba(0,0,0,0.12)] flex flex-col transition-[height] duration-300 ease-out"
      :style="{ height: sheetHeight }"
      aria-label="當日行程"
    >
      <button type="button" class="w-full pt-3 pb-1 shrink-0" :aria-label="`抽屜：${sheetLabels[sheet]}`" @click="cycleSheet">
        <span class="block w-12 h-[5px] rounded-full bg-[#D3CCB8] mx-auto"></span>
      </button>
      <div class="flex items-center gap-2.5 px-6 pt-1.5 pb-3 shrink-0">
        <div class="flex-1 min-w-0">
          <div class="text-[13px] text-[#6E695F]">Day {{ currentDayIndex + 1 }}・{{ currentDay.dateStr }}</div>
          <h2 class="text-xl font-black">{{ events.length }} 站・{{ dayTotal(events) }}</h2>
        </div>
        <button type="button" class="h-10 px-3.5 rounded-xl border border-[#E5DFCE] bg-white text-sm flex items-center gap-1.5" @click="cycleSheet">
          <font-awesome-icon :icon="sheet === 2 ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up'" />{{ sheetLabels[sheet] }}
        </button>
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto px-6 pb-[calc(110px+env(safe-area-inset-bottom))]">
        <div v-if="selected" class="flex flex-wrap items-center gap-3.5 rounded-[18px] bg-[#2E2C29] text-white px-4 py-3.5 mb-3.5">
          <span class="text-[28px] font-bold tabular-nums">{{ time(selected.time) }}</span>
          <span class="flex-1 min-w-[160px]">
            <span class="block text-[13px] text-[#E8D9A8] truncate">{{ categoryLabel(selected.category) }}・{{ selected.location }}・{{ costText(selected) }}</span>
            <span class="block text-[19px] font-bold truncate">{{ selected.title }}</span>
          </span>
          <KindChip v-if="kindOf(selected)" :kind="kindOf(selected)!" button @click="emit('kinds')" />
          <span class="flex gap-2">
            <a v-if="selectedLink" :href="webUrl(selected.link)" target="_blank" rel="noopener" class="dark-btn" :aria-label="selectedLink.label" :title="selectedLink.label" data-test="event-place-link"><font-awesome-icon :icon="selectedLink.icon" /></a>
            <a v-if="webUrl(selected.bookingLink)" :href="webUrl(selected.bookingLink)" target="_blank" rel="noopener" class="dark-btn" aria-label="訂房" title="訂房"><font-awesome-icon icon="fa-solid fa-calendar-check" /></a>
            <a v-if="webUrl(selected.ticketLink)" :href="webUrl(selected.ticketLink)" target="_blank" rel="noopener" class="dark-btn" aria-label="購票" title="購票"><font-awesome-icon icon="fa-solid fa-ticket" /></a>
            <button v-if="selected.id" type="button" class="dark-btn" :class="ticketsOf(selected.id).length ? 'is-on' : ''" :aria-label="ticketLabel(selected)" :title="ticketLabel(selected)" data-test="event-tickets" @click="openTickets(selected)"><font-awesome-icon icon="fa-solid fa-qrcode" /></button>
            <button type="button" class="dark-btn" aria-label="記帳" @click="emit('open-expense', selected)"><font-awesome-icon icon="fa-solid fa-calculator" /></button>
            <button v-if="selected.category === 'food'" type="button" class="dark-btn" aria-label="拍菜單翻譯" title="拍菜單翻譯" @click="openAiSnap('menu')"><font-awesome-icon icon="fa-solid fa-language" /></button>
            <button v-if="selected.category === 'food'" type="button" class="dark-btn" aria-label="飲食卡" title="飲食卡" data-test="event-food-card" @click="showCards.mode = 'diet'"><font-awesome-icon icon="fa-solid fa-utensils" /></button>
            <button v-if="guideKey(selected)" type="button" class="dark-btn" aria-label="攻略" @click="emit('open-guide', selected)"><font-awesome-icon icon="fa-solid fa-book-open" /></button>
            <button v-if="selected.discounts?.length" type="button" class="dark-btn" aria-label="優惠" @click="emit('open-discount', selected)"><font-awesome-icon icon="fa-solid fa-tags" /></button>
            <button type="button" class="dark-btn" aria-label="在後面插入" @click="emit('insert', selectedIndex)"><font-awesome-icon icon="fa-solid fa-plus" /></button>
            <button type="button" class="dark-btn" aria-label="編輯" @click="emit('edit', selected, selectedIndex)"><font-awesome-icon icon="fa-solid fa-pen" /></button>
            <a :href="mapLink(selected)" target="_blank" rel="noopener" class="h-11 px-4 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center gap-1.5">
              <font-awesome-icon icon="fa-solid fa-location-arrow" />導航
            </a>
          </span>
        </div>

        <div v-if="checkoutHotel" class="mb-3 flex items-center gap-3 rounded-2xl bg-[#F3EFFA] border border-[#E2D9F3] px-4 py-2.5 text-[#4B3A7A]">
          <font-awesome-icon icon="fa-solid fa-suitcase-rolling" />
          <span class="flex-1 min-w-0 text-sm"><b>今天退房 {{ time(checkoutHotel.stayInfo?.checkOut || '11:00') }}</b>・{{ checkoutHotel.title }}</span>
        </div>
        <TabletStayInfo v-if="selected?.category === 'stay' && selected.stayInfo" class="mb-3" :info="selected.stayInfo" />
        <TabletTransport v-if="selected && selectedIndex > 0" class="mb-3" :event="selected" :index="selectedIndex" @open="(e, i) => emit('open-transport', e, i)" @add="(e, i) => emit('edit', e, i, true)" />

        <OrderBar :dayIndex="currentDayIndex" class="mb-3" />
        <div ref="listEl" class="grid grid-cols-2 gap-2.5">
          <div
            v-for="(item, idx) in events" :key="item.id || idx"
            data-tour="event"
            class="sortable-item relative rounded-2xl bg-white border-2 transition-colors"
            :class="[idx === selectedIndex ? 'border-[#E6B422]' : 'border-[#EEE8D8] hover:border-[#E6D9A8]', conflictIds.includes(item.id || '') ? '!border-red-500' : '']"
          >
          <span class="drag-handle absolute top-1.5 right-1.5 w-10 h-10 flex items-center justify-center text-[#B5AE9C] cursor-grab touch-none" aria-label="拖曳排序" title="拖曳排序"><font-awesome-icon icon="fa-solid fa-grip-vertical" /></span>
          <button type="button" class="flex flex-col gap-1.5 w-full pl-4 pr-10 py-3.5 text-left" @click="emit('select-event', idx)">
            <span class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center" :style="{ background: categoryStyle(item.category).pin }">{{ idx + 1 }}</span>
              <span class="font-bold tabular-nums">{{ time(item.time) }}</span>
              <span class="text-xs font-bold px-2 py-0.5 rounded-full" :style="{ background: categoryStyle(item.category).tint, color: categoryStyle(item.category).color }">{{ categoryLabel(item.category) }}</span>
              <KindChip v-if="kindOf(item)" data-tour="kind" :kind="kindOf(item)!" />
            </span>
            <span class="font-bold truncate w-full">{{ item.title }}</span>
            <span class="text-[13px] text-[#6E695F] truncate w-full">{{ item.location }}</span>
          </button>
          <div v-if="item.transports?.length" class="px-3 pb-3">
            <TabletTransport compact :event="item" :index="idx" @open="(e, i) => emit('open-transport', e, i)" @add="(e, i) => emit('edit', e, i, true)" />
          </div>
          </div>
        </div>
        <div class="flex items-center gap-2.5 mt-2.5">
          <button type="button" class="flex-1 h-12 rounded-2xl border-2 border-dashed border-[#D8CFB4] text-[#55504A]" @click="emit('add')">＋ 加入這一天</button>
          <button v-if="days.length > 1" type="button" class="h-12 px-4 rounded-2xl border border-[#E5DFCE] bg-white text-sm text-[#8C877D] hover:text-red-500" @click="emit('delete-day', currentDayIndex)">
            <font-awesome-icon icon="fa-solid fa-trash" class="mr-1.5" />刪除 Day {{ currentDayIndex + 1 }}
          </button>
        </div>
        <TabletDayExtras
          class="mt-4"
          :backups="backups" :cost="cost" :openBackups="openBackups"
          @add="emit('add-backup')"
          @edit="(b, i) => emit('edit-backup', b, i)"
          @promote="i => emit('promote-backup', i)"
          @delete="i => emit('delete-backup', i)"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { webUrl } from '../../utils/discounts'
import ScrollRow from '../ScrollRow.vue'
import { ref, computed } from 'vue'
import type { Day, Event } from '../../stores/trip.ts'
import TripMap from './TripMap.vue'
import { showCards } from '../../composables/useShowCards'
import { openAiSnap } from '../../composables/useAiSnap'
import { openTickets, ticketLabel } from '../../composables/useTickets'
import { ticketsOf } from '../../services/tickets'
import { placeLink } from '../../utils/foodLink'
import { categoryStyle } from './categoryStyle'
import { kindOf } from '../../utils/placeKind'
import KindChip from '../kind/KindChip.vue'
import OrderBar from '../order/OrderBar.vue'
import { useTabletItinerary, type CostSummary } from './useTabletItinerary'
import TabletDayExtras from './TabletDayExtras.vue'
import TabletStayInfo from './TabletStayInfo.vue'
import TabletTransport from './TabletTransport.vue'
import { useSortableList } from './useSortableList'

const props = defineProps<{
  days: Day[]
  currentDayIndex: number
  selectedIndex: number
  conflictIds: string[]
  backups: Event[]
  openBackups?: number
  cost: CostSummary
  checkoutHotel: Event | null
  /** 行程體檢要處理的問題數 */
  checkCount?: number
  bookingCount?: number
}>()

const emit = defineEmits<{
  (e: 'select-day', index: number): void
  (e: 'select-event', index: number): void
  (e: 'add'): void
  (e: 'check'): void
  (e: 'bookings'): void
  (e: 'kinds'): void
  (e: 'edit', item: Event, index: number, scrollToTransport?: boolean): void
  (e: 'open-guide', item: Event): void
  (e: 'open-expense', item: Event): void
  (e: 'open-transport', item: Event, index: number): void
  (e: 'open-discount', item: Event): void
  (e: 'reorder', oldIndex: number, newIndex: number): void
  (e: 'insert', afterIndex: number): void
  (e: 'delete-day', index: number): void
  (e: 'add-backup'): void
  (e: 'edit-backup', item: Event, index: number): void
  (e: 'promote-backup', index: number): void
  (e: 'delete-backup', index: number): void
}>()

const { store, categoryLabel, time, costText, dayTotal, guideKey, mapLink, hasAi } = useTabletItinerary()

const mapRef = ref<InstanceType<typeof TripMap> | null>(null)
const currentDay = computed(() => props.days[props.currentDayIndex] || { dateStr: '', events: [] })
const events = computed(() => currentDay.value.events || [])
const selected = computed(() => events.value[props.selectedIndex] || null)
const selectedLink = computed(() => (selected.value ? placeLink(selected.value) : null))
const tripTotal = computed(() => dayTotal(props.days.flatMap(d => d.events || [])))
const listEl = ref<HTMLElement | null>(null)
useSortableList(listEl, () => [props.currentDayIndex, events.value.length], (o, n) => emit('reorder', o, n))
const shortDate = (s: string) => (s || '').split(' ')[0]

// 抽屜三段高度：收合／半開／全開
const sheet = ref<0 | 1 | 2>(1)
const sheetLabels = ['展開', '全螢幕', '收合'] as const
const sheetHeight = computed(() => ['300px', '52%', 'calc(100% - 200px)'][sheet.value])
const cycleSheet = () => { sheet.value = ((sheet.value + 1) % 3) as 0 | 1 | 2 }
</script>

<style scoped>
.fab {
  width: 52px; height: 52px; border-radius: 16px; background: rgba(255, 255, 255, .95);
  box-shadow: 0 4px 16px rgba(0, 0, 0, .12); display: flex; align-items: center; justify-content: center; font-size: 18px;
}
.dark-btn {
  width: 44px; height: 44px; border-radius: 12px; background: rgba(255, 255, 255, .12); color: #fff;
  display: flex; align-items: center; justify-content: center;
}
.dark-btn:hover { background: rgba(255, 255, 255, .2); }
.dark-btn.is-on { background: #F3D06B; color: #2E2C29; }
</style>
