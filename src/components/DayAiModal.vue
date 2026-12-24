<template>
  <!-- 行程頁空白的天按「用 AI 生成行程」：一個畫面排好這一天（排法跟「AI 幫我排一趟」的每一天相同） -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="day-ai">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[90dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">AI 排這一天</h3>
            <p class="text-xs text-[#8A8478]">Day {{ dayIndex + 1 }} · {{ dateLabel }}<span v-if="placeLabel"> · {{ placeLabel }}</span></p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 pb-4 flex flex-col gap-4 [&>*]:shrink-0">
          <div v-if="!aiAvailable" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3 flex flex-col gap-2">
            <span>要先開通 AI 才能用：在「設定 → AI 助手」輸入邀請碼，或填自己的 Gemini API Key。</span>
            <button type="button" class="self-start font-bold underline" @click="openAiSettings">前往設定</button>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-bold">步調</span>
            <div class="grid grid-cols-3 gap-2">
              <button v-for="p in PACES" :key="p.id" type="button" class="h-10 rounded-xl text-sm font-bold border"
                :class="pace === p.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`day-ai-pace-${p.id}`" @click="pace = p.id">{{ p.label }}</button>
            </div>
          </div>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-bold">想怎麼排？<span class="font-normal text-[#8A8478]">（選填）</span></span>
            <textarea v-model="wish" rows="2" maxlength="200" placeholder="例如：主要想去某個地方、想多吃小吃、下午留給購物"
              class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm resize-none" data-test="day-ai-wish"></textarea>
          </label>
          <p class="text-xs text-[#8A8478] -mt-2">會照目前行程的目的地、人數和已訂的住宿排，並避開其他天去過的地方；排好先自動修時間衝突。</p>

          <div v-if="status === 'loading'" ref="waiting" data-test="day-ai-loading">
            <PlanningCard busy title="阿琵先飛去探路" :notes="[split ? '這天內容比較多，拆成兩段重排中…' : '排這一天中…']" />
          </div>
          <div v-else-if="status === 'error'" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3" data-test="day-ai-error">{{ error }}</div>
          <section v-else-if="status === 'ready'" class="rounded-2xl bg-white border border-[#EDE6D3] overflow-hidden" data-test="day-ai-result">
            <div v-if="adjusted" class="px-4 pt-3 text-xs text-[#4F6234]"><font-awesome-icon icon="fa-solid fa-stethoscope" class="mr-1" />已照交通時間自動調整 {{ adjusted }} 站，避免來不及到</div>
            <ol class="px-4 py-2">
              <li v-for="e in events" :key="e.id" class="py-1.5 flex gap-3 text-sm border-t border-[#F4F0E4] first:border-0">
                <span class="w-11 shrink-0 tabular-nums text-[#8A8478]">{{ e.time }}</span>
                <span class="flex-1 min-w-0">
                  <span class="font-bold">{{ e.title }}</span>
                  <span v-if="e.notes" class="block text-xs text-[#8A8478] line-clamp-2">{{ e.notes }}</span>
                </span>
              </li>
            </ol>
            <SearchSuggestions :feature="[`plan-day-${dayIndex}`, `plan-day-${dayIndex}-details`]" class="px-3 pb-2" />
          </section>

          <button v-if="otherEmpty.length" type="button" class="self-start text-xs font-bold text-[#8A6A06] underline" data-test="day-ai-more" @click="emit('more')">
            還有 {{ otherEmpty.length }} 天空白，想一次排好？用完整規劃
          </button>
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 flex gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <template v-if="status === 'ready'">
            <button type="button" class="flex-1 h-12 rounded-xl border border-[#EDE6D3] bg-white font-bold" data-test="day-ai-reroll" @click="run(true)">
              <font-awesome-icon icon="fa-solid fa-rotate" class="mr-1" />換一個
            </button>
            <button type="button" class="flex-1 h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="day-ai-apply" @click="apply">加進這一天</button>
          </template>
          <button v-else type="button" class="flex-1 h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40"
            :disabled="!aiAvailable || status === 'loading'" data-test="day-ai-go" @click="run(false)">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2 text-[#F3D06B]" />{{ status === 'error' ? '再試一次' : '排這一天' }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import SearchSuggestions from './SearchSuggestions.vue'
import PlanningCard from './mascot/PlanningCard.vue'
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { findPreset } from '../data/destinations'
import { toAiError, type AiErrorKind } from '../services/geminiClient'
import { addDaysIso, hasBooked } from '../services/bookings'
import { historyFor } from '../services/experience'
import { tripToBooked } from '../utils/tripBooked'
import { PACES, planDay, quickDayOutline, withBookedStays, type Companion, type Pace, type PlannerAnswers } from '../services/tripPlanner'
import type { Event } from '../stores/types'

const props = defineProps<{ isOpen: boolean; dayIndex: number }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'more'): void }>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const pace = ref<Pace>('normal')
const wish = ref('')
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const events = ref<Event[]>([])
const adjusted = ref(0)
const error = ref('')
const split = ref(false)
const waiting = ref<HTMLElement | null>(null)
const tried: string[] = []
let controller: AbortController | null = null

watch(() => props.isOpen, open => {
  if (!open) return
  controller?.abort()
  status.value = 'idle'
  events.value = []
  error.value = ''
  wish.value = ''
  split.value = false
  tried.length = 0
})

const dest = computed(() => store.destination)
const placeLabel = computed(() => dest.value.city || dest.value.country)
const dateLabel = computed(() => {
  const iso = addDaysIso(store.startDate, props.dayIndex)
  const d = new Date(iso + 'T00:00:00')
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}（${'日一二三四五六'[d.getDay()]}）`
})
const otherEmpty = computed(() => store.days.map((d, i) => (i !== props.dayIndex && !d.events?.length ? i : -1)).filter(i => i >= 0))

const answers = (): PlannerAnswers => {
  const d = dest.value
  const preset = findPreset(d.id)
  const booked = tripToBooked(store.days, store.startDate)
  const n = Math.max(1, store.travelers.length)
  const kept = store.days.map((day, i) => ({ day: i, spots: (day.events || []).map(e => e.title).filter(Boolean) })).filter(k => k.day !== props.dayIndex && k.spots.length)
  return {
    place: d.city ? `${d.city}, ${d.country}（${d.countryEn}）` : `${d.country}（${d.countryEn}）`,
    startDate: store.startDate,
    days: Math.max(store.days.length, props.dayIndex + 1),
    companion: (n === 1 ? 'solo' : n === 2 ? 'couple' : 'friends') as Companion,
    travelerCount: n,
    pace: pace.value,
    interests: [],
    currency: preset?.currency || store.settings.currency || 'USD',
    booked: hasBooked(booked) ? booked : undefined,
    kept: kept.length ? kept : undefined,
    history: historyFor({ id: store.id || undefined, title: store.title, startDate: store.startDate }),
  }
}

/** 逾時或沒寫完：拆兩段再排一次（跟「AI 幫我排一趟」一樣） */
const SPLIT_RETRY: AiErrorKind[] = ['timeout', 'truncated', 'parse']

async function run(reroll: boolean) {
  if (status.value === 'loading') return
  controller?.abort()
  controller = new AbortController()
  status.value = 'loading'
  error.value = ''
  void nextTick(() => waiting.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }))
  const a = answers()
  const outline = withBookedStays(quickDayOutline(store.days, props.dayIndex, dest.value.city), a)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await planDay(a, outline, props.dayIndex, {
        config: store.settings.aiSettings || null,
        signal: controller.signal,
        split: split.value,
        wish: wish.value.trim() || undefined,
        avoid: reroll ? tried.slice(-12) : undefined,
        skipStay: true,
      })
      if (!r.events.length) throw new Error('AI 沒排出這天的行程，請再試一次')
      events.value = r.events
      adjusted.value = r.adjusted || 0
      tried.push(...r.events.map(e => e.title))
      status.value = 'ready'
      return
    } catch (e) {
      const err = toAiError(e)
      if (err.kind === 'aborted') return
      if (SPLIT_RETRY.includes(err.kind) && !split.value) {
        split.value = true
        continue
      }
      status.value = 'error'
      error.value = err.kind === 'timeout' ? 'AI 這次回應太慢，請再試一次'
        : err.kind === 'truncated' || err.kind === 'parse' ? 'AI 這次沒寫完，請再試一次' : err.message
      return
    }
  }
}

function apply() {
  const days: (Event[] | null)[] = Array.from({ length: props.dayIndex + 1 }, (_, i) => (i === props.dayIndex ? events.value : null))
  const { filled, skipped } = store.fillPlannedDays({ days, guides: {} })
  if (!filled && !skipped) return
  notify.add(filled ? `已加進 Day ${props.dayIndex + 1}` : '這天在這段時間已經有行程，沒有動', filled ? 'success' : 'warning')
  emit('close')
}

const close = () => {
  controller?.abort()
  emit('close')
}

const openAiSettings = () => {
  close()
  store.setSettingsOpen(true, 'ai')
}
</script>
