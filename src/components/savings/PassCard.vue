<template>
  <!-- 一張票券的試算結果（已存的、AI 找到的候選都用這張） -->
  <article class="rounded-2xl bg-white border overflow-hidden" :class="verdict === 'buy' ? 'border-[#8FA177]' : 'border-[#EDE6D3]'" data-test="pass-card">
    <button type="button" class="w-full px-4 py-3 flex items-center gap-3 text-left" :aria-expanded="open" data-test="pass-toggle" @click="open = !open">
      <span class="w-14 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0" data-test="pass-verdict"
        :class="verdict === 'buy' ? 'bg-[#4F6234] text-white' : 'bg-[#F1ECDD] text-[#6E695F]'">{{ VERDICT[verdict] }}</span>
      <span class="flex-1 min-w-0">
        <span class="block font-bold leading-snug">{{ pass.name }}</span>
        <span v-if="tag" class="block text-xs text-[#8A6A06]">{{ tag }}</span>
      </span>
      <span v-if="plan && plan.keys.length" class="text-right shrink-0" data-test="pass-result">
        <span class="block font-black tabular-nums" :class="plan.saved > 0 ? 'text-[#4F6234]' : 'text-[#8A8478]'">{{ plan.saved ? `${plan.saved > 0 ? '省' : '多花'} ${money(Math.abs(plan.saved) * people)}` : '打平' }}</span>
      </span>
      <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs text-[#C9BF9F] shrink-0 transition-transform" :class="open ? 'rotate-180' : ''" />
    </button>
    <div class="px-4 pb-3 flex flex-col gap-2">
      <p v-if="pass.covers" class="text-xs text-[#6E695F]" data-test="pass-covers-text">可搭：{{ pass.covers }}</p>
      <div class="flex"><PassSiteLink :pass="pass" /></div>
      <div v-if="$slots.main" class="flex"><slot name="main" /></div>
    </div>

    <div v-if="open" class="px-4 pb-4 flex flex-col gap-2" data-test="pass-detail">
      <p v-if="!price" class="text-sm text-[#6E695F]">補上票價就能試算。</p>
      <p v-else-if="!plan?.keys.length" class="text-sm text-[#6E695F]" data-test="pass-no-cover">還沒有能搭的交通段，在下面勾選。</p>
      <dl v-else class="text-sm grid grid-cols-[1fr_auto] gap-y-1 tabular-nums" data-test="pass-math">
        <dt>{{ daysText }}的 {{ plan.keys.length }} 段單買</dt><dd class="text-right">{{ money(plan.fares) }}</dd>
        <dt>票券</dt><dd class="text-right">{{ money(price) }}</dd>
        <dt class="font-bold">每人{{ plan.saved >= 0 ? '省' : '多花' }}</dt><dd class="text-right font-bold">{{ money(Math.abs(plan.saved)) }}</dd>
      </dl>
      <p v-if="plan?.missing" class="text-xs text-[#B4533A]" data-test="pass-missing">其中 {{ plan.missing }} 段沒有票價，先當 0 元算。</p>
      <p v-if="pass.conditions" class="text-xs text-[#6E695F]">條件：{{ pass.conditions }}</p>
      <div class="flex flex-wrap gap-2">
        <a v-if="reference" :href="reference" target="_blank" rel="noopener noreferrer" class="chip max-w-full" data-test="pass-reference-link"><span class="truncate">參考網頁 {{ hostOf(reference) }}</span></a>
        <a :href="searchUrl" target="_blank" rel="noopener noreferrer" class="chip" data-test="pass-search-link">Google 查票價</a>
        <slot name="actions" />
      </div>
      <div class="border-t border-[#F4F0E4] pt-3 flex flex-col gap-2" data-test="pass-legs">
      <label v-if="!pass.flexible && dayCount > 1" class="flex items-center gap-2 text-sm">從哪天開始用
        <select :value="startDay ?? ''" class="h-9 px-2 rounded-lg border border-[#E8E1CF] bg-white text-sm" data-test="pass-start" @change="onStart">
          <option value="">最划算的</option>
          <option v-for="i in dayCount" :key="i" :value="i - 1">Day {{ i }}</option>
        </select>
      </label>
      <label v-for="l in legs" :key="l.key" class="flex items-start gap-2 text-sm" :class="used.has(l.key) ? '' : 'text-[#8A8478]'">
        <input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422] shrink-0" :checked="cover.has(l.key)" :disabled="!canEdit" data-test="pass-leg" @change="emit('toggle', l.key)" />
        <span class="flex-1 min-w-0">
          <span class="text-xs text-[#8A8478]">Day {{ l.dayIndex + 1 }}</span> {{ l.route }}
          <span v-if="l.label" class="block text-xs text-[#8A8478]">{{ l.label }}</span>
          <span v-if="cover.has(l.key) && !used.has(l.key)" class="block text-xs text-[#B4533A]">能搭，但不在使用的日子裡</span>
        </span>
        <span class="tabular-nums shrink-0">{{ l.fare ? money(l.fare) : '沒票價' }}</span>
      </label>
      <p class="text-xs text-[#8A8478]">打勾＝這張票券能搭。不對就改，會馬上重算。</p>
      </div>
    </div>
    <p v-if="stale" class="px-4 pb-3 text-xs text-[#B4533A]" data-test="pass-stale">{{ checkedAgo }} 天前核對的，票價可能變了，買之前再看一次。</p>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TransportPass } from '../../stores/types'
import PassSiteLink from './PassSiteLink.vue'
import { STALE_DAYS, checkedDaysAgo, hostOf, type PassLeg, type PassPlan } from '../../utils/passCalc'
import { safeUrl } from '../../utils/lastTrain'

export type Verdict = 'buy' | 'skip' | 'unknown'
const VERDICT: Record<Verdict, string> = { buy: '建議買', skip: '不用買', unknown: '缺資料' }

const props = defineProps<{
  /** reference：AI 看到票價的網頁（不是官網時才有） */
  pass: Omit<TransportPass, 'id' | 'imageUrl'> & { reference?: string }
  /** 顯示幣別的每人票價 */
  price: number
  plan: PassPlan | null
  cover: Set<string>
  legs: PassLeg[]
  dayCount: number
  people: number
  canEdit: boolean
  startDay?: number
  verdict: Verdict
  /** 名稱下面的小字，例如「AI 找到，還沒存」 */
  tag?: string
  money: (n: number) => string
}>()
const emit = defineEmits<{ toggle: [key: string]; start: [day: number | undefined] }>()

const open = ref(false)
const used = computed(() => new Set(props.plan?.keys || []))
const daysText = computed(() => {
  const d = props.plan?.dayIndexes || []
  if (d.length < 2) return `Day ${(d[0] ?? 0) + 1} `
  return props.pass.flexible ? `Day ${d.map(i => i + 1).join('、')} ` : `Day ${d[0] + 1}–${d[d.length - 1] + 1} `
})
const checkedAgo = computed(() => checkedDaysAgo(props.pass.checkedAt))
const stale = computed(() => checkedAgo.value !== null && checkedAgo.value > STALE_DAYS)
const reference = computed(() => safeUrl(props.pass.reference))
const searchUrl = computed(() => `https://www.google.com/search?q=${encodeURIComponent(`${props.pass.name} 票價`)}`)

function onStart(e: Event) {
  const v = (e.target as HTMLSelectElement).value
  emit('start', v === '' ? undefined : Number(v))
}
</script>

<style scoped>
.chip, :slotted(.chip) { height: 2rem; padding: 0 0.75rem; border-radius: 9999px; background: #F4F0E4; font-size: 0.75rem; font-weight: 700; display: inline-flex; align-items: center; }
:slotted(.chip-main) { background: #E6B422; color: #2E2C29; }
</style>
