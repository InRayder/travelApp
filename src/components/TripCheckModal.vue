<template>
  <!-- 行程體檢：本機檢查即時重算；AI 查公休與營業時間 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="trip-check">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0 border-b border-[#EDE6D3]">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-stethoscope" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">行程體檢</h3>
            <p class="text-xs text-[#8A8478]" data-test="check-summary">{{ summary }}</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4 [&>*]:shrink-0">
          <!-- AI 檢查 -->
          <div class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 flex items-center gap-3">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#C99A12]" />
            <div class="flex-1 min-w-0 text-sm">
              <div class="font-bold">AI 查公休、營業時間、要不要預約</div>
              <div class="text-xs text-[#8A8478]">
                <template v-if="aiState === 'loading'">檢查中，大約 20 秒…</template>
                <template v-else-if="aiState === 'done'">查完了，找到 {{ aiIssues.length }} 個</template>
                <template v-else-if="aiState === 'error'"><span class="text-red-600">{{ aiError }}</span></template>
                <template v-else-if="!aiAvailable">要先在「設定 → AI 助手」開通</template>
                <template v-else>會用掉 1 次 AI</template>
              </div>
            </div>
            <button type="button" class="h-9 px-3 rounded-full bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40 shrink-0" :disabled="!aiAvailable || aiState === 'loading' || !hasStops" data-test="check-ai" @click="runAi">
              <font-awesome-icon v-if="aiState === 'loading'" icon="fa-solid fa-spinner" spin />
              <template v-else>{{ aiState === 'done' || aiState === 'error' ? '重查' : '開始' }}</template>
            </button>
          </div>

          <div v-if="!issues.length" class="py-10 flex flex-col items-center gap-2 text-[#6E695F]" data-test="check-ok">
            <font-awesome-icon icon="fa-solid fa-circle-check" class="text-4xl text-[#8FA177]" />
            <span class="font-bold">{{ hasStops ? '沒發現問題' : '還沒有行程可以檢查' }}</span>
            <span v-if="hasStops && aiState !== 'done'" class="text-xs">時間、交通都順；公休日可以讓 AI 再查一次</span>
          </div>

          <section v-for="g in grouped" :key="g.dayIndex" class="flex flex-col gap-2" :data-test="`check-day-${g.dayIndex}`">
            <h4 class="text-sm font-black text-[#55504A]">Day {{ g.dayIndex + 1 }}<span class="font-normal text-[#8A8478]"> · {{ days[g.dayIndex]?.dateStr }}</span></h4>
            <div v-for="it in g.items" :key="it.id" class="rounded-2xl bg-white border px-4 py-3 flex gap-3"
              :class="it.level === 'warn' ? 'border-[#E9C4B6]' : 'border-[#EDE6D3]'" :data-test="`issue-${it.kind}`">
              <span class="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm"
                :class="it.level === 'warn' ? 'bg-[#FBE9E2] text-[#B4533A]' : 'bg-[#F1ECDD] text-[#8A7A4A]'">
                <font-awesome-icon :icon="ISSUE_META[it.kind].icon" />
              </span>
              <div class="flex-1 min-w-0">
                <div class="font-bold text-[15px] leading-snug">{{ it.title }}</div>
                <div v-if="it.detail" class="text-sm text-[#6E695F] mt-0.5">{{ it.detail }}</div>
                <div class="mt-2 flex flex-wrap gap-2">
                  <button v-if="it.fix && store.canEditTrip" type="button" class="h-8 px-3 rounded-full bg-[#E6B422] text-[#2E2C29] text-[13px] font-bold" :data-test="`fix-${it.id}`" @click="applyFix(it)">
                    <font-awesome-icon icon="fa-solid fa-wrench" class="mr-1" />{{ it.fix.label }}
                  </button>
                  <button v-if="it.eventId" type="button" class="h-8 px-3 rounded-full border border-[#EDE6D3] text-[13px] font-bold" @click="goTo(it)">看這站</button>
                  <button type="button" class="h-8 px-3 rounded-full text-[13px] text-[#8A8478]" @click="ignore(it)">忽略</button>
                </div>
              </div>
            </div>
          </section>

          <button v-if="ignored.size" type="button" class="self-center text-xs text-[#8A8478] underline" @click="ignored.clear()">顯示已忽略的 {{ ignored.size }} 個</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { toAiError } from '../services/geminiClient'
import { ISSUE_META, aiCheck, localChecks, shiftedEvent, type CheckIssue } from '../services/tripCheck'
import { dislikedFor } from '../services/experience'
import { dislikedChecks } from '../utils/experience'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'go', dayIndex: number, eventId?: string): void }>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const days = computed(() => store.days)
const hasStops = computed(() => store.days.some(d => d.events?.length))
const ignored = reactive(new Set<string>())
const aiState = ref<'idle' | 'loading' | 'done' | 'error'>('idle')
const aiError = ref('')
const aiRaw = ref<CheckIssue[]>([])
let controller: AbortController | null = null

watch(() => props.isOpen, open => { if (!open) controller?.abort() })
watch(() => store.id, () => { aiRaw.value = []; aiState.value = 'idle'; ignored.clear() })

const exists = (it: CheckIssue) => !it.eventId || !!store.days[it.dayIndex]?.events.some(e => e.id === it.eventId)
const aiIssues = computed(() => aiRaw.value.filter(exists))
// 經驗回流：踩雷過的地方（設定裡關掉「參考我過去的旅行」就不提醒）
const disliked = computed(() => dislikedFor({ id: store.id || '', title: store.title, startDate: store.startDate }))
const issues = computed(() => [...localChecks(store.days), ...dislikedChecks(store.days, disliked.value), ...aiIssues.value].filter(it => !ignored.has(it.id)))
const grouped = computed(() => {
  const map = new Map<number, CheckIssue[]>()
  for (const it of issues.value) map.set(it.dayIndex, [...(map.get(it.dayIndex) || []), it])
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([dayIndex, items]) => ({
    dayIndex,
    items: items.sort((a, b) => (a.level === b.level ? 0 : a.level === 'warn' ? -1 : 1)),
  }))
})
const summary = computed(() => {
  const warn = issues.value.filter(i => i.level === 'warn').length
  const info = issues.value.length - warn
  if (!issues.value.length) return '目前沒發現問題'
  return [warn ? `${warn} 個建議處理` : '', info ? `${info} 個提醒` : ''].filter(Boolean).join('、')
})

async function runAi() {
  controller?.abort()
  controller = new AbortController()
  aiState.value = 'loading'
  aiError.value = ''
  try {
    const d = store.destination
    aiRaw.value = await aiCheck(store.days, { startDate: store.startDate, place: d.placeZh || d.placeEn, config: store.settings.aiSettings || null, signal: controller.signal })
    aiState.value = 'done'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind === 'aborted') { aiState.value = 'idle'; return }
    aiState.value = 'error'
    aiError.value = err.message
  }
}

function applyFix(it: CheckIssue) {
  const ev = store.days[it.dayIndex]?.events.find(e => e.id === it.eventId)
  if (!it.fix || !it.eventId || !ev) return
  if (it.fix.kind === 'shift') {
    store.updateEvent(it.dayIndex, it.eventId, shiftedEvent(ev, it.fix.time))
    notify.add(`「${ev.title}」改成 ${it.fix.time}`, 'success')
  } else if (it.fix.kind === 'transport') {
    const type = it.fix.type
    store.updateEvent(it.dayIndex, it.eventId, {
      transports: (ev.transports || []).map(t => (t.type === 'walk' ? { type, ...(t.note ? { note: t.note } : {}) } : t)),
    })
    notify.add(`「${ev.title}」改搭大眾運輸，記得補上路線`, 'success')
  } else if (it.fix.kind === 'backup') {
    store.moveEventToBackup(it.dayIndex, it.eventId)
    notify.add(`「${ev.title}」移到備案`, 'success')
  }
  // AI 的問題修正後就不再顯示
  if (it.source === 'ai') ignored.add(it.id)
}

const ignore = (it: CheckIssue) => ignored.add(it.id)
const goTo = (it: CheckIssue) => { emit('go', it.dayIndex, it.eventId); emit('close') }
const close = () => emit('close')

defineExpose({ issues })
</script>
