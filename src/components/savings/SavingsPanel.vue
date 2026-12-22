<template>
  <!-- 行程體檢的「省錢」分頁：車資整理、票券試算 -->
  <div class="flex flex-col gap-4" data-test="savings">
    <div v-if="!legs.length" class="py-10 text-center text-[#6E695F]" data-test="savings-empty">
      <div class="font-bold">還沒有搭車的段落</div>
      <p class="text-sm mt-1">在行程裡填好「怎麼到這裡」（電車、公車、特急、船），這裡就能算周遊券划不划算。</p>
    </div>

    <template v-else>
      <section class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3" data-test="savings-fares">
        <div class="flex items-end gap-3">
          <div class="flex-1 min-w-0">
            <div class="text-xs text-[#6E695F]">這趟搭車 {{ legs.length }} 段，單買每人</div>
            <div class="text-2xl font-black tabular-nums" data-test="savings-total">{{ money(total) }}</div>
          </div>
          <button type="button" class="h-9 px-3 rounded-full bg-[#F4F0E4] text-sm font-bold" :aria-expanded="faresOpen" data-test="savings-fares-toggle" @click="faresOpen = !faresOpen">{{ faresOpen ? '收起' : '看票價' }}</button>
        </div>
        <p v-if="missing.length" class="mt-1 text-sm text-[#B4533A]" data-test="savings-missing">有 {{ missing.length }} 段還沒有票價，補上會算得更準。</p>

        <div v-if="faresOpen" class="mt-3 flex flex-col gap-2">
          <label v-for="l in legs" :key="l.key" class="flex items-start gap-3 text-sm">
            <span class="flex-1 min-w-0">
              <span class="text-xs text-[#8A8478]">Day {{ l.dayIndex + 1 }}</span> {{ l.route }}
              <span v-if="l.label" class="block text-xs text-[#8A8478]">{{ l.label }}</span>
              <span v-if="passName(l.passId)" class="block text-xs text-[#4F6234]">用「{{ passName(l.passId) }}」搭</span>
              <span v-if="notes[l.key] || (l.fareAi && draft[l.key] === undefined)" class="block text-xs text-[#8A6A06]">AI 估價{{ notes[l.key] ? `：${notes[l.key]}` : '' }}</span>
            </span>
            <input :value="draft[l.key] ?? (l.fare ? Math.round(l.fare) : '')" type="number" inputmode="decimal" min="0" :disabled="!store.canEditTrip" placeholder="票價" :aria-label="`${l.route} 票價`"
              class="w-24 h-9 px-2 rounded-lg border bg-white text-right tabular-nums" :class="draft[l.key] !== undefined ? 'border-[#E6B422]' : 'border-[#E8E1CF]'" data-test="savings-fare" @input="onFare(l.key, $event)" />
          </label>
          <SearchSuggestions v-if="Object.keys(notes).length" feature="pass-fares" show-sources />
        </div>
        <p v-if="fareMessage" class="mt-2 text-sm" :class="fareError ? 'text-red-600' : 'text-[#6E695F]'" data-test="savings-fare-message">{{ fareMessage }}</p>
        <div v-if="store.canEditTrip && (dirty || (missing.length && aiAvailable))" class="mt-3 flex gap-2">
          <button v-if="dirty" type="button" class="flex-1 h-10 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="savings-fares-save" @click="saveFares">存這些票價</button>
          <button v-else type="button" class="flex-1 h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="fareLoading" data-test="savings-ai-fares" @click="askFares">
            <font-awesome-icon :icon="fareLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="fareLoading" class="mr-1" />{{ fareLoading ? '查票價中…' : 'AI 補票價（1 次 AI）' }}
          </button>
        </div>
      </section>

      <section class="flex flex-col gap-2">
        <h4 class="text-sm font-black text-[#55504A]">我的票券</h4>
        <p v-if="!store.passes.length && !form" class="text-sm text-[#6E695F]">還沒有票券。自己加一張，或讓 AI 找適合這趟的。</p>
        <template v-for="r in saved" :key="r.pass.id">
          <PassForm v-if="form?.id === r.pass.id" :initial="r.pass" @save="saveForm" @cancel="form = null" />
          <PassCard v-else :pass="r.pass" :price="r.price" :plan="r.plan" :cover="r.cover" :legs="legs" :day-count="store.days.length" :people="people" :can-edit="store.canEditTrip"
            :start-day="starts[r.pass.id]" :money="money" @toggle="toggleSaved(r.pass, r.cover, $event)" @start="starts[r.pass.id] = $event">
            <template v-if="store.canEditTrip" #actions>
              <button type="button" class="chip" data-test="pass-edit" @click="form = { id: r.pass.id }">{{ r.price ? '修改' : '補票價' }}</button>
              <button v-if="r.price && r.plan?.keys.length && !r.applied" type="button" class="chip chip-main" data-test="pass-apply" @click="apply(r.pass, r.plan.keys)">{{ r.bound ? '更新套用' : '套用到行程' }}</button>
              <button v-if="r.bound" type="button" class="chip" data-test="pass-unapply" @click="unapply(r.pass)">取消套用</button>
            </template>
          </PassCard>
        </template>
        <PassForm v-if="form && !form.id" :initial="form.initial" save-label="核對好了，存起來" @save="saveForm" @cancel="form = null" />
        <button v-else-if="store.canEditTrip" type="button" class="h-10 rounded-xl border border-dashed border-[#D8D2C2] text-sm font-bold text-[#6E695F]" data-test="pass-add" @click="form = {}">自己加一張票券</button>
      </section>

      <section class="flex flex-col gap-2">
        <h4 class="text-sm font-black text-[#55504A]">AI 找票券</h4>
        <p class="text-sm text-[#6E695F]">AI 會上網找適合這趟的周遊券、一日券，划不划算由 App 照你的車資算。結果只有你看得到，核對過再存。</p>
        <button v-if="aiAvailable" type="button" class="h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="findLoading" data-test="pass-find" @click="askPasses">
          <font-awesome-icon :icon="findLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="findLoading" class="mr-1" />{{ findLoading ? '找票券中，大約 30 秒…' : candidates ? '再找一次（1 次 AI）' : 'AI 找票券（1 次 AI）' }}
        </button>
        <p v-else class="text-sm text-[#6E695F]">要先在「設定 → AI 助手」開通。</p>
        <p v-if="findError" class="text-sm text-red-600" data-test="pass-find-error">{{ findError }}</p>
        <p v-if="candidates && !candidates.length" class="text-sm text-[#6E695F]" data-test="pass-find-none">沒找到適合的票券，單買應該就好。</p>
        <PassCard v-for="r in found" :key="r.pass.name" :pass="r.pass" :price="r.price" :plan="r.plan" :cover="r.cover" :legs="legs" :day-count="store.days.length" :people="people" can-edit
          :start-day="starts[r.pass.name]" :money="money" @toggle="toggleFound(r.pass, $event)" @start="starts[r.pass.name] = $event">
          <template v-if="store.canEditTrip" #actions>
            <span v-if="store.passes.some(p => p.name === r.pass.name)" class="chip">已存</span>
            <button v-else type="button" class="chip chip-main" data-test="pass-pick" @click="pick(r.pass)">核對後存</button>
          </template>
        </PassCard>
        <SearchSuggestions v-if="candidates" feature="pass-find" show-sources />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, reactive, ref } from 'vue'
import SearchSuggestions from '../SearchSuggestions.vue'
import PassCard from './PassCard.vue'
import PassForm from './PassForm.vue'
import type { TransportPass } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError } from '../../services/geminiClient'
import { findPasses, guessFares, passSearch, type PassAiCtx, type PassCandidate } from '../../services/passAi'
import { bestPlan, collectLegs, defaultCover, passPrice } from '../../utils/passCalc'
import { convertAmount } from '../../utils/eventForm'
import { dayIsoDate } from '../../utils/today'

const store = useTripStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const base = computed(() => (store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'))
const people = computed(() => Math.max(1, store.travelers.length))
const legs = computed(() => collectLegs(store.days, base.value, store.currencies))
const total = computed(() => legs.value.reduce((s, l) => s + l.fare, 0))
const missing = computed(() => legs.value.filter(l => !l.fare))
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
const passName = (id?: string) => (id ? store.passes.find(p => p.id === id)?.name : '')

const controller = new AbortController()
onUnmounted(() => controller.abort())
const ctx = (): PassAiCtx => ({
  config: store.settings.aiSettings,
  place: store.destination.placeZh || store.destination.placeEn,
  dates: store.startDate ? store.days.map((_, i) => dayIsoDate(store.startDate, i)) : [],
  people: people.value,
  currency: base.value,
  signal: controller.signal,
})

// ===== 票價 =====
const faresOpen = ref(false)
const draft = reactive<Record<string, number>>({})
/** AI 補的票價怎麼算的；手動改過就拿掉 */
const notes = reactive<Record<string, string>>({})
const dirty = computed(() => Object.keys(draft).length > 0)
const fareLoading = ref(false)
const fareMessage = ref('')
const fareError = ref(false)

function onFare(key: string, e: Event) {
  draft[key] = Math.max(0, Number((e.target as HTMLInputElement).value) || 0)
  delete notes[key]
}

async function askFares() {
  fareLoading.value = true
  fareMessage.value = ''
  fareError.value = false
  const asked = missing.value
  try {
    const got = await guessFares(asked, ctx())
    for (const g of got) {
      draft[g.key] = g.fare
      notes[g.key] = g.note || 'AI 查到的'
    }
    faresOpen.value = true
    const left = asked.length - got.length
    fareMessage.value = got.length ? `補了 ${got.length} 段，看過沒問題再存。${left ? `還有 ${left} 段查不到，要自己填。` : ''}` : '查不到這幾段的票價，要自己填。'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind === 'aborted') return
    fareError.value = true
    fareMessage.value = err.message
  } finally {
    fareLoading.value = false
  }
}

function saveFares() {
  const cur = new Map(legs.value.map(l => [l.key, l.currency]))
  store.setLegFares(Object.entries(draft).map(([key, fare]) => {
    const to = cur.get(key)
    return { key, fare: to && to !== base.value ? convertAmount(fare, base.value, to, store.currencies) : fare, ai: !!notes[key] }
  }))
  for (const k of Object.keys(draft)) delete draft[k]
  for (const k of Object.keys(notes)) delete notes[k]
  fareMessage.value = ''
  notify.add('票價存好了', 'success')
}

// ===== 試算 =====
const starts = reactive<Record<string, number | undefined>>({})
const evaluate = <T extends Omit<TransportPass, 'id' | 'imageUrl'>>(pass: T, cover: Set<string>, startDay?: number) => {
  const price = passPrice(pass, base.value, store.currencies)
  return { pass, cover, price, plan: price ? bestPlan({ price, days: pass.days, flexible: pass.flexible }, cover, legs.value, store.days.length, startDay) : null }
}
const saved = computed(() => store.passes.map(p => {
  const r = evaluate(p, defaultCover(p, legs.value), starts[p.id])
  const bound = legs.value.filter(l => l.passId === p.id).map(l => l.key)
  const keys = r.plan?.keys || []
  return { ...r, bound: bound.length > 0, applied: bound.length > 0 && bound.length === keys.length && keys.every(k => bound.includes(k)) }
}))

function toggleSaved(pass: TransportPass, cover: Set<string>, key: string) {
  const next = new Set(cover)
  if (!next.delete(key)) next.add(key)
  store.updatePass(pass.id, { coverKeys: [...next] })
}
function apply(pass: TransportPass, keys: string[]) {
  store.bindPassLegs(pass.id, keys)
  notify.add(`${keys.length} 段交通改用「${pass.name}」，預算改算票券的錢`, 'success')
}
function unapply(pass: TransportPass) {
  store.bindPassLegs(pass.id, [])
  notify.add(`「${pass.name}」取消套用，票價改回單買`, 'success')
}

// ===== 新增、修改 =====
const form = ref<{ id?: string; initial?: Partial<TransportPass> } | null>(null)

async function pick(c: PassCandidate) {
  form.value = null
  await nextTick()
  form.value = { initial: { ...c } }
  await nextTick()
  document.querySelector('[data-test="pass-form"]')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
}
function saveForm(pass: Omit<TransportPass, 'id'>) {
  const cur = form.value
  if (cur?.id) store.updatePass(cur.id, pass)
  else store.addPass({ ...pass, ...(cur?.initial?.coverKeys ? { coverKeys: [...cur.initial.coverKeys] } : {}) })
  form.value = null
  notify.add(`「${pass.name}」存好了`, 'success')
}

// ===== AI 找票券 =====
const tripId = computed(() => store.id || '')
const candidates = computed(() => (passSearch.tripId === tripId.value ? passSearch.candidates : null))
const found = computed(() => (candidates.value || []).map(c => evaluate(c, new Set(c.coverKeys), starts[c.name]))
  .sort((a, b) => (b.plan?.saved ?? -Infinity) - (a.plan?.saved ?? -Infinity)))
const findLoading = ref(false)
const findError = ref('')

async function askPasses() {
  findLoading.value = true
  findError.value = ''
  const id = tripId.value
  try {
    const got = await findPasses(legs.value, ctx())
    Object.assign(passSearch, { tripId: id, candidates: got })
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') findError.value = err.message
  } finally {
    findLoading.value = false
  }
}
function toggleFound(c: PassCandidate, key: string) {
  c.coverKeys = c.coverKeys.includes(key) ? c.coverKeys.filter(k => k !== key) : [...c.coverKeys, key]
}
</script>
