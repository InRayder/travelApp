<template>
  <!-- 省錢分頁的「優惠」：已存的，和 AI 找到還沒存的 -->
  <section class="flex flex-col gap-2" data-test="deals">
    <h4 class="font-black">優惠</h4>
    <details v-if="saved.length" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3" data-test="deals-saved">
      <summary class="text-sm font-bold cursor-pointer">行程裡已經有 {{ saved.length }} 個優惠</summary>
      <div class="mt-3 flex flex-col gap-3">
        <div v-for="(s, i) in saved" :key="i">
          <div class="mb-1 text-xs text-[#6E695F]">Day {{ s.dayIndex + 1 }} {{ s.title }}</div>
          <DiscountItem :discount="s.discount" :place="s.title" />
        </div>
      </div>
    </details>
    <template v-if="candidates">
      <div v-for="c in open" :key="c.stopId + c.discount.name" data-test="deal-found">
        <div class="mb-1 text-xs text-[#6E695F]">{{ stopLabel(c.stopId) }}</div>
        <DiscountItem :discount="c.discount" :quote="c.quote" :reference="c.reference" :place="find(c.stopId)?.event.title">
          <button v-if="store.canEditTrip" type="button" class="h-8 px-3 rounded-full bg-[#E6B422] text-xs font-bold" data-test="deal-save" @click="keep(c)">核對後存進這一站</button>
        </DiscountItem>
      </div>
      <p v-if="!candidates.length" class="text-sm text-[#6E695F]" data-test="deals-none">AI 沒找到這趟用得到的優惠。</p>
      <SearchSuggestions feature="deal-find" show-sources />
    </template>
    <p v-if="loading" class="text-sm text-[#6E695F]">最久約 2 分鐘。可以先關掉去做別的，回來就看得到。</p>
    <p v-if="error" class="text-sm text-red-600" data-test="deals-error">{{ error }}</p>
    <button v-if="aiAvailable" type="button" class="h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="loading || !stops.length" data-test="deals-find" @click="ask">
      <font-awesome-icon :icon="loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="loading" class="mr-1" />{{ loading ? '上網找優惠中…' : candidates ? '再找一次（1 次 AI）' : 'AI 找優惠（1 次 AI）' }}
    </button>
    <p class="text-xs text-[#6E695F]">自己拿到的優惠券、折扣碼，在行程點「編輯」那一站就能加。</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import DiscountItem from './DiscountItem.vue'
import SearchSuggestions from '../SearchSuggestions.vue'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError } from '../../services/geminiClient'
import { dealSearch, dealStops, findDeals, type DealCandidate } from '../../services/dealAi'
import { dayIsoDate } from '../../utils/today'

const store = useTripStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const tripId = computed(() => store.id || '')
const stops = computed(() => dealStops(store.days, store.startDate ? store.days.map((_, i) => dayIsoDate(store.startDate, i)) : []))
const saved = computed(() => store.days.flatMap((d, dayIndex) => d.events.flatMap(e => (e.discounts || []).filter(x => x.name).map(discount => ({ dayIndex, title: e.title, discount })))))

const find = (id: string) => {
  for (const [dayIndex, d] of store.days.entries()) {
    const event = d.events.find(e => e.id === id)
    if (event) return { dayIndex, event }
  }
  return null
}
const stopLabel = (id: string) => {
  const s = find(id)
  return s ? `Day ${s.dayIndex + 1} ${s.event.title}` : ''
}

const candidates = computed(() => (dealSearch.tripId === tripId.value ? dealSearch.candidates : null))
/** 還沒存、那一站也還在的 */
const open = computed(() => (candidates.value || []).filter(c => {
  const s = find(c.stopId)
  return s && !s.event.discounts?.some(x => x.name === c.discount.name)
}))
const loading = computed(() => dealSearch.loadingId === tripId.value)
const error = computed(() => (dealSearch.tripId === tripId.value ? dealSearch.error : ''))

async function ask() {
  const id = tripId.value
  Object.assign(dealSearch, { tripId: id, candidates: null, loadingId: id, error: '' })
  let result: Partial<typeof dealSearch>
  try {
    result = { candidates: await findDeals(stops.value, { config: store.settings.aiSettings, place: store.destination.placeZh || store.destination.placeEn, people: Math.max(1, store.travelers.length) }) }
  } catch (e) {
    result = { error: toAiError(e).message }
  }
  if (dealSearch.loadingId === id) Object.assign(dealSearch, result, { loadingId: null })
}

function keep(c: DealCandidate) {
  const s = find(c.stopId)
  if (!s) return
  store.updateEvent(s.dayIndex, c.stopId, { discounts: [...(s.event.discounts || []), { ...c.discount }] })
  notify.add(`存進「${s.event.title}」了`, 'success')
}
</script>
