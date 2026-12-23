<template>
  <!-- 記帳時選刷哪張卡（選填）：自己付的外幣消費才出現 -->
  <div v-if="show" data-test="expense-card">
    <div class="text-[13px] font-bold text-[#6E695F] mb-1.5">刷哪張卡（選填，只有你看得到卡名）</div>
    <div class="flex flex-wrap gap-2">
      <button v-for="c in options" :key="c.id" type="button" class="h-9 px-3 rounded-full border text-xs font-bold" :aria-pressed="expense.card === c.id"
        :class="expense.card === c.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white text-[#55504A] border-[#E5DFCE]'" data-test="expense-card-option" @click="pick(c.id)">{{ c.name }}</button>
    </div>
    <label v-if="current?.bonusRate" class="mt-2 flex items-center gap-2 text-sm">
      <input v-model="expense.cardBonus" type="checkbox" class="w-4 h-4 accent-[#E6B422]" data-test="expense-card-bonus" />加碼通路（{{ current.bonusRate }}%）
    </label>
    <p v-if="current && amountTwd" class="mt-1 text-xs text-[#6E695F] tabular-nums" data-test="expense-card-net">扣掉手續費，這筆實拿約 NT${{ Math.round(amountTwd * netRate(current, !!expense.cardBonus) / 100).toLocaleString() }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Expense } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { myCards } from '../../services/myCards'
import { netRate, rankCards } from '../../utils/cards'
import { convertAmount } from '../../utils/eventForm'
import { dayIsoDate } from '../../utils/today'

const expense = defineModel<Expense>({ required: true })
const store = useTripStore()
const { myTraveler } = useTravelerLinks()

const options = computed(() => rankCards(myCards.cards, store.startDate && store.days.length ? dayIsoDate(store.startDate, store.days.length - 1) : ''))
const show = computed(() => options.value.length > 0 && expense.value.currency !== 'TWD' && (!myTraveler.value || expense.value.payer === myTraveler.value))
const current = computed(() => myCards.cards.find(c => c.id === expense.value.card))
const amountTwd = computed(() => (store.currencies.TWD ? convertAmount(Number(expense.value.amount) || 0, expense.value.currency, 'TWD', store.currencies) : 0))

function pick(id: string) {
  expense.value.card = expense.value.card === id ? undefined : id
  expense.value.cardBonus = undefined
}
defineExpose({ show })
</script>
