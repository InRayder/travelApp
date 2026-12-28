<template>
  <!-- 同一筆帳兩個人都改了：不偷偷蓋掉，列出來讓使用者選 -->
  <section v-if="rows.length" class="rounded-[18px] bg-[#FFF6DB] border border-[#EBD48A] p-4 flex flex-col gap-4" aria-label="兩個人都改過的帳" data-test="expense-clash">
    <div v-for="r in rows" :key="r.id">
      <h2 class="text-base font-bold">「{{ r.title }}」你和旅伴都改過</h2>
      <p class="mt-0.5 text-[13px] text-[#55504A]">現在用的是旅伴的。要用哪一個？</p>
      <div class="mt-2.5 grid grid-cols-2 gap-2.5">
        <button type="button" class="min-h-11 rounded-xl bg-white border border-[#E5DFCE] px-3 py-2.5 text-left" :data-test="`clash-theirs-${r.id}`" @click="dropClash(r.id)">
          <span class="block text-[13px] text-[#6E695F]">留旅伴的</span>
          <span v-for="t in r.theirs" :key="t" class="block text-[15px] font-bold break-words">{{ t }}</span>
        </button>
        <button type="button" class="min-h-11 rounded-xl bg-white border border-[#E5DFCE] px-3 py-2.5 text-left" :data-test="`clash-mine-${r.id}`" @click="useMine(r.id)">
          <span class="block text-[13px] text-[#6E695F]">改用我的</span>
          <span v-for="t in r.mine" :key="t" class="block text-[15px] font-bold break-words">{{ t }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { Expense } from '../../stores/types'
import { dropClash, expenseClashes, loadClashes } from '../../services/expenseClash'
import { moneyText } from '../../utils/settlementUtil'

const store = useTripStore()
loadClashes(store.id)

/** 只列兩邊不一樣的 */
function lines(e: Expense): Record<string, string> {
  const cur = e.currency || 'JPY', money = (n: number) => (store.currencies[cur]?.symbol || `${cur} `) + moneyText(n, cur)
  const people = e.splitMethod === 'custom'
    ? Object.entries(e.customShares || {}).filter(([, v]) => Number(v)).map(([p, v]) => `${store.nameOf(p)} ${money(Number(v))}`).join('、')
    : `${(e.involved || []).map(p => store.nameOf(p)).join('、')} 平分`
  return {
    amount: money(Number(e.amount) || 0), title: e.title, payer: `${store.nameOf(e.payer)}付`, split: people, date: e.date || '沒有日期',
    category: store.categories.find(c => c.id === e.category)?.name || e.category, refund: e.refund ? '要退稅' : '不退稅', card: e.card ? '有選信用卡' : '沒選信用卡',
  }
}

const withMine = (now: Expense, mine: Partial<Expense>) =>
  Object.fromEntries(Object.entries({ ...now, ...mine }).filter(([, v]) => v !== null)) as unknown as Expense

const rows = computed(() => expenseClashes.tripId !== store.id ? [] : expenseClashes.list.flatMap(c => {
  const now = store.expenses.find(e => e.id === c.id)
  if (!now) return []
  const theirs = lines(now), mine = lines(withMine(now, c.mine))
  const diff = Object.keys(theirs).filter(k => theirs[k] !== mine[k])
  return diff.length ? [{ id: c.id, title: now.title || '這筆帳', theirs: diff.map(k => theirs[k]), mine: diff.map(k => mine[k]) }] : []
}))

function useMine(id: string) {
  const clash = expenseClashes.list.find(c => c.id === id), now = store.expenses.find(e => e.id === id)
  if (!clash || !now || !store.guardExpense()) return
  store.updateExpense(id, -1, withMine(now, clash.mine))
  dropClash(id)
}
</script>
