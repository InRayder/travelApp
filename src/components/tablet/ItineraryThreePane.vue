<template>
  <!-- iPad 橫向／桌面：時間軸欄＋大地圖＋浮動詳細卡（POC 方案 A；左側導覽列在 TabletNav） -->
  <div class="flex h-full min-h-0 bg-[#FDFCF6] text-[#33312D]">
    <section class="w-[400px] xl:w-[440px] shrink-0 flex flex-col min-h-0 border-r border-[#ECE6D6]" aria-label="行程列表">
      <header class="px-6 pt-[max(24px,env(safe-area-inset-top))] pb-3">
        <button type="button" class="block w-full text-left" aria-label="切換行程" data-tour="trip" @click="isTripSwitcherOpen = true">
          <span class="block text-[13px] text-[#6E695F]">{{ days.length }} 天・{{ eventCount }} 個行程・預估 {{ cost.total }}</span>
          <span class="flex items-center gap-2 text-[28px] leading-tight font-black tracking-tight"><span class="truncate">{{ store.title || '我的旅程' }}</span><font-awesome-icon icon="fa-solid fa-chevron-down" class="text-sm text-[#8C877D] shrink-0" /></span>
        </button>
        <ScopeMark kind="all" class="mt-2" />
        <ScrollRow data-tour="days" wrap-class="mt-4" row-class="flex gap-2" :active-key="currentDayIndex" role="tablist" aria-label="選擇天數">
          <button
            v-for="(day, i) in days" :key="i" type="button" role="tab" :aria-selected="i === currentDayIndex"
            class="shrink-0 w-[76px] h-14 rounded-[14px] border transition-colors"
            :class="i === currentDayIndex ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#E5DFCE] hover:border-[#E6B422]'"
            @click="emit('select-day', i)"
          >
            <span class="block text-xs opacity-80">Day {{ i + 1 }}</span>
            <span class="block text-[15px] font-bold truncate px-1">{{ shortDate(day.dateStr) }}</span>
          </button>
          <button type="button" class="shrink-0 w-14 h-14 rounded-[14px] border border-dashed border-[#C9BF9F] text-[#6E695F] hover:text-[#2E2C29]" aria-label="新增一天" @click="store.addDay()">
            <font-awesome-icon icon="fa-solid fa-plus" />
          </button>
        </ScrollRow>
      </header>

      <div class="flex items-center gap-2 px-6 pb-3">
        <h2 class="flex-1 min-w-0 text-[17px] font-bold truncate">{{ currentDay.dateStr }}<span class="font-normal text-[#6E695F] text-sm">・{{ events.length }} 站・{{ cost.day }}</span></h2>
        <button v-if="days.length > 1" type="button" class="w-9 h-9 rounded-lg text-[#8C877D] hover:text-red-500 hover:bg-[#F6F3EA]" :aria-label="`刪除 Day ${currentDayIndex + 1}`" :title="`刪除 Day ${currentDayIndex + 1}`" @click="emit('delete-day', currentDayIndex)">
          <font-awesome-icon icon="fa-solid fa-trash" />
        </button>
        <button type="button" class="relative w-9 h-9 shrink-0 rounded-full border border-[#DCD4BF] bg-white flex items-center justify-center hover:border-[#E6B422]" data-test="open-bookings" aria-label="預訂總表" title="預訂總表" @click="emit('bookings')">
          <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-sm" />
          <span v-if="bookingCount" class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E6B422] text-[#2E2C29] text-[11px] font-bold flex items-center justify-center">{{ bookingCount }}</span>
        </button>
        <button type="button" class="relative w-9 h-9 shrink-0 rounded-full border border-[#DCD4BF] bg-white flex items-center justify-center hover:border-[#E6B422]" data-tour="check" data-test="open-trip-check" aria-label="行程體檢" title="行程體檢" @click="emit('check')">
          <font-awesome-icon icon="fa-solid fa-stethoscope" class="text-sm" />
          <span v-if="checkCount" class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B4533A] text-white text-[11px] font-bold flex items-center justify-center">{{ checkCount }}</span>
        </button>
        <button type="button" class="h-9 px-3.5 rounded-full border border-[#DCD4BF] bg-white text-sm flex items-center gap-1.5 hover:border-[#E6B422]" data-tour="add" @click="emit('add')">
          <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />新增
        </button>
      </div>

      <div class="flex-1 overflow-y-auto px-6 pb-6">
        <div v-if="checkoutHotel" class="mb-3 flex items-center gap-3 rounded-2xl bg-[#F3EFFA] border border-[#E2D9F3] px-4 py-2.5 text-[#4B3A7A]">
          <font-awesome-icon icon="fa-solid fa-suitcase-rolling" />
          <span class="flex-1 min-w-0 text-sm truncate"><b>今天退房 {{ time(checkoutHotel.stayInfo?.checkOut || '11:00') }}</b>・{{ checkoutHotel.title }}</span>
        </div>

        <OrderBar :dayIndex="currentDayIndex" class="mb-3" />
        <div ref="listEl" class="flex flex-col gap-1.5">
          <div v-for="(item, idx) in events" :key="item.id || idx" class="sortable-item">
            <div v-if="item.transports?.length || idx > 0" class="ml-5 pl-4 border-l-2 border-dashed border-[#D7E3F0] py-1.5 mb-1.5">
              <TabletTransport :event="item" :index="idx" @open="(e, i) => emit('open-transport', e, i)" @add="(e, i) => emit('edit', e, i, true)" />
            </div>
            <div
              data-tour="event"
              class="relative rounded-2xl bg-white border-2 transition-all"
              :class="[idx === selectedIndex ? 'border-[#E6B422] shadow-[0_8px_20px_rgba(120,90,0,0.12)]' : 'border-[#F0EBDD] hover:border-[#E6D9A8]', conflictIds.includes(item.id || '') ? '!border-red-500' : '']"
            >
              <button type="button" class="grid grid-cols-[62px_minmax(0,1fr)] gap-3 items-start w-full pl-4 pr-11 py-3.5 text-left" @click="pick(idx)">
                <span class="text-xl font-bold tabular-nums leading-tight">{{ time(item.time) }}<span v-if="item.endTime" class="block text-xs font-normal text-[#8C877D]">{{ time(item.endTime) }}</span></span>
                <span class="flex flex-col gap-1 min-w-0">
                  <span class="flex items-center gap-2">
                    <span class="text-xs font-bold px-2 py-0.5 rounded-full" :style="chipStyle(item.category)">{{ categoryLabel(item.category) }}</span>
                    <KindChip v-if="kindOf(item)" data-tour="kind" :kind="kindOf(item)!" />
                    <span class="text-[13px] text-[#6E695F]">{{ costText(item) }}</span>
                    <span v-for="b in badgesOf(item)" :key="b.text" class="text-[11px] font-bold px-1.5 py-0.5 rounded truncate" :class="BADGE_TONE[b.tone]" data-test="booking-badge">{{ b.text }}</span>
                  </span>
                  <span class="text-base font-bold truncate">{{ item.title }}</span>
                  <span class="text-[13px] text-[#6E695F] truncate">{{ item.location }}</span>
                </span>
              </button>
              <span class="drag-handle absolute top-2 right-1.5 w-10 h-10 flex items-center justify-center text-[#B5AE9C] cursor-grab touch-none hover:text-[#8A6A06]" aria-label="拖曳排序" title="拖曳排序">
                <font-awesome-icon icon="fa-solid fa-grip-vertical" />
              </span>
            </div>
          </div>
        </div>

        <div v-if="!events.length" class="flex flex-col items-center gap-3 py-6 text-[#6E695F]">
          <EmptyDayScene :key="currentDayIndex" />
          <button type="button" class="h-11 px-6 rounded-full bg-[#2E2C29] text-white font-bold" @click="emit('add')">新增第一個行程</button>
          <button v-if="hasAi" type="button" class="h-11 px-6 rounded-full bg-[#E6B422] text-[#2E2C29] font-bold flex items-center gap-2" data-test="ai-fill-days" @click="emit('ai-fill')"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />用 AI 生成行程</button>
        </div>
        <button v-else type="button" class="mt-2.5 w-full h-11 rounded-xl border border-dashed border-[#C9BF9F] text-sm text-[#55504A] hover:bg-white" @click="emit('add')">＋ 加入這一天</button>

        <TabletDayExtras
          class="mt-5"
          :backups="backups" :cost="cost" :openBackups="openBackups"
          @add="emit('add-backup')"
          @edit="(b, i) => emit('edit-backup', b, i)"
          @promote="i => emit('promote-backup', i)"
          @delete="i => emit('delete-backup', i)"
        />
      </div>
    </section>

    <section class="relative flex-1 min-w-0 overflow-hidden bg-[#ECEFE2]" aria-label="地圖">
      <div class="absolute inset-0 z-0 isolate">
        <TripMap :events="events" :selected-index="selectedIndex" :fit-padding="[90, 60, 60, 460]" ref="mapRef" card-at="left" own-stop-card @leg="to => legOn = to !== null" @select="fromMap" />
      </div>

      <div class="absolute top-5 right-5 z-10 flex gap-2.5">
        <button v-if="hasAi" type="button" class="h-12 px-5 rounded-[14px] bg-[#E6B422] text-[#2E2C29] font-bold flex items-center gap-2 shadow-[0_4px_16px_rgba(0,0,0,0.10)]" @click="store.isAiAssistantOpen = true">
          <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />AI 助理
        </button>
      </div>

      <article v-if="selected && cardOpen && !legOn" class="absolute left-5 bottom-5 z-10 w-[400px] max-w-[calc(100%-40px)] max-h-[calc(100%-100px)] max-[1119px]:max-h-[55%] overflow-y-auto rounded-[20px] bg-white p-5 shadow-[0_10px_30px_rgba(0,0,0,0.14)] flex flex-col gap-3" aria-label="行程詳細">
        <button type="button" class="absolute top-3 right-3 w-10 h-10 rounded-full bg-[#F6F3EA] text-[#6E695F] hover:text-[#2E2C29] flex items-center justify-center" aria-label="關閉詳細資訊" title="關閉" @click="cardOpen = false; mapRef?.clearFocus()">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
        <div class="flex items-center gap-2 pr-12 text-[13px] text-[#6E695F]">
          <span class="text-xs font-bold px-2 py-0.5 rounded-full" :style="chipStyle(selected.category)">{{ categoryLabel(selected.category) }}</span>
          <KindChip v-if="kindOf(selected)" :kind="kindOf(selected)!" button @click="emit('kinds')" />
          Day {{ currentDayIndex + 1 }}・{{ time(selected.time) }}<template v-if="selected.endTime"> – {{ time(selected.endTime) }}</template>
        </div>
        <h3 class="text-[22px] leading-tight font-black">{{ selected.title }}</h3>
        <div class="text-sm text-[#55504A] flex items-center gap-1.5"><font-awesome-icon icon="fa-solid fa-location-dot" />{{ selected.location || '未設定地點' }}・{{ costText(selected) }}</div>
        <div v-if="conflictIds.includes(selected.id || '')" class="rounded-xl bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">
          <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mr-1.5" />和前後行程的時間或交通有衝突
        </div>
        <VoteStop :key="selected.id" :event="selected" />
        <TabletStayInfo v-if="selected.category === 'stay' && selected.stayInfo" :info="selected.stayInfo" />
        <div v-if="selected.booking" class="rounded-xl bg-[#FFFBEF] border border-[#E9DDB4] px-3 py-2.5 text-sm flex flex-col gap-1" data-test="booking-detail">
          <div class="flex flex-wrap items-center gap-1.5">
            <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-[#8A6A06]" />
            <span v-for="b in badgesOf(selected)" :key="b.text" class="text-xs font-bold px-1.5 py-0.5 rounded" :class="BADGE_TONE[b.tone]">{{ b.text }}</span>
          </div>
          <div v-if="selected.booking.code" class="font-mono">確認碼 {{ selected.booking.code }}</div>
          <div v-if="selected.booking.note" class="text-[#55504A]">{{ selected.booking.note }}</div>
        </div>
        <p v-if="selected.notes" class="text-sm leading-relaxed bg-[#FBF8EE] rounded-xl px-3 py-2.5 whitespace-pre-line">{{ selected.notes }}</p>

        <TabletTransport :event="selected" :index="selectedIndex" @open="(e, i) => emit('open-transport', e, i)" @add="(e, i) => emit('edit', e, i, true)" />
        <div v-if="events[selectedIndex + 1]" data-test="next-leg">
          <div class="mb-1.5 text-[13px] text-[#6E695F] truncate">往下一站：<b class="text-[#2E2C29]">{{ selectedIndex + 2 }}. {{ events[selectedIndex + 1].title }}</b></div>
          <TabletTransport compact :event="events[selectedIndex + 1]" :index="selectedIndex + 1" @open="(e, i) => emit('open-transport', e, i)" @add="(e, i) => emit('edit', e, i, true)" />
        </div>
        <!-- 窄的時候卡片比較矮，常用的四顆按鈕固定在卡片下緣 -->
        <div class="grid grid-cols-4 gap-2 max-[1119px]:sticky max-[1119px]:-bottom-5 max-[1119px]:pt-2 max-[1119px]:pb-4 max-[1119px]:bg-white">
          <a :href="mapLink(selected)" target="_blank" rel="noopener" class="act is-primary"><font-awesome-icon icon="fa-solid fa-location-arrow" />導航</a>
          <button type="button" class="act" :disabled="!guideKey(selected)" @click="emit('open-guide', selected)">攻略</button>
          <button type="button" class="act" @click="emit('open-expense', selected)">記帳</button>
          <button type="button" class="act" @click="emit('edit', selected, selectedIndex)">編輯</button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-if="selected.id" type="button" class="pill" :class="ticketsOf(selected.id).length ? 'is-on' : ''" data-test="event-tickets" @click="openTickets(selected)"><font-awesome-icon icon="fa-solid fa-qrcode" />{{ ticketLabel(selected) }}</button>
          <a v-if="selectedLink" :href="webUrl(selected.link)" target="_blank" rel="noopener" class="pill" data-test="event-place-link"><font-awesome-icon :icon="selectedLink.icon" />{{ selectedLink.label }}</a>
          <button type="button" class="pill" @click="emit('insert', selectedIndex)"><font-awesome-icon icon="fa-solid fa-plus" />在後面插入</button>
          <button v-if="selected.category === 'food'" type="button" class="pill" data-test="event-snap-menu" @click="openAiSnap('menu')"><font-awesome-icon icon="fa-solid fa-language" />拍菜單翻譯</button>
          <button v-if="selected.category === 'food'" type="button" class="pill" data-test="event-food-card" @click="showCards.mode = 'diet'"><font-awesome-icon icon="fa-solid fa-utensils" />飲食卡</button>
          <button v-if="selected.discounts?.length" type="button" class="pill" @click="emit('open-discount', selected)"><font-awesome-icon icon="fa-solid fa-tags" />優惠 {{ selected.discounts.length }}</button>
          <a v-if="webUrl(selected.bookingLink)" :href="webUrl(selected.bookingLink)" target="_blank" rel="noopener" class="pill"><font-awesome-icon icon="fa-solid fa-calendar-check" />訂房</a>
          <a v-if="webUrl(selected.ticketLink)" :href="webUrl(selected.ticketLink)" target="_blank" rel="noopener" class="pill"><font-awesome-icon icon="fa-solid fa-ticket" />購票</a>
        </div>
      </article>
    </section>
    <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { webUrl } from '../../utils/discounts'
import { BADGE_TONE, bookingBadges } from '../../utils/booking'
import { localIsoDate } from '../../utils/today'
import EmptyDayScene from '../mascot/EmptyDayScene.vue'
import ScrollRow from '../ScrollRow.vue'
import { ref, computed, watch } from 'vue'
import type { Day, Event } from '../../stores/trip.ts'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import VoteStop from '../pool/VoteStop.vue'
import TripMap from './TripMap.vue'
import TabletDayExtras from './TabletDayExtras.vue'
import TabletStayInfo from './TabletStayInfo.vue'
import TabletTransport from './TabletTransport.vue'
import { categoryStyle } from './categoryStyle'
import { useTabletItinerary, type CostSummary } from './useTabletItinerary'
import { useSortableList } from './useSortableList'
import { showCards } from '../../composables/useShowCards'
import { openAiSnap } from '../../composables/useAiSnap'
import { openTickets, ticketLabel } from '../../composables/useTickets'
import { ticketsOf } from '../../services/tickets'
import { placeLink } from '../../utils/foodLink'
import { kindOf } from '../../utils/placeKind'
import KindChip from '../kind/KindChip.vue'
import OrderBar from '../order/OrderBar.vue'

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
  (e: 'ai-fill'): void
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

const { store, categoryLabel, time, costText, guideKey, mapLink, hasAi } = useTabletItinerary()

const currentDay = computed(() => props.days[props.currentDayIndex] || { dateStr: '', events: [] })
const events = computed(() => currentDay.value.events || [])
const selected = computed(() => events.value[props.selectedIndex] || null)
// 預訂狀態標籤
const badgesOf = (e: Event) => bookingBadges(e.booking, localIsoDate(new Date()))
const selectedLink = computed(() => (selected.value ? placeLink(selected.value) : null))
const eventCount = computed(() => props.days.reduce((n, d) => n + (d.events?.length || 0), 0))
const chipStyle = (cat: string) => ({ background: categoryStyle(cat).tint, color: categoryStyle(cat).color })
const shortDate = (s: string) => (s || '').split(' ')[0]
const isTripSwitcherOpen = ref(false)

// 浮動詳細卡可關閉：按 X，或再點一次同一個行程／圖釘；點其他行程時重新打開
const cardOpen = ref(true)
/** 正在看地圖上的一段路，詳細卡先讓開 */
const legOn = ref(false)
const mapRef = ref<InstanceType<typeof TripMap> | null>(null)
const fromMap = (idx: number, on: boolean) => { cardOpen.value = on; emit('select-event', idx) }
const pick = (idx: number) => {
  if (legOn.value) { cardOpen.value = true; mapRef.value?.clearFocus() }
  else if (idx === props.selectedIndex) cardOpen.value = !cardOpen.value
  else cardOpen.value = true
  emit('select-event', idx)
}
watch(() => props.currentDayIndex, () => { cardOpen.value = true })

const listEl = ref<HTMLElement | null>(null)
useSortableList(listEl, () => [props.currentDayIndex, events.value.length], (o, n) => emit('reorder', o, n))
</script>

<style scoped>
.act {
  height: 44px; border-radius: 12px; border: 1px solid #E5DFCE; background: #fff; font-size: 14px;
  display: flex; align-items: center; justify-content: center; gap: 6px;
}
.act:hover:not(:disabled) { border-color: #E6B422; }
.act:disabled { opacity: .4; cursor: not-allowed; }
.act.is-primary { background: #2E2C29; color: #fff; border-color: #2E2C29; }
.pill {
  display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px;
  border-radius: 999px; border: 1px solid #E5DFCE; background: #fff; font-size: 13px;
}
.pill:hover { border-color: #E6B422; }
.pill.is-on { background: #2E2C29; border-color: #2E2C29; color: #F3D06B; font-weight: 700; }
</style>
