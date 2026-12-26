<template>
  <div>
  <!-- 平板版：兩站之間的交通。不用點開就能看到每段的時間、路線、方向、月台、費用與抵達餘裕；點擊開啟完整交通視窗 -->
  <div v-if="legs.length" data-tour="transport" class="rounded-2xl border bg-[#F3F7FB] text-[#26415E] transition-colors" :class="conflict ? 'border-red-400 ring-2 ring-red-200' : 'border-[#D7E3F0] hover:border-[#9DB8D6]'">
    <button type="button" class="w-full text-left px-3.5 pt-2.5 pb-2" @click="emit('open', event, index)">
      <span class="flex items-center gap-2 text-[13px]">
        <span class="font-bold">交通</span>
        <span v-if="summary.totalMinutes" class="tabular-nums">{{ summary.totalMinutes }} 分</span>
        <span v-if="summary.totalCost" class="tabular-nums">・{{ fareText(summary.totalCost, event.currency, store) }}</span>
        <span class="flex-1"></span>
        <span v-if="slackText" class="text-xs font-bold px-2 py-0.5 rounded-full" :class="slack !== null && slack < 0 ? 'bg-red-100 text-red-700' : 'bg-white text-[#3E6A2E]'">{{ slackText }}</span>
        <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[11px] text-[#7C96B4]" />
      </span>

      <span v-for="(t, i) in visibleLegs" :key="i" class="flex items-start gap-2.5 mt-2">
        <span class="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0 text-[#3F6C9E] text-[13px]">
          <font-awesome-icon :icon="getTransportIcon(t.type)" />
        </span>
        <span class="flex-1 min-w-0">
          <span class="flex items-center gap-1.5 min-w-0">
            <span v-if="t.dep" class="text-[15px] font-bold tabular-nums whitespace-nowrap">{{ time(t.dep) }}<template v-if="legArrival(t)"> → {{ time(legArrival(t)) }}</template></span>
            <span v-else-if="t.duration" class="text-[15px] font-bold whitespace-nowrap">約 {{ t.duration }} 分</span>
            <span class="text-sm font-bold truncate">{{ getTransportTitle(t) }}</span>
            <span v-if="getTransportBadge(t)" class="text-[11px] px-1.5 py-0.5 rounded bg-white text-[#55708F] shrink-0 truncate max-w-[96px]">{{ getTransportBadge(t) }}</span>
          </span>
          <span v-if="details(t)" class="block text-xs text-[#55708F] truncate">{{ details(t) }}</span>
          <span v-if="!compact && t.schedules?.length" class="block text-xs text-[#7C96B4] truncate">其他班次：{{ t.schedules.map(s => time(s.dep)).join('、') }}</span>
        </span>
      </span>
      <span v-if="hiddenCount" class="block mt-1.5 pl-[38px] text-xs text-[#55708F]">還有 {{ hiddenCount }} 段，點開看完整路線</span>
    </button>
    <div v-if="passes.length" class="flex flex-wrap gap-1.5 px-3.5 pb-2.5 -mt-0.5">
      <button v-for="p in passes" :key="p.id" type="button" class="h-8 px-2.5 rounded-lg bg-[#E6B422] text-[#2E2C29] text-xs font-bold flex items-center gap-1.5" @click="openPass(p)">
        <font-awesome-icon icon="fa-solid fa-ticket" />{{ p.name }}
      </button>
    </div>
  </div>

  <button v-else type="button" class="w-full flex items-center gap-2 h-10 px-3.5 rounded-2xl border border-dashed border-[#C3D2E3] text-[13px] text-[#55708F] hover:bg-[#F3F7FB]" @click="emit('add', event, index)">
    <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />設定怎麼到這裡
  </button>

  <PassDisplayModal v-if="currentPass" :isOpen="!!currentPass" :pass="currentPass" @close="currentPass = null" />
  </div>
</template>

<script setup lang="ts">
import { displayPrefs } from '../../services/displayPrefs'
import { computed, ref } from 'vue'
import type { Event, Transport, TransportPass } from '../../stores/trip.ts'
import { useTripStore } from '../../stores/trip.ts'
import { formatTime, parseTime } from '../../utils/time.ts'
import { getTransportIcon, getTransportTitle, getTransportBadge, fareText, legArrival, summarizeTransports } from '../../utils/transportDisplay'
import PassDisplayModal from '../PassDisplayModal.vue'

const props = withDefaults(defineProps<{ event: Event; index: number; compact?: boolean }>(), { compact: false })
const emit = defineEmits<{
  (e: 'open', event: Event, index: number): void
  (e: 'add', event: Event, index: number): void
}>()

const store = useTripStore()
const time = (t?: string) => (t ? formatTime(t, displayPrefs.timeFormat) : '')

const legs = computed(() => props.event.transports || [])
const visibleLegs = computed(() => (props.compact ? legs.value.slice(0, 2) : legs.value))
const hiddenCount = computed(() => legs.value.length - visibleLegs.value.length)
const summary = computed(() => summarizeTransports(legs.value))
const conflict = computed(() => store.transportConflictIds.includes(props.event.id || ''))

/** 抵達後到行程開始的餘裕（分鐘）；負數代表會遲到。交通／航班行程本身就是移動，不計算 */
const slack = computed(() => {
  if (props.event.category === 'transport' || props.event.category === 'flight') return null
  if (!summary.value.arrival || !props.event.time) return null
  return parseTime(props.event.time) - parseTime(summary.value.arrival)
})
const slackText = computed(() => {
  if (slack.value === null) return ''
  if (slack.value < 0) return `晚到 ${-slack.value} 分`
  if (slack.value === 0) return '準時抵達'
  return `提早 ${slack.value} 分`
})

const details = (t: Transport) => {
  const parts: string[] = []
  if (t.type === 'flight' && (t.depAirport || t.arrAirport)) parts.push(`${t.depAirport || ''} → ${t.arrAirport || ''}`)
  if (t.direction) parts.push(`往 ${t.direction}`)
  if (t.platform) parts.push(`${t.platform} 號月台`)
  if (t.car) parts.push(t.type === 'drive' ? t.car : `${t.car} 車廂`)
  if (t.cost) parts.push(fareText(t.cost, props.event.currency, store))
  if (t.note) parts.push(t.note)
  return parts.join('・')
}

const passes = computed(() => {
  const ids = new Set(legs.value.map(t => t.passId).filter(Boolean) as string[])
  return store.passes.filter(p => ids.has(p.id))
})
const currentPass = ref<TransportPass | null>(null)
const openPass = (p: TransportPass) => { currentPass.value = p }
</script>
