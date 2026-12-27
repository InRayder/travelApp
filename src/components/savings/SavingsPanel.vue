<template>
  <!-- 行程體檢的「省錢」分頁：票券試算、車資整理、優惠、刷哪張卡 -->
  <div class="flex flex-col gap-4" data-test="savings">
    <div v-if="!legs.length" class="py-10 text-center text-[#6E695F]" data-test="savings-empty">
      <div class="font-bold">還沒有搭車的段落</div>
      <p class="text-sm mt-1">在行程裡填好「怎麼到這裡」（電車、公車、特急、船），這裡就能算周遊券划不划算。</p>
    </div>

    <template v-else>
      <!-- 結論：總共省多少、該買哪張 -->
      <section class="rounded-2xl px-5 py-4" :class="combo.saved > 0 ? 'bg-[#4F6234] text-white' : 'bg-[#F1ECDD]'" data-test="savings-answer">
        <template v-if="combo.saved > 0">
          <div class="text-sm">{{ people > 1 ? `${people} 人共省` : '可以省' }}</div>
          <div class="text-4xl font-black tabular-nums leading-tight mt-1" data-test="savings-amount">{{ money(combo.saved * people) }}</div>
          <div class="text-sm"><template v-if="people > 1">每人省 {{ money(combo.saved) }}，</template>{{ pickNames }}</div>
          <div class="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm tabular-nums" data-test="savings-compare">
            <span>全部單買</span><span class="h-2.5 rounded-full bg-white/40"></span><span class="text-right">{{ money(combo.single * people) }}</span>
            <span class="font-bold">照建議買</span><span><span class="block h-2.5 rounded-full bg-[#F3D06B]" :style="{ width: `${Math.max(4, (combo.best / combo.single) * 100)}%` }"></span></span><span class="text-right font-bold">{{ money(combo.best * people) }}</span>
          </div>
          <button v-if="canApplyBest" type="button" class="mt-3 w-full h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] text-sm font-black" data-test="savings-apply-best" @click="applyBest">照這樣套用到行程</button>
          <div v-else-if="bestApplied" class="mt-3 text-sm font-bold" data-test="savings-applied"><font-awesome-icon icon="fa-solid fa-check" class="mr-1" />已經套用到行程</div>
          <div v-else-if="store.canEditTrip" class="mt-3 text-sm" data-test="savings-check-first">先核對下面標「建議買」的票券，存起來就能套用。</div>
        </template>
        <template v-else-if="judged">
          <div class="text-2xl font-black" data-test="savings-none">單買就是最省的</div>
          <div class="text-sm text-[#55504A] mt-1">下面的票券都不划算。{{ people > 1 ? `${people} 人` : '' }}單買共 {{ money(total * people) }}。</div>
        </template>
        <template v-else>
          <div class="text-sm text-[#6E695F]">{{ people > 1 ? `${people} 人` : '' }}單買共</div>
          <div class="text-3xl font-black tabular-nums" data-test="savings-single">{{ money(total * people) }}</div>
          <div class="text-sm text-[#55504A] mt-1">加一張票券，馬上看能省多少。</div>
        </template>
        <button v-if="missing.length" type="button" class="mt-2 text-xs underline text-left" data-test="savings-missing" @click="showFares">還有 {{ missing.length }} 段沒票價，先當 0 元算。補上會更準</button>
      </section>

      <section class="flex flex-col gap-2" data-test="savings-passes">
        <template v-for="r in rows" :key="r.id">
          <PassForm v-if="r.saved && form?.id === r.id" :initial="r.saved" @save="saveForm" @cancel="form = null" />
          <PassCard v-else :pass="r.pass" :price="r.price" :plan="r.plan" :cover="r.cover" :legs="legs" :day-count="store.days.length" :people="people" :can-edit="!r.saved || store.canEditTrip"
            :start-day="starts[r.id]" :money="money" :verdict="r.verdict" :tag="r.tag"
            @toggle="r.saved ? toggleSaved(r.saved, r.cover, $event) : toggleFound(r.found!, $event)" @start="starts[r.id] = $event">
            <template v-if="store.canEditTrip && r.found && r.verdict === 'buy'" #main>
              <button type="button" class="flex-1 h-10 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="pass-pick" @click="pick(r.found)">核對後存</button>
            </template>
            <template v-if="store.canEditTrip" #actions>
              <button v-if="r.found && r.verdict !== 'buy'" type="button" class="chip" data-test="pass-pick" @click="pick(r.found)">核對後存</button>
              <template v-if="r.saved">
                <button type="button" class="chip" data-test="pass-edit" @click="form = { id: r.id }">{{ r.price ? '修改' : '補票價' }}</button>
                <button v-if="r.price && r.plan?.keys.length && !r.applied" type="button" class="chip" data-test="pass-apply" @click="apply(r.saved, r.plan.keys)">{{ r.bound ? '更新套用' : '套用這張' }}</button>
                <button v-if="r.bound" type="button" class="chip" data-test="pass-unapply" @click="unapply(r.saved)">取消套用</button>
              </template>
            </template>
          </PassCard>
        </template>
        <SearchSuggestions v-if="candidates" feature="pass-find" show-sources />
        <p v-if="candidates && !candidates.length" class="text-sm text-[#6E695F]" data-test="pass-find-none">AI 沒找到適合的票券，單買應該就好。</p>
        <p v-if="findLoading" class="text-sm text-[#6E695F]" data-test="pass-find-wait">要查好幾個網站，最久約 2 分鐘。可以先關掉去做別的，回來就看得到。</p>
        <p v-if="findError" class="text-sm text-red-600" data-test="pass-find-error">{{ findError }}</p>
        <PassForm v-if="form && !form.id" :initial="form.initial" :save-label="form.initial ? '核對好了，存起來' : undefined" @save="saveForm" @cancel="form = null" />
        <div v-else class="flex gap-2">
          <button v-if="aiAvailable" type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="findLoading" data-test="pass-find" @click="askPasses">
            <font-awesome-icon :icon="findLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="findLoading" class="mr-1" />{{ findLoading ? '上網找票券中…' : candidates ? '再找一次（1 次 AI）' : 'AI 找票券（1 次 AI）' }}
          </button>
          <button v-if="store.canEditTrip" type="button" class="h-11 px-4 rounded-xl bg-white border border-[#EDE6D3] text-sm font-bold" :class="aiAvailable ? '' : 'flex-1'" data-test="pass-add" @click="form = {}">自己加一張</button>
        </div>
      </section>

      <section ref="faresEl" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3" data-test="savings-fares">
        <div class="flex items-center gap-3">
          <div class="flex-1 min-w-0">
            <div class="text-sm font-bold">各段車資</div>
            <div class="text-xs text-[#6E695F]">搭車 {{ legs.length }} 段，單買每人 {{ money(total) }}</div>
          </div>
          <button type="button" class="h-9 px-3 rounded-full bg-[#F4F0E4] text-sm font-bold" :aria-expanded="faresOpen" data-test="savings-fares-toggle" @click="faresOpen = !faresOpen">{{ faresOpen ? '收起' : '看票價' }}</button>
        </div>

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
            <font-awesome-icon :icon="fareLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="fareLoading" class="mr-1" />{{ fareLoading ? '查票價中，最久約 2 分鐘…' : 'AI 補票價（1 次 AI）' }}
          </button>
        </div>
      </section>
    </template>

    <button type="button" class="w-full min-h-12 px-4 rounded-2xl bg-white border border-[#EDE6D3] flex items-center gap-3 text-left text-sm" data-test="savings-open-passes" @click="store.setSettingsOpen(true, 'passes')">
      <font-awesome-icon icon="fa-solid fa-ticket" class="text-[#8A6A00]" />
      <span class="flex-1 min-w-0"><b>我的周遊券</b>：照片、期限、官網</span>
      <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#8A8478]" />
    </button>

    <DealsSection />

    <section v-if="base !== 'TWD'" class="flex flex-col gap-2" data-test="savings-cards">
      <h4 class="font-black">刷哪張卡</h4>
      <MyCards />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, reactive, ref } from 'vue'
import SearchSuggestions from '../SearchSuggestions.vue'
import PassCard, { type Verdict } from './PassCard.vue'
import PassForm from './PassForm.vue'
import DealsSection from './DealsSection.vue'
import MyCards from '../cards/MyCards.vue'
import type { TransportPass } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError } from '../../services/geminiClient'
import { findPasses, guessFares, passSearch, type PassAiCtx, type PassCandidate } from '../../services/passAi'
import { bestCombo, bestPlan, collectLegs, defaultCover, passPrice } from '../../utils/passCalc'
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
const faresEl = ref<HTMLElement | null>(null)
async function showFares() {
  faresOpen.value = true
  await nextTick()
  faresEl.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}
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
/** 已存的和 AI 找到還沒存的一起比（同名的已經存了就不重複列） */
const all = computed(() => [
  ...saved.value.map(r => ({ ...r, id: r.pass.id, saved: r.pass as TransportPass | undefined, found: undefined as PassCandidate | undefined })),
  ...(candidates.value || []).filter(c => !store.passes.some(p => p.name === c.name))
    .map(c => ({ ...evaluate(c, new Set(c.coverKeys), starts[c.name]), id: c.name, saved: undefined, found: c, bound: false, applied: false })),
])
const combo = computed(() => bestCombo(all.value.map(r => r.plan), legs.value))
const judged = computed(() => all.value.some(r => r.plan?.keys.length))
const rows = computed(() => all.value.map((r, i) => {
  const verdict: Verdict = combo.value.picks.includes(i) ? 'buy' : r.plan?.keys.length ? 'skip' : 'unknown'
  const tag = [
    r.saved ? (r.bound ? '行程正在用' : '') : 'AI 找到，還沒存',
    verdict === 'skip' && r.plan!.saved > 0 ? '跟建議的票券重複' : '',
  ].filter(Boolean).join('・')
  return { ...r, verdict, tag }
}).sort((a, b) => Number(b.verdict === 'buy') - Number(a.verdict === 'buy') || (b.plan?.saved ?? -Infinity) - (a.plan?.saved ?? -Infinity)))
const pickNames = computed(() => {
  const names = combo.value.picks.map(i => `「${all.value[i].pass.name}」`)
  return names.length > 1 ? `買這 ${names.length} 張票券` : `買${names[0] || ''}`
})

/** 建議的組合：每張已存的票券該綁哪幾段（沒被建議的是空的） */
const wanted = computed(() => new Map(store.passes.map((p, i) => [p.id, [...combo.value.legs].filter(([, x]) => x === i).map(([k]) => k)])))
const bestApplied = computed(() => combo.value.picks.every(i => all.value[i].saved)
  && legs.value.every(l => !l.passId || !store.passes.find(p => p.id === l.passId)?.price || !wanted.value.has(l.passId) || wanted.value.get(l.passId)!.includes(l.key))
  && [...combo.value.legs].every(([k, i]) => legs.value.find(l => l.key === k)?.passId === all.value[i].id))
const canApplyBest = computed(() => store.canEditTrip && !bestApplied.value && combo.value.picks.every(i => all.value[i].saved))
function applyBest() {
  // 沒填票價的票券沒辦法判斷，維持原本的綁定
  for (const [id, keys] of wanted.value) if (keys.length || store.passes.find(p => p.id === id)?.price) store.bindPassLegs(id, keys)
  notify.add('套用好了，預算改算票券的錢', 'success')
}
const findLoading = computed(() => passSearch.loadingId === tripId.value)
const findError = computed(() => (passSearch.tripId === tripId.value ? passSearch.error : ''))

async function askPasses() {
  const id = tripId.value
  Object.assign(passSearch, { tripId: id, candidates: null, loadingId: id, error: '' })
  let result: Partial<typeof passSearch>
  try {
    // 關掉畫面也繼續查，回來就看得到
    result = { candidates: await findPasses(legs.value, { ...ctx(), signal: undefined }) }
  } catch (e) {
    result = { error: toAiError(e).message }
  }
  // 查到一半換去別的行程又重查了，就不要蓋掉
  if (passSearch.loadingId === id) Object.assign(passSearch, result, { loadingId: null })
}
function toggleFound(c: PassCandidate, key: string) {
  c.coverKeys = c.coverKeys.includes(key) ? c.coverKeys.filter(k => k !== key) : [...c.coverKeys, key]
}
</script>
