<template>
  <!-- AI 現場重排：選狀況 → AI 重排今天剩下的 → 預覽 → 套用（可復原） -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="replan">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-shuffle" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">計畫有變，幫我重排</h3>
            <p class="text-xs text-[#8A8478]">現在 {{ nowTime }}，今天還有 {{ remaining.length }} 站</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-3 flex flex-col gap-3 [&>*]:shrink-0">
          <p v-if="!remaining.length" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3">今天剩下沒有可以重排的行程了。</p>
          <template v-else-if="!result && !loading">
            <div class="grid grid-cols-2 gap-2">
              <button v-for="r in REPLAN_REASONS" :key="r.id" type="button"
                class="h-16 rounded-2xl border flex items-center gap-2 px-3 font-bold text-left"
                :class="reason === r.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`replan-reason-${r.id}`" @click="reason = r.id">
                <font-awesome-icon :icon="r.icon" :class="reason === r.id ? 'text-[#F3D06B]' : 'text-[#C99A12]'" />{{ r.label }}
              </button>
            </div>
            <textarea v-model="extra" rows="2" :placeholder="reason === 'custom' ? '說說發生什麼事，例如：小孩睡著了、想多待一下' : '補充（選填），例如：晚餐那家一定要去'"
              class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm" data-test="replan-extra"></textarea>
            <div v-if="error" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3" data-test="replan-error">{{ error }}</div>
          </template>
          <div v-else-if="loading" class="py-10 flex flex-col items-center gap-3 text-[#6E695F]" data-test="replan-loading">
            <font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl text-[#C99A12]" />
            <span class="text-sm font-bold">重排中…</span>
          </div>
          <template v-else-if="result">
            <p class="rounded-xl bg-[#F6F2E7] px-4 py-3 text-sm font-bold">{{ result.summary || '調整好了' }}</p>
            <ol class="rounded-2xl bg-white border border-[#EDE6D3] px-4" data-test="replan-new">
              <li v-for="e in result.events" :key="e.id" class="py-2 flex gap-3 text-sm border-b border-[#F4F0E4] last:border-0">
                <span class="w-12 shrink-0 tabular-nums">
                  <span class="font-bold">{{ e.time }}</span>
                  <span v-if="oldTime(e) && oldTime(e) !== e.time" class="block text-[11px] text-[#A39E92] line-through">{{ oldTime(e) }}</span>
                </span>
                <span class="flex-1 min-w-0">
                  <span class="font-bold">{{ e.title }}</span>
                  <span v-if="!oldTime(e)" class="ml-1.5 text-[11px] font-bold text-[#4F6234] bg-[#8FA177]/20 rounded-full px-1.5 py-0.5">新加</span>
                  <span v-if="!oldTime(e) && e.notes" class="block text-xs text-[#8A8478]">{{ e.notes }}</span>
                </span>
              </li>
            </ol>
            <section v-if="result.removed.length" class="rounded-2xl bg-[#FBEFEF] px-4 py-3" data-test="replan-removed">
              <h4 class="text-sm font-bold mb-1">移到備案</h4>
              <p v-for="r in result.removed" :key="r.event.id" class="text-sm text-[#55504A]"><span class="font-bold">{{ r.event.title }}</span>：{{ r.reason }}</p>
            </section>
            <SearchSuggestions feature="replan" />
          </template>
        </div>

        <footer v-if="remaining.length" class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 flex gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <template v-if="result">
            <button type="button" class="flex-1 h-12 rounded-xl bg-white border border-[#EDE6D3] font-bold" data-test="replan-retry" @click="result = null">換個方式</button>
            <button type="button" class="flex-[2] h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="replan-apply" @click="apply">套用</button>
          </template>
          <button v-else type="button" class="flex-1 h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40"
            :disabled="loading || (reason === 'custom' && !extra.trim())" data-test="replan-run" @click="run">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2 text-[#F3D06B]" />幫我重排
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import SearchSuggestions from './SearchSuggestions.vue'
import { computed, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { REPLAN_REASONS, remainingEvents, replanToday, type ReplanReason, type ReplanResult } from '../services/replan'
import { toAiError } from '../services/geminiClient'
import type { Event } from '../stores/types'

const props = defineProps<{ isOpen: boolean; dayIndex: number; nowMin: number; weather?: string; stay?: Event | null; initialReason?: ReplanReason }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'applied', v: { dayIndex: number; snapshot: { events: Event[]; backups: Event[] } }): void
}>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()

const reason = ref<ReplanReason>('late')
const extra = ref('')
const loading = ref(false)
const error = ref('')
const result = ref<ReplanResult | null>(null)
let controller: AbortController | null = null

watch(() => props.isOpen, open => {
  if (!open) return
  reason.value = props.initialReason || 'late'
  extra.value = ''
  error.value = ''
  result.value = null
})

const nowTime = computed(() => `${String(Math.floor(props.nowMin / 60)).padStart(2, '0')}:${String(props.nowMin % 60).padStart(2, '0')}`)
const remaining = computed(() => remainingEvents(store.days[props.dayIndex]?.events || [], props.nowMin))
const oldTime = (e: Event) => remaining.value.find(r => r.id === e.id)?.time || ''

async function run() {
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  error.value = ''
  try {
    result.value = await replanToday({
      config: store.settings.aiSettings, place: store.destination.placeZh, nowTime: nowTime.value,
      reason: reason.value, customText: extra.value, weather: props.weather, remaining: remaining.value,
      stay: props.stay, currency: store.settings.currency, signal: controller.signal,
    })
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') error.value = err.message
  } finally {
    loading.value = false
  }
}

function apply() {
  if (!result.value) return
  const dayIndex = props.dayIndex
  const snap = store.applyReplan(dayIndex, remaining.value.map(e => e.id || ''), result.value.events, result.value.removed.map(r => r.event))
  if (!snap) return
  const moved = result.value.removed.length
  notify.add(moved ? `已重排，${moved} 站移到備案` : '已重排今天的行程', 'success')
  emit('applied', { dayIndex, snapshot: snap })
  close()
}

const close = () => {
  controller?.abort()
  emit('close')
}
</script>
