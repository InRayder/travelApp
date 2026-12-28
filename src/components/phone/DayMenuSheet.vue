<template>
  <!-- 這一天的「⋯」：預訂、體檢、省錢、備案、排順路、日期寫法、加一天、刪一天 -->
  <TodaySheet :isOpen="isOpen" :title="title" data-test="day-menu" @close="emit('close')">
    <template v-for="r in rows" :key="r.id">
    <button type="button" class="w-full min-h-14 flex items-center gap-3 text-left border-b-[1.5px] border-[#EAE3D0] py-1.5 disabled:opacity-60" :disabled="r.off" :data-test="r.test" :aria-expanded="r.id === 'backups' ? showBackups : undefined" @click="r.id !== 'backups' && emit('close'); r.act()">
      <span class="w-9 h-9 shrink-0 rounded-xl bg-[#F3ECDA] grid place-items-center" :class="r.danger ? 'text-red-600' : ''"><font-awesome-icon :icon="r.icon" /></span>
      <span class="flex-1 min-w-0"><b class="block" :class="r.danger ? 'text-red-600' : ''">{{ r.label }}</b><span class="block text-[13px] text-[#6A645A]">{{ r.sub }}</span></span>
      <span v-if="r.badge" class="shrink-0 min-w-6 h-6 px-1.5 rounded-full bg-[#B4533A] text-white text-[13px] font-bold grid place-items-center">{{ r.badge }}</span>
      <font-awesome-icon v-if="r.id === 'backups'" :icon="showBackups ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="shrink-0 mr-1 text-xs text-[#6A645A]" />
    </button>
    <DayBackups v-if="r.id === 'backups' && showBackups" class="py-3 border-b-[1.5px] border-[#EAE3D0]" :backups="backups" @add="leave(() => emit('add-backup'))" @edit="(b, i) => leave(() => emit('edit-backup', b, i))" @promote="i => leave(() => emit('promote-backup', i))" @delete="i => leave(() => emit('delete-backup', i))" />
    </template>
    <TabletDayExtras class="mt-3" :backups="backups" :cost="cost" costOnly />
    <h3 class="mt-5 mb-2 text-[15px] font-black">日期列怎麼顯示</h3>
    <DayLabelPick />
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { orderBox, useRouteOrder } from '../../composables/useRouteOrder'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { kmText } from '../../utils/routeOrder'
import DayBackups from '../tablet/DayBackups.vue'
import TabletDayExtras from '../tablet/TabletDayExtras.vue'
import type { CostSummary } from '../tablet/useTabletItinerary'
import TodaySheet from '../today/TodaySheet.vue'
import DayLabelPick from './DayLabelPick.vue'

const props = defineProps<{ isOpen: boolean; title: string; dayIndex: number; checkCount: number; bookingCount: number; backups: Event[]; cost: CostSummary; startBackups?: boolean }>()
const emit = defineEmits<{
  close: []; check: []; savings: []; bookings: []; 'delete-day': []; 'add-backup': []
  'edit-backup': [item: Event, index: number]; 'promote-backup': [index: number]; 'delete-backup': [index: number]
}>()
const store = useTripStore()
const ai = useAiAvailable()
const { plans } = useRouteOrder()
const plan = computed(() => plans.value[props.dayIndex])
const leave = (then: () => void) => { emit('close'); then() }

/** 備案在原地展開，排回來、編輯都不用再換一層 */
const showBackups = ref(false)
watch(() => props.isOpen, open => { if (open) showBackups.value = !!props.startBackups }, { immediate: true })

type Row = { id: string; label: string; sub: string; icon: string; act: () => void; test?: string; badge?: number; danger?: boolean; off?: boolean }
const rows = computed(() => ([
  { id: 'bookings', label: '預訂', sub: props.bookingCount ? `整趟還有 ${props.bookingCount} 筆待訂` : '訂了什麼、什麼還沒訂', icon: 'fa-solid fa-calendar-check', test: 'open-bookings', act: () => emit('bookings') },
  { id: 'check', label: '體檢', sub: props.checkCount ? '有要處理的地方' : '看時間衝突、來不及的轉乘', icon: 'fa-solid fa-stethoscope', badge: props.checkCount, test: 'open-trip-check', act: () => emit('check') },
  { id: 'savings', label: '省錢', sub: '票券划不划算、優惠、刷哪張卡', icon: 'fa-solid fa-piggy-bank', test: 'open-savings', act: () => emit('savings') },
  { id: 'backups', label: '行程備案', sub: props.backups.length ? `${props.backups.length} 個，可以排回這一天` : '暫時不排的站放這裡', icon: 'fa-solid fa-umbrella-beach', test: 'open-backups', act: () => { showBackups.value = !showBackups.value } },
  { id: 'order', label: '排順路', sub: plan.value ? `換個順序，少繞約 ${kmText(plan.value.savedKm)}` : '這天的順序不用換', icon: 'fa-solid fa-route', off: !plan.value, act: () => { orderBox.day = props.dayIndex } },
  ai.value && { id: 'ai', label: 'AI 助理', sub: '問問題、請它改行程', icon: 'fa-solid fa-wand-magic-sparkles', act: () => { store.isAiAssistantOpen = true } },
  store.canEditTrip && { id: 'add-day', label: '後面多加一天', sub: `現在共 ${store.days.length} 天`, icon: 'fa-solid fa-calendar-plus', test: 'add-day', act: () => store.addDay() },
  store.canEditTrip && store.days.length > 1 && { id: 'delete-day', label: `刪除 Day ${props.dayIndex + 1}`, sub: '這天的站會移到備案', icon: 'fa-solid fa-trash', danger: true, test: 'delete-day', act: () => emit('delete-day') },
] as (Row | false)[]).filter((r): r is Row => !!r))
</script>
