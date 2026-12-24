<template>
  <!-- 這趟的地點類型：依類型分組，看不出來的放最後，可以逐站改 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="kind-sheet">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div class="relative w-full sm:max-w-lg max-h-[90dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="這趟的地點類型">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">這趟的地點類型</h3>
            <p class="text-xs text-[#6E695F]" data-test="kind-summary">{{ groups.length ? `${groups.length} 種類型，${known} 站` : '還沒有看得出類型的站' }}</p>
          </div>
          <button type="button" class="w-10 h-10 rounded-full text-[#6E695F] hover:bg-[#F6F3EA]" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 pt-1 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-4">
          <section v-for="g in sections" :key="g.id" :data-test="`kind-group-${g.id}`">
            <h4 class="flex items-center gap-2 mb-1.5 font-black text-[15px]">
              <KindIcon v-if="g.kind" :kind="g.kind" class="w-9 h-9" />{{ g.name }}<span class="text-xs font-bold text-[#6E695F]">{{ g.stops.length }} 站</span>
            </h4>
            <p v-if="g.id === 'unknown'" class="text-xs text-[#6E695F] mb-2">名稱看不出是哪一種。可以自己選，不選也沒關係。</p>
            <button v-if="g.id === 'unknown' && aiAvailable && canEdit" type="button" :disabled="loading"
              class="w-full min-h-11 mb-2 px-3 py-2 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60" data-test="kind-ai" @click="runAi">
              <font-awesome-icon :icon="loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="loading" />{{ loading ? 'AI 正在分類…' : `AI 幫我分這 ${g.stops.length} 站（1 次 AI）` }}
            </button>
            <p v-if="g.id === 'unknown' && message" class="text-xs mb-2 text-[#8A3B22]" role="status" data-test="kind-ai-message">{{ message }}</p>
            <ul class="rounded-2xl bg-white border border-[#EDE6D3] divide-y divide-[#F1EBDB]">
              <li v-for="s in g.stops" :key="s.event.id">
                <div class="flex items-center">
                  <button type="button" class="flex-1 min-w-0 min-h-12 pl-3.5 py-2 text-left" @click="emit('go', s.dayIndex, s.event.id)">
                    <span class="block text-sm font-bold truncate">{{ s.event.title }}</span>
                    <span class="block text-[11px] text-[#6E695F]">Day {{ s.dayIndex + 1 }}<template v-if="s.event.time">・{{ s.event.time }}</template></span>
                  </button>
                  <button v-if="canEdit" type="button" class="shrink-0 h-11 px-3.5 text-xs font-bold text-[#8A6A06]" :aria-expanded="editing === s.event.id" :aria-label="`${s.event.title}：更改類型`" :data-test="`kind-edit-${s.event.id}`" @click="editing = editing === s.event.id ? '' : s.event.id!">{{ editing === s.event.id ? '收起' : g.kind ? '更改' : '選類型' }}</button>
                </div>
                <KindGrid v-if="editing === s.event.id" class="px-3 pb-3" :model-value="s.event.kind" :guess="guessKind(s.event)" @update:model-value="v => set(s, v)" />
              </li>
            </ul>
          </section>
          <p v-if="!sections.length" class="py-8 text-center text-sm text-[#6E695F]">行程裡還沒有景點。加幾站進來，就會自動分好類型。</p>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, toRef, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { PLACE_KINDS, type PlaceKind } from '../../data/placeKinds'
import { toAiError } from '../../services/geminiClient'
import { classifyStops } from '../../services/kindAi'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { guessKind, kindOf } from '../../utils/placeKind'
import KindGrid from './KindGrid.vue'
import KindIcon from './KindIcon.vue'

interface Stop { dayIndex: number; event: Event }

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'go', dayIndex: number, eventId?: string): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const aiAvailable = useAiAvailable()
const canEdit = computed(() => store.canEditTrip)

const stops = computed<Stop[]>(() => store.days.flatMap((d, dayIndex) => (d.events || []).map(event => ({ dayIndex, event }))))
const groups = computed(() => PLACE_KINDS
  .map(k => ({ id: k.id as string, kind: k.id as PlaceKind | null, name: k.name as string, stops: stops.value.filter(s => kindOf(s.event) === k.id) }))
  .filter(g => g.stops.length))
const known = computed(() => groups.value.reduce((n, g) => n + g.stops.length, 0))
/** 只列景點：餐廳、住宿本來就很少算得上，不用逼人分類 */
const unknown = computed(() => stops.value.filter(s => s.event.category === 'fun' && !s.event.kind && !guessKind(s.event)))
const none = computed(() => stops.value.filter(s => s.event.kind === 'none' && s.event.category !== 'transport' && s.event.category !== 'flight'))
const sections = computed(() => [
  ...groups.value,
  ...(unknown.value.length ? [{ id: 'unknown', kind: null, name: '還沒有類型', stops: unknown.value }] : []),
  ...(none.value.length ? [{ id: 'none', kind: null, name: '都不是', stops: none.value }] : []),
])

const editing = ref('')
const set = (s: Stop, kind: Event['kind']) => {
  store.updateEvent(s.dayIndex, s.event.id!, { kind })
  editing.value = ''
}

const loading = ref(false)
const message = ref('')
let ctl: AbortController | null = null
async function runAi() {
  const list = unknown.value
  const tripId = store.id
  if (loading.value || !list.length) return
  ctl = new AbortController()
  const mine = ctl
  loading.value = true
  message.value = ''
  try {
    const kinds = await classifyStops(store.destination.placeZh, list.map(s => s.event), { config: store.settings.aiSettings || null, signal: mine.signal })
    // 等的時候可能切換行程、或自己先選好了
    if (mine.signal.aborted || store.id !== tripId) return
    let n = 0
    list.forEach((s, i) => {
      const now = store.days[s.dayIndex]?.events.find(e => e.id === s.event.id)
      if (!kinds[i] || !now || now.kind) return
      store.updateEvent(s.dayIndex, s.event.id!, { kind: kinds[i]! })
      n++
    })
    message.value = n ? (unknown.value.length ? `分好 ${n} 站，剩下的 AI 覺得都不是這些類型。` : '') : 'AI 覺得這些都不是這 20 種類型。'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') message.value = err.message
  } finally {
    if (ctl === mine) loading.value = false
  }
}
watch(() => props.isOpen, open => { if (!open) { ctl?.abort(); loading.value = false; message.value = ''; editing.value = '' } })
onUnmounted(() => ctl?.abort())
</script>
