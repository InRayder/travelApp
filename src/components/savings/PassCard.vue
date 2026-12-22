<template>
  <!-- 一張票券的試算結果（已存的、AI 找到的候選都用這張） -->
  <article class="rounded-2xl bg-white border px-4 py-3 flex flex-col gap-2" :class="good ? 'border-[#8FA177]' : 'border-[#EDE6D3]'" data-test="pass-card">
    <div class="flex items-start gap-3">
      <div class="flex-1 min-w-0">
        <div class="font-bold leading-snug">{{ pass.name }}</div>
        <div class="text-xs text-[#6E695F] mt-0.5">
          <template v-if="price">{{ money(price) }}／人・</template>{{ pass.flexible ? '任選' : '連續' }} {{ pass.days || 1 }} 天
        </div>
      </div>
      <div v-if="plan && plan.keys.length" class="text-right shrink-0" data-test="pass-result">
        <div class="text-lg font-black tabular-nums leading-tight" :class="good ? 'text-[#4F6234]' : 'text-[#8A8478]'">{{ plan.saved ? `${good ? '省' : '貴'} ${money(Math.abs(plan.saved))}` : '打平' }}</div>
        <div class="text-[11px] text-[#8A8478]">每人<template v-if="people > 1 && plan.saved">，{{ people }} 人 {{ money(Math.abs(plan.saved) * people) }}</template></div>
      </div>
    </div>

    <p v-if="!price" class="text-sm text-[#6E695F]">補上票價就能試算。</p>
    <p v-else-if="!plan?.keys.length" class="text-sm text-[#6E695F]" data-test="pass-no-cover">還沒有能搭的交通段，點「看哪幾段」勾選。</p>
    <p v-else class="text-sm">
      {{ daysText }}用，{{ plan.keys.length }} 段單買 {{ money(plan.fares) }}。
      <span v-if="plan.missing" class="text-[#B4533A]" data-test="pass-missing">其中 {{ plan.missing }} 段沒有票價，先當 0 元算。</span>
    </p>
    <p v-if="pass.covers" class="text-xs text-[#6E695F]">可搭：{{ pass.covers }}</p>
    <p v-if="pass.conditions" class="text-xs text-[#6E695F]">條件：{{ pass.conditions }}</p>
    <p v-if="stale" class="text-xs text-[#B4533A]" data-test="pass-stale">{{ checkedAgo }} 天前核對的，票價可能變了，買之前再看一次。</p>

    <div class="flex flex-wrap gap-2">
      <button type="button" class="chip" :aria-expanded="open" data-test="pass-legs-toggle" @click="open = !open">{{ open ? '收起' : '看哪幾段' }}</button>
      <a v-if="source" :href="source" target="_blank" rel="noopener noreferrer" class="chip max-w-full" data-test="pass-source-link"><span class="truncate">{{ host }}</span></a>
      <a :href="searchUrl" target="_blank" rel="noopener noreferrer" class="chip" data-test="pass-search-link">Google 查票價</a>
      <slot name="actions" />
    </div>

    <div v-if="open" class="border-t border-[#F4F0E4] pt-2 flex flex-col gap-2" data-test="pass-legs">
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
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TransportPass } from '../../stores/types'
import { STALE_DAYS, checkedDaysAgo, type PassLeg, type PassPlan } from '../../utils/passCalc'
import { safeUrl } from '../../utils/lastTrain'

const props = defineProps<{
  pass: Omit<TransportPass, 'id' | 'imageUrl'>
  /** 顯示幣別的每人票價 */
  price: number
  plan: PassPlan | null
  cover: Set<string>
  legs: PassLeg[]
  dayCount: number
  people: number
  canEdit: boolean
  startDay?: number
  money: (n: number) => string
}>()
const emit = defineEmits<{ toggle: [key: string]; start: [day: number | undefined] }>()

const open = ref(false)
const good = computed(() => !!props.plan?.keys.length && props.plan.saved > 0)
const used = computed(() => new Set(props.plan?.keys || []))
const daysText = computed(() => {
  const d = props.plan?.dayIndexes || []
  if (d.length < 2) return `Day ${(d[0] ?? 0) + 1} `
  return props.pass.flexible ? `Day ${d.map(i => i + 1).join('、')} ` : `Day ${d[0] + 1}–${d[d.length - 1] + 1} `
})
const checkedAgo = computed(() => checkedDaysAgo(props.pass.checkedAt))
const stale = computed(() => checkedAgo.value !== null && checkedAgo.value > STALE_DAYS)
const source = computed(() => safeUrl(props.pass.source))
const host = computed(() => (source.value ? new URL(source.value).hostname.replace(/^www\./, '') : ''))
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
