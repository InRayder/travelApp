<template>
  <!-- 日本買東西：結帳時有辦免稅，回國時要在機場辦退稅 -->
  <section v-if="show" class="rounded-2xl bg-[#EFF5EC] px-4 py-3" data-test="expense-refund">
    <label class="min-h-9 flex items-center gap-3 text-[15px] font-bold cursor-pointer">
      <input type="checkbox" class="w-5 h-5 accent-[#1F5A3A]" :checked="!!expense.refund" data-test="expense-refund-on" @change="toggle" />結帳時辦了免稅，回國要退稅
    </label>
    <template v-if="expense.refund">
      <div v-if="store.travelers.length > 1" class="mt-2">
        <div class="text-[13px] text-[#55504A] mb-1.5">用誰的護照買的？要本人去辦</div>
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="用誰的護照">
          <button v-for="p in store.travelers" :key="p" type="button" role="radio" :aria-checked="expense.refund.by === p" class="h-10 px-4 rounded-full border text-sm font-bold"
            :class="expense.refund.by === p ? 'bg-[#1F5A3A] text-white border-[#1F5A3A]' : 'bg-white text-[#55504A] border-[#D5DFD0]'" :data-test="`expense-refund-by-${p}`" @click="expense.refund = { by: p }">{{ store.nameOf(p) }}</button>
        </div>
      </div>
      <p v-if="short" class="mt-2 text-[13px] text-[#8A4B00]" data-test="expense-refund-short">同一家店同一天，未稅要滿 5,000 日圓（含稅約 5,400 到 5,500）才能退，現在還不夠。同一家分開結帳的，項目名稱寫一樣，這裡就會加起來算；店家收不收要問店員。</p>
      <p v-else-if="tax" class="mt-2 text-[13px] text-[#55504A] tabular-nums">裡面的稅大約 ¥{{ tax.toLocaleString() }}，實際退多少看店家和退稅公司。</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Expense } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { taxIn, underMinimum } from '../../utils/taxRefund'

const expense = defineModel<Expense>({ required: true })
const store = useTripStore()

/** 住宿、交通、門票不能退稅 */
const NOT_GOODS = ['transport', 'stay', 'fun', 'flight']
const show = computed(() => expense.value.currency === 'JPY' && expense.value.kind !== 'settlement'
  && (!!expense.value.refund || (store.destination.id === 'jp' && !NOT_GOODS.includes(expense.value.category))))
const tax = computed(() => taxIn(expense.value))
const short = computed(() => Number(expense.value.amount) > 0 && underMinimum(expense.value, store.expenses))

function toggle(e: Event) {
  if ((e.target as HTMLInputElement).checked) expense.value.refund = { by: expense.value.payer || store.travelers[0] || '' }
  else delete expense.value.refund
}
</script>
