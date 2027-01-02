<template>
  <!-- 想去池 → AI 依票數排進行程：先預覽，勾選後加入 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="pool-plan">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">{{ poolVisible ? '依票數排進行程' : '把想去的排進行程' }}</h3>
            <p class="text-xs text-[#8A8478]">想去池 {{ candidates.length }} 個地方，越多人想去越優先</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="flex-1 overflow-y-auto px-5 py-3 flex flex-col gap-3 [&>*]:shrink-0">
          <p v-if="!store.days.length" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3">行程還沒有任何一天，先到行程頁加上日期再排。</p>
          <p v-else-if="!candidates.length" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3">攻略都排進行程了，沒有要排的。</p>
          <div v-else-if="loading" class="py-10 flex flex-col items-center gap-3 text-[#6E695F]" data-test="pool-loading">
            <font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl text-[#C99A12]" />
            <span class="text-sm font-bold">AI 正在看哪天順路…</span>
          </div>
          <div v-else-if="error" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3 flex flex-col gap-2" data-test="pool-error">
            <span>{{ error }}</span>
            <button type="button" class="self-start font-bold underline" @click="run">再試一次</button>
          </div>
          <template v-else-if="plan">
            <label v-for="(p, i) in plan.placements" :key="p.key" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 flex gap-3 cursor-pointer" :data-test="`pool-place-${i}`">
              <input v-model="picked[i]" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" />
              <span class="flex-1 min-w-0">
                <span class="text-xs text-[#8A8478]">Day {{ p.dayIndex + 1 }} · {{ store.days[p.dayIndex]?.dateStr }} · {{ p.time }}</span>
                <span class="block font-bold">{{ p.key }}</span>
                <span class="block text-sm text-[#55504A]">{{ p.reason }}</span>
              </span>
              <span class="text-xs shrink-0 flex flex-col items-end gap-0.5 text-[#8A8478]">
                <span v-if="tallyFor(p.key).must"><font-awesome-icon icon="fa-solid fa-star" class="text-[#E6B422]" /> {{ tallyFor(p.key).must }}</span>
                <span v-if="tallyFor(p.key).love"><font-awesome-icon icon="fa-solid fa-heart" class="text-[#C0394B]" /> {{ tallyFor(p.key).love }}</span>
              </span>
            </label>
            <section v-if="plan.skipped.length" class="rounded-2xl bg-[#F6F2E7] px-4 py-3">
              <h4 class="text-sm font-bold mb-1">沒排進去</h4>
              <p v-for="s in plan.skipped" :key="s.key" class="text-sm text-[#55504A]"><span class="font-bold">{{ s.key }}</span>：{{ s.reason }}</p>
            </section>
            <SearchSuggestions feature="pool-plan" />
          </template>
          <!-- 經驗回流：這次要不要參考過去的旅行（改了就重新排） -->
          <label v-if="historyTrips && !loading && (plan || error)" class="flex items-start gap-2.5 rounded-xl border border-[#EDE6D3] bg-white px-3 py-2.5" data-test="pool-use-history">
            <input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422] shrink-0" :checked="useHistory" @change="toggleHistory" />
            <span>
              <span class="block text-sm font-bold">參考我過去的旅行（{{ historyTrips }} 趟）</span>
              <span class="block text-xs text-[#6E695F] mt-0.5">避開踩雷過的地方、照你平常的步調排。改了會重新排（多用 1 次 AI）。</span>
            </span>
          </label>
        </div>

        <footer v-if="plan && plan.placements.length" class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" class="w-full h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="!pickedCount" data-test="pool-apply" @click="apply">
            加入 {{ pickedCount }} 個到行程
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import SearchSuggestions from '../SearchSuggestions.vue'
import { computed, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { poolIdOf, poolVisible, rankPool, tallyOf } from '../../services/ideaPool'
import { planFromPool, type PoolCandidate, type PoolPlan } from '../../services/poolPlanner'
import { toAiError } from '../../services/geminiClient'
import { experience, historyFor, pastTripCount } from '../../services/experience'
import type { Event } from '../../stores/types'

const props = defineProps<{ isOpen: boolean; /** 只排這幾篇；沒給就排狀態是「想去」的 */ only?: string[] }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()

const loading = ref(false)
const error = ref('')
const plan = ref<PoolPlan | null>(null)
const picked = ref<boolean[]>([])
let controller: AbortController | null = null

const tallyFor = (key: string) => {
  const g = store.attractionGuides[key]
  return tallyOf(g ? poolIdOf(key, g) : key)
}

const candidates = computed<PoolCandidate[]>(() => {
  const want = Object.entries(store.attractionGuides).filter(([key, g]) => props.only ? props.only.includes(key) : g.status === 'want_to_go').map(([key, guide]) => ({ key, guide }))
  return rankPool(want).slice(0, 30).map(({ key, guide }) => {
    const t = tallyOf(poolIdOf(key, guide))
    return { key, guide, love: t.love, must: t.must, no: t.no.length }
  })
})

async function run() {
  if (!candidates.value.length || !store.days.length) return
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  error.value = ''
  plan.value = null
  try {
    const r = await planFromPool({
      config: store.settings.aiSettings, place: store.destination.placeZh, days: store.days, candidates: candidates.value, signal: controller.signal,
      history: historyFor(current(), useHistory.value),
    })
    plan.value = r
    picked.value = r.placements.map(() => true)
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') error.value = err.message
  } finally {
    loading.value = false
  }
}

// 經驗回流：預設參考，這次可以取消
const useHistory = ref(true)
const current = () => ({ id: store.id || '', title: store.title, startDate: store.startDate })
const historyTrips = computed(() => (experience.useHistory ? pastTripCount(current()) : 0))
const toggleHistory = () => {
  useHistory.value = !useHistory.value
  run()
}

watch(() => props.isOpen, open => { if (open) run() })

const pickedCount = computed(() => picked.value.filter(Boolean).length)

const apply = () => {
  if (!plan.value || !store.guardEdit()) return
  let n = 0
  plan.value.placements.forEach((p, i) => {
    const guide = store.attractionGuides[p.key]
    if (!picked.value[i] || !guide || !store.days[p.dayIndex]) return
    const ev: Event = {
      id: crypto.randomUUID(),
      title: p.key,
      location: guide.location?.name || p.key,
      category: p.category,
      ...(p.kind ? { kind: p.kind } : {}),
      time: p.time,
      cost: 0,
      notes: p.reason,
      linkedGuide: p.key,
      ...(guide.location?.coordinates ? { lat: guide.location.coordinates[0], lng: guide.location.coordinates[1] } : {}),
    }
    store.addEvent(p.dayIndex, ev)
    store.updateGuide(p.key, { ...guide, status: 'planned' })
    n++
  })
  notify.add(`已把 ${n} 個景點排進行程`, 'success')
  close()
}

const close = () => {
  controller?.abort()
  emit('close')
}
</script>
