<template>
  <!-- 記帳時選刷哪張卡（選填）：自己付的外幣消費才出現 -->
  <div v-if="show" data-test="expense-card">
    <div class="text-[13px] font-bold text-[#6E695F] mb-1.5 flex items-center gap-2">刷哪張卡（選填）<ScopeMark kind="me" /></div>
    <div class="flex flex-wrap gap-2">
      <button v-for="c in options" :key="c.id" type="button" class="h-9 px-3 rounded-full border text-xs font-bold" :aria-pressed="expense.card === c.id"
        :class="expense.card === c.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white text-[#55504A] border-[#E5DFCE]'" data-test="expense-card-option" @click="pick(c.id)">{{ c.name }}</button>
    </div>
    <label v-if="current?.bonusRate" class="mt-2 flex items-center gap-2 text-sm">
      <input v-model="expense.cardBonus" type="checkbox" class="w-4 h-4 accent-[#E6B422]" data-test="expense-card-bonus" />加碼通路（{{ current.bonusRate }}%）
    </label>
    <p v-if="current && amountTwd" class="mt-1 text-xs text-[#6E695F] tabular-nums" data-test="expense-card-net">扣掉手續費，這筆實拿約 NT${{ Math.round(amountTwd * netRate(current, !!expense.cardBonus) / 100).toLocaleString() }}</p>
  </div>
  <p v-else-if="unlinked" class="text-xs text-[#6E695F]" data-test="expense-card-unlinked">到「設定 → 成員與邀請」選你是哪一位旅伴，自己付的就能選刷哪張卡。</p>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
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
const { myTraveler, members } = useTravelerLinks()

const options = computed(() => rankCards(myCards.cards, store.startDate && store.days.length ? dayIsoDate(store.startDate, store.days.length - 1) : ''))
/** 我是哪位旅伴：共用行程看帳號連動；只在這台裝置的行程用「我」，沒有就第一位（跟付款人預設一樣） */
const me = computed(() => myTraveler.value || (members.value.length ? '' : store.travelerList.find(t => t.name === '我')?.id || store.travelers[0] || ''))
const foreign = computed(() => options.value.length > 0 && expense.value.currency !== 'TWD')
const show = computed(() => foreign.value && !!me.value && expense.value.payer === me.value)
/** 共用行程還沒選「我是哪一位」：不知道是不是自己付的 */
const unlinked = computed(() => foreign.value && !me.value)
const current = computed(() => myCards.cards.find(c => c.id === expense.value.card))
const amountTwd = computed(() => (store.currencies.TWD ? convertAmount(Number(expense.value.amount) || 0, expense.value.currency, 'TWD', store.currencies) : 0))

function pick(id: string) {
  expense.value.card = expense.value.card === id ? undefined : id
  expense.value.cardBonus = undefined
}
defineExpose({ show, unlinked })
</script>
