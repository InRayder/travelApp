<template>
  <!-- iPad 橫向／桌面：側欄列表＋詳細頁＋地圖（POC 方案 C） -->
  <div class="flex h-full min-h-0 bg-[#FDFCF6] text-[#33312D]">
    <aside class="w-[320px] xl:w-[340px] shrink-0 bg-[#F4F0E4] border-r border-[#E6DFCB] flex flex-col min-h-0" aria-label="行程側欄">
      <div class="flex items-center gap-2 px-5 pt-[max(22px,env(safe-area-inset-top))] pb-3">
        <button type="button" class="flex-1 min-w-0 text-left" aria-label="切換行程" @click="isTripSwitcherOpen = true">
          <span class="block text-[13px] text-[#6E695F]">{{ days.length }} 天・預估 {{ tripTotal }}</span>
          <span class="flex items-center gap-1.5 text-xl font-black"><span class="truncate">{{ store.title || '我的旅程' }}</span><font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs text-[#8C877D] shrink-0" /></span>
        </button>
        <button type="button" class="w-11 h-11 rounded-xl bg-[#2E2C29] text-white flex items-center justify-center hover:bg-black" aria-label="新增行程" @click="emit('add')">
          <font-awesome-icon icon="fa-solid fa-plus" />
        </button>
      </div>

      <TabletSectionSwitch class="mx-4 mb-3.5" />

      <div class="flex gap-1.5 overflow-x-auto px-4 pb-3 hide-scrollbar" role="tablist" aria-label="選擇天數">
        <button
          v-for="(day, i) in days" :key="i" type="button" role="tab" :aria-selected="i === currentDayIndex"
          class="shrink-0 w-[68px] h-[54px] rounded-xl border transition-colors"
          :class="i === currentDayIndex ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-[#FDFCF6] border-[#DED6C0] hover:border-[#E6B422]'"
          @click="emit('select-day', i)"
        >
          <span class="block text-xs">Day {{ i + 1 }}</span>
          <span class="block text-sm font-bold truncate px-1">{{ shortDate(day.dateStr) }}</span>
        </button>
        <button type="button" class="shrink-0 w-[54px] h-[54px] rounded-xl border border-dashed border-[#C9BF9F] text-[#6E695F] hover:text-[#2E2C29]" aria-label="新增一天" @click="store.addDay()">
          <font-awesome-icon icon="fa-solid fa-plus" />
        </button>
      </div>

      <div class="px-6 pb-2 text-sm text-[#55504A]">{{ currentDay.dateStr }}・{{ events.length }} 站・{{ dayTotal(events) }}</div>

      <div class="flex-1 overflow-y-auto px-3 pb-4 flex flex-col gap-0.5">
        <button
          v-for="(item, idx) in events" :key="item.id || idx" type="button"
          class="flex items-center gap-3 w-full min-h-[60px] px-3 py-2 rounded-2xl text-left transition-all"
          :class="[idx === selectedIndex ? 'bg-white shadow-[0_4px_14px_rgba(0,0,0,0.07)]' : 'hover:bg-white/60', conflictIds.includes(item.id || '') ? 'ring-2 ring-red-500' : '']"
          @click="emit('select-event', idx)"
        >
          <span class="w-12 text-[15px] font-bold tabular-nums">{{ time(item.time) }}</span>
          <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ background: categoryStyle(item.category).pin }"></span>
          <span class="flex-1 min-w-0">
            <span class="block text-[15px] font-bold truncate">{{ item.title }}</span>
            <span class="block text-[13px] text-[#6E695F] truncate">{{ categoryLabel(item.category) }}・{{ item.location }}</span>
          </span>
        </button>
        <button v-if="events.length" type="button" class="mt-2 h-11 rounded-xl border border-dashed border-[#C9BF9F] text-sm text-[#55504A] hover:bg-white/60" @click="emit('add')">＋ 加入這一天</button>
      </div>
    </aside>

    <main class="flex-1 min-w-0 flex flex-col min-h-0">
      <template v-if="selected">
        <div class="flex items-center gap-2.5 px-7 pt-6 pb-2.5">
          <div class="flex-1 text-[15px] text-[#55504A] truncate">Day {{ currentDayIndex + 1 }}・{{ currentDay.dateStr }}　第 {{ selectedIndex + 1 }} / {{ events.length }} 站</div>
          <button v-if="hasAi" type="button" class="h-11 px-4 rounded-xl bg-[#E6B422] font-bold text-[15px] flex items-center gap-2 hover:brightness-95" @click="store.isAiAssistantOpen = true">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />問 AI
          </button>
          <button type="button" class="w-11 h-11 rounded-xl border border-[#E5DFCE] bg-white flex items-center justify-center hover:border-[#E6B422]" aria-label="編輯" @click="emit('edit', selected, selectedIndex)">
            <font-awesome-icon icon="fa-solid fa-pen" />
          </button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto xl:overflow-hidden grid grid-cols-1 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-5 px-7 pt-2 pb-7">
          <section class="flex flex-col gap-4 min-h-0 xl:overflow-y-auto" aria-label="行程詳細">
            <div>
              <span class="inline-block text-xs font-bold px-2 py-0.5 rounded-full" :style="chipStyle(selected.category)">{{ categoryLabel(selected.category) }}</span>
              <h2 class="mt-2.5 mb-1.5 text-[34px] leading-tight font-black tracking-tight">{{ selected.title }}</h2>
              <div class="flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-[#55504A]">
                <span><font-awesome-icon icon="fa-regular fa-clock" class="mr-1.5" />{{ time(selected.time) }}<template v-if="selected.endTime"> – {{ time(selected.endTime) }}</template></span>
                <span v-if="selected.location"><font-awesome-icon icon="fa-solid fa-location-dot" class="mr-1.5" />{{ selected.location }}</span>
                <span><font-awesome-icon icon="fa-solid fa-wallet" class="mr-1.5" />{{ costText(selected) }}</span>
              </div>
            </div>

            <div class="grid grid-cols-4 gap-2.5">
              <a :href="mapLink(selected)" target="_blank" rel="noopener" class="action-tile is-primary">
                <font-awesome-icon icon="fa-solid fa-location-arrow" class="text-lg" />導航
              </a>
              <button type="button" class="action-tile" :disabled="!guideKey(selected)" @click="emit('open-guide', selected)">
                <font-awesome-icon icon="fa-solid fa-book-open" class="text-lg" />攻略
              </button>
              <button type="button" class="action-tile" @click="emit('open-expense', selected)">
                <font-awesome-icon icon="fa-solid fa-calculator" class="text-lg" />記帳
              </button>
              <button type="button" class="action-tile" @click="emit('edit', selected, selectedIndex)">
                <font-awesome-icon icon="fa-solid fa-pen" class="text-lg" />編輯
              </button>
            </div>

            <button v-if="transitSummary(selected)" type="button" class="flex items-center gap-3 rounded-2xl bg-[#EEF3F9] text-[#2F5277] px-4 py-3.5 text-left hover:brightness-[0.98]" @click="emit('open-transport', selected, selectedIndex)">
              <span class="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-train-subway" /></span>
              <span class="min-w-0"><span class="block text-[13px]">如何抵達</span><span class="block font-bold">{{ transitSummary(selected) }}</span></span>
            </button>
            <button v-else type="button" class="h-12 rounded-2xl border border-dashed border-[#B9CBE0] text-[#2F5277] text-sm" @click="emit('edit', selected, selectedIndex, true)">＋ 新增交通方式</button>

            <div v-if="selected.notes" class="rounded-2xl bg-white border border-[#EEE8D8] p-4">
              <div class="text-[13px] text-[#6E695F] mb-1.5">備註</div>
              <p class="leading-relaxed whitespace-pre-line">{{ selected.notes }}</p>
            </div>

            <div class="flex flex-wrap gap-2">
              <button v-if="selected.discounts?.length" type="button" class="link-pill" @click="emit('open-discount', selected)"><font-awesome-icon icon="fa-solid fa-tags" />優惠 {{ selected.discounts.length }}</button>
              <a v-if="selected.bookingLink" :href="selected.bookingLink" target="_blank" rel="noopener" class="link-pill"><font-awesome-icon icon="fa-solid fa-calendar-check" />訂房資訊</a>
              <a v-if="selected.ticketLink" :href="selected.ticketLink" target="_blank" rel="noopener" class="link-pill"><font-awesome-icon icon="fa-solid fa-ticket" />票券</a>
              <a v-if="selected.link" :href="selected.link" target="_blank" rel="noopener" class="link-pill"><font-awesome-icon icon="fa-solid fa-link" />相關連結</a>
            </div>
          </section>

          <section class="flex flex-col gap-4 min-h-0">
            <div class="relative h-72 xl:h-auto xl:flex-1 min-h-[260px] rounded-[20px] overflow-hidden bg-[#ECEFE2] isolate">
              <TripMap :events="events" :selected-index="selectedIndex" @select="i => emit('select-event', i)" />
            </div>
            <button v-if="nextEvent" type="button" class="flex items-center gap-3.5 w-full px-4 py-3.5 rounded-2xl bg-white border border-[#EEE8D8] text-left hover:border-[#E6B422]" @click="emit('select-event', selectedIndex + 1)">
              <span class="flex-1 min-w-0">
                <span class="block text-[13px] text-[#6E695F]">下一站・{{ time(nextEvent.time) }}</span>
                <span class="block text-[17px] font-bold truncate">{{ nextEvent.title }}</span>
                <span v-if="transitSummary(nextEvent)" class="block text-[13px] text-[#3F6C9E] truncate">{{ transitSummary(nextEvent) }}</span>
              </span>
              <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[#8A6A06]" />
            </button>
          </section>
        </div>
      </template>

      <div v-else class="flex-1 flex flex-col items-center justify-center gap-4 text-[#6E695F]">
        <font-awesome-icon icon="fa-solid fa-calendar-plus" class="text-4xl text-[#C9BF9F]" />
        <p class="font-bold">這一天還沒有安排行程</p>
        <button type="button" class="h-12 px-6 rounded-full bg-[#2E2C29] text-white font-bold" @click="emit('add')">新增第一個行程</button>
        <button v-if="hasAi" type="button" class="h-12 px-6 rounded-full bg-[#E6B422] text-[#2E2C29] font-bold" @click="store.isAiAssistantOpen = true">用 AI 生成行程</button>
      </div>
    </main>
    <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import TabletSectionSwitch from './TabletSectionSwitch.vue'
import type { Day, Event } from '../../stores/trip.ts'
import TripMap from './TripMap.vue'
import { categoryStyle } from './categoryStyle'
import { useTabletItinerary } from './useTabletItinerary'

const props = defineProps<{
  days: Day[]
  currentDayIndex: number
  selectedIndex: number
  conflictIds: string[]
}>()

const emit = defineEmits<{
  (e: 'select-day', index: number): void
  (e: 'select-event', index: number): void
  (e: 'add'): void
  (e: 'edit', item: Event, index: number, scrollToTransport?: boolean): void
  (e: 'open-guide', item: Event): void
  (e: 'open-expense', item: Event): void
  (e: 'open-transport', item: Event, index: number): void
  (e: 'open-discount', item: Event): void
}>()

const { store, categoryLabel, time, costText, dayTotal, guideKey, mapLink, transitSummary, hasAi } = useTabletItinerary()

const currentDay = computed(() => props.days[props.currentDayIndex] || { dateStr: '', events: [] })
const events = computed(() => currentDay.value.events || [])
const selected = computed(() => events.value[props.selectedIndex] || null)
const nextEvent = computed(() => events.value[props.selectedIndex + 1] || null)
const tripTotal = computed(() => dayTotal(props.days.flatMap(d => d.events || [])))
const chipStyle = (cat: string) => ({ background: categoryStyle(cat).tint, color: categoryStyle(cat).color })
const isTripSwitcherOpen = ref(false)
const shortDate = (s: string) => (s || '').split(' ')[0]
</script>

<style scoped>
.action-tile {
  height: 72px; border-radius: 16px; border: 1px solid #E5DFCE; background: #fff;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  font-size: 14px; transition: border-color .15s;
}
.action-tile:hover:not(:disabled) { border-color: #E6B422; }
.action-tile.is-primary { background: #2E2C29; color: #fff; border-color: #2E2C29; }
.action-tile:disabled { opacity: .4; cursor: not-allowed; }
.link-pill {
  display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px;
  border-radius: 999px; border: 1px solid #E5DFCE; background: #fff; font-size: 14px;
}
.link-pill:hover { border-color: #E6B422; }
</style>
