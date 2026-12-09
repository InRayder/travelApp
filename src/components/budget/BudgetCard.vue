<template>
  <section class="rounded-[20px] bg-white border border-[#EEE8D8] px-5 py-[18px]" data-test="budget-card">
    <div class="mb-3 flex items-center gap-2">
      <h2 class="flex-1 text-[17px] font-bold flex items-center gap-2">
        <font-awesome-icon icon="fa-solid fa-piggy-bank" class="text-[#B88A0A]" />行前預算
      </h2>
      <button v-if="has && store.canEditTrip" type="button" class="h-8 px-3 rounded-full bg-[#F5F0E3] text-[13px] font-bold" data-test="budget-edit" @click="open = true">調整</button>
    </div>

    <template v-if="!has">
      <p class="text-sm text-[#6E695F] leading-relaxed">先抓一個總數，出發後花多少、還剩多少一眼就看得到，超支會提醒。</p>
      <button v-if="store.canEditTrip" type="button" class="mt-3 h-11 w-full rounded-xl bg-[#E6B422] text-[#2E2C29] text-[15px] font-bold" data-test="budget-setup" @click="open = true">
        設定這趟預算
      </button>
    </template>

    <template v-else>
      <div v-if="status.total" class="mb-3" data-test="budget-total">
        <div class="flex items-baseline gap-2">
          <span class="text-[22px] font-black tabular-nums">{{ money(status.total.spent) }}</span>
          <span class="text-sm text-[#6E695F]">／ {{ money(status.total.budget) }}</span>
          <span class="ml-auto text-sm font-bold" :class="status.total.over ? 'text-[#C0392B]' : status.total.near ? 'text-[#B88A0A]' : 'text-[#3E7B4F]'">
            {{ status.total.over ? `超支 ${money(-status.total.remaining)}` : `還剩 ${money(status.total.remaining)}` }}
          </span>
        </div>
        <div class="mt-2 h-2.5 rounded-full bg-[#F1ECDF] overflow-hidden" role="progressbar" :aria-valuenow="status.total.pct" aria-valuemin="0" aria-valuemax="100">
          <div class="h-full rounded-full" :class="barColor(status.total)" :style="{ width: `${Math.min(100, status.total.pct)}%` }"></div>
        </div>
        <p v-if="people > 1" class="mt-1.5 text-xs text-[#6E695F]">每人約 {{ money(status.total.budget / people) }}，已花每人約 {{ money(status.total.spent / people) }}</p>
      </div>

      <div v-if="status.categories.length" class="flex flex-col gap-2.5">
        <div v-for="c in status.categories" :key="c.id" class="text-sm" :data-test="`budget-cat-${c.id}`">
          <div class="flex items-center gap-2">
            <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: categoryStyle(c.id).pin }"></span>
            <span class="flex-1 truncate">{{ categoryName(c.id) }}</span>
            <span class="tabular-nums" :class="c.over ? 'text-[#C0392B] font-bold' : 'text-[#55504A]'">{{ money(c.spent) }} / {{ money(c.budget) }}</span>
          </div>
          <div class="mt-1 h-1.5 rounded-full bg-[#F1ECDF] overflow-hidden">
            <div class="h-full rounded-full" :class="barColor(c)" :style="{ width: `${Math.min(100, c.pct)}%` }"></div>
          </div>
        </div>
      </div>
    </template>

    <BudgetModal v-if="open" @close="open = false" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import { budgetStatus, hasBudget, type BudgetLine } from '../../utils/budget'
import { categoryStyle } from '../tablet/categoryStyle'
import BudgetModal from './BudgetModal.vue'

const store = useTripStore()
const open = ref(false)
const base = computed(() => (store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'))
const has = computed(() => hasBudget(store.settings.budget))
const status = computed(() => budgetStatus(store.settings.budget, store.expenses, base.value, store.currencies))
const people = computed(() => Math.max(1, store.travelers.length))
const categoryName = (id: string) => store.categories.find(c => c.id === id)?.name || id
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
const barColor = (l: BudgetLine) => (l.over ? 'bg-[#C0392B]' : l.near ? 'bg-[#E6B422]' : 'bg-[#5B9A6B]')
</script>
