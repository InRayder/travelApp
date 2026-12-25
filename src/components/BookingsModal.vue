<template>
  <!-- 預訂總表：整趟標了已訂／待訂的站，依日期排 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="bookings">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div class="relative w-full sm:max-w-lg max-h-[90dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-calendar-check" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">預訂</h3>
            <p class="text-xs text-[#6E695F]" data-test="bookings-summary">{{ summaryText }}</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div v-if="items.length" class="px-5 pb-2 flex gap-2 shrink-0" role="radiogroup" aria-label="篩選">
          <button v-for="f in filters" :key="f.id" type="button" role="radio" :aria-checked="filter === f.id"
            class="h-8 px-3 rounded-full text-xs font-bold border"
            :class="filter === f.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
            :data-test="`bookings-filter-${f.id}`" @click="filter = f.id">{{ f.label }} {{ f.count }}</button>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-2 flex flex-col gap-2">
          <div v-if="!items.length && !tickets.list.length" class="py-8 text-center text-sm text-[#6E695F] flex flex-col items-center gap-2" data-test="bookings-empty">
            <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-3xl text-[#C9BF9F]" />
            <p>還沒有標預訂的行程。</p>
            <p class="text-xs">編輯住宿、機票、門票或餐廳時，在「預訂」選已訂或待訂，就會列在這裡。</p>
          </div>
          <p v-else-if="items.length && !shown.length" class="py-8 text-center text-sm text-[#6E695F]">{{ filter === 'todo' ? '都訂好了 🎉' : '7 天內沒有到期的免費取消。' }}</p>
          <div v-for="it in shown" :key="`${it.dayIndex}:${it.event.id}`" class="rounded-xl bg-white border px-3 py-2.5 flex gap-3"
            :class="isOverdue(it) ? 'border-[#E9C4B6]' : 'border-[#EDE6D3]'" :data-test="`booking-${it.event.id}`">
            <button type="button" class="flex-1 min-w-0 text-left" @click="emit('go', it.dayIndex, it.event.id)">
              <span class="block text-[11px] text-[#8A8478]">Day {{ it.dayIndex + 1 }}<template v-if="it.date">・{{ shortDate(it.date) }}</template><template v-if="it.event.time">・{{ it.event.time }}</template>・{{ categoryLabel(it.event.category) }}</span>
              <span class="block text-sm font-bold truncate">{{ it.event.title }}</span>
              <span class="flex flex-wrap gap-1 mt-1">
                <span v-for="b in badgesOf(it)" :key="b.text" class="text-[10px] font-bold px-1.5 py-0.5 rounded" :class="BADGE_TONE[b.tone]">{{ b.text }}</span>
              </span>
              <span v-if="it.booking.note" class="block text-[11px] text-[#6E695F] mt-1 truncate">{{ it.booking.note }}</span>
            </button>
            <button v-if="it.booking.code" type="button" class="self-center shrink-0 h-9 px-2.5 rounded-lg border border-[#EDE6D3] text-xs font-mono flex items-center gap-1.5"
              :aria-label="`複製確認碼 ${it.booking.code}`" :data-test="`booking-copy-${it.event.id}`" @click="copy(it.booking.code)">
              {{ it.booking.code }}<font-awesome-icon icon="fa-regular fa-copy" class="text-[#8A8478]" />
            </button>
          </div>
          <button v-if="store.canEditTrip" type="button" class="min-h-12 px-4 rounded-xl border border-dashed border-[#CDBF97] text-sm font-bold flex items-center justify-center gap-2" data-test="bookings-import" @click="openOrderImport()">
            <font-awesome-icon icon="fa-solid fa-file-import" />匯入訂單<span class="font-normal text-[#6E695F]">PDF、行事曆檔、確認信</span>
          </button>
          <TicketGroups v-if="filter === 'all'" class="mt-2" />
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { BADGE_TONE, bookingBadges, bookingSummary, filterBookings, listBookings, overdue, shortDate, type BookingFilter, type BookingItem } from '../utils/booking'
import { localIsoDate } from '../utils/today'
import { openOrderImport } from '../composables/useOrderImport'
import { tickets } from '../services/tickets'
import TicketGroups from './ticket/TicketGroups.vue'

const props = defineProps<{ isOpen: boolean; initialFilter?: BookingFilter }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'go', dayIndex: number, eventId?: string): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()

const today = () => localIsoDate(new Date())
const items = computed(() => listBookings(store.days, store.startDate))
const summary = computed(() => bookingSummary(items.value, today()))
const summaryText = computed(() => {
  const s = summary.value
  if (!s.total) return '整趟的住宿、機票、門票、預約'
  return [`已訂 ${s.booked}`, `待訂 ${s.todo}`, s.cancelSoon ? `${s.cancelSoon} 筆快到取消期限` : ''].filter(Boolean).join('・')
})
const filter = ref<BookingFilter>('all')
watch(() => props.isOpen, open => { if (open) filter.value = props.initialFilter || 'all' })
const filters = computed(() => [
  { id: 'all' as const, label: '全部', count: summary.value.total },
  { id: 'todo' as const, label: '待訂', count: summary.value.todo },
  { id: 'cancel' as const, label: '快到取消期限', count: summary.value.cancelSoon },
])
const shown = computed(() => filterBookings(items.value, filter.value, today()))
const badgesOf = (it: BookingItem) => bookingBadges(it.booking, today())
const isOverdue = (it: BookingItem) => overdue(it.booking, today())
const categoryLabel = (c: string) => store.categories.find(x => x.id === c)?.name || c

async function copy(code?: string) {
  if (!code) return
  try {
    await navigator.clipboard.writeText(code)
    useNotificationStore().add(`已複製確認碼 ${code}`, 'success')
  } catch {
    useNotificationStore().add('沒辦法複製，請長按選取', 'warning')
  }
}
</script>
