<template>
  <!-- iPad／桌面：記帳儀表板（POC「記帳 平板版」） -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]">
    <div class="max-w-[1240px] mx-auto px-8 pt-[max(28px,env(safe-area-inset-top))] pb-32 flex flex-col gap-5">
      <header class="flex flex-wrap items-end gap-3.5">
        <div class="flex-1 min-w-[240px]">
          <div class="text-sm text-[#6E695F]">{{ store.title || '我的旅程' }}・{{ travelers.length }} 人分帳</div>
          <h1 class="mt-0.5 text-[30px] font-black">記帳分帳</h1>
        </div>
        <button type="button" class="h-11 px-[18px] rounded-xl bg-[#2E2C29] text-white text-[15px] font-bold flex items-center gap-2" @click="emit('add')">
          <font-awesome-icon icon="fa-solid fa-plus" />記一筆
        </button>
      </header>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="rounded-[18px] bg-[#2E2C29] text-white px-[18px] py-4">
          <div class="text-[13px] text-[#E8D9A8]">總支出</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total) }}</div>
          <div v-if="twdRate" class="text-[13px] text-[#D7D2C6]">≈ NT$ {{ Math.round(total * twdRate).toLocaleString() }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">每人平均</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total / Math.max(1, travelers.length)) }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">{{ me }}先付了</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(paidByMe) }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">每日平均</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total / Math.max(1, dayCount)) }}</div>
          <div class="text-[13px] text-[#6E695F]">{{ expenses.length }} 筆・{{ dayCount }} 天</div>
        </div>
      </div>

      <div class="grid gap-5 items-start lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <section class="rounded-[20px] bg-white border border-[#EEE8D8] overflow-hidden">
          <div class="flex flex-wrap items-center gap-2 px-[18px] py-3.5 border-b border-[#F0EBDD]">
            <h2 class="mr-3 text-[17px] font-bold">支出明細</h2>
            <button
              v-for="c in chips" :key="c.id" type="button"
              class="h-[34px] px-3 rounded-full text-[13px]"
              :class="filter === c.id ? 'bg-[#2E2C29] text-white' : 'bg-white border border-[#E5DFCE]'"
              :aria-pressed="filter === c.id"
              @click="filter = c.id"
            >{{ c.name }}</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-[15px]">
              <thead>
                <tr class="text-left text-[13px] text-[#6E695F]">
                  <th class="px-[18px] py-2.5 font-medium">日期</th>
                  <th class="px-2 py-2.5 font-medium">項目</th>
                  <th class="px-2 py-2.5 font-medium">付款人</th>
                  <th class="px-2 py-2.5 font-medium">分攤</th>
                  <th class="px-[18px] py-2.5 font-medium text-right">金額</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in rows" :key="row.exp.id || row.idx"
                  class="border-t border-[#F4F0E6] cursor-pointer hover:bg-[#FBF8EF]"
                  tabindex="0"
                  @click="emit('edit', row.exp, row.idx)"
                  @keydown.enter="emit('edit', row.exp, row.idx)"
                >
                  <td class="px-[18px] py-3 text-[#6E695F] whitespace-nowrap">{{ shortDate(row.exp.date) }}</td>
                  <td class="px-2 py-3">
                    <span class="flex items-center gap-2">
                      <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: categoryStyle(row.exp.category).pin }"></span>
                      <span class="font-bold">{{ row.exp.title }}</span>
                    </span>
                  </td>
                  <td class="px-2 py-3 whitespace-nowrap">{{ row.exp.payer }}</td>
                  <td class="px-2 py-3 text-[#6E695F]">{{ splitText(row.exp) }}</td>
                  <td class="px-[18px] py-3 text-right font-bold tabular-nums whitespace-nowrap">{{ yen(row.exp.amount) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="!rows.length" class="py-12 text-center text-[#6E695F]">
              <font-awesome-icon icon="fa-solid fa-receipt" class="text-4xl text-[#C9BF9F] mb-3" />
              <p class="font-bold">{{ expenses.length ? '這個分類還沒有支出' : '還沒有記帳' }}</p>
              <button v-if="!expenses.length" type="button" class="mt-3 h-11 px-6 rounded-full bg-[#2E2C29] text-white font-bold" @click="emit('add')">記第一筆</button>
            </div>
          </div>
        </section>

        <div class="flex flex-col gap-4">
          <section v-if="byCategory.length" class="rounded-[20px] bg-white border border-[#EEE8D8] px-5 py-[18px]">
            <h2 class="mb-3.5 text-[17px] font-bold">分類占比</h2>
            <div class="flex gap-[18px] items-center">
              <div class="shrink-0 w-[150px] h-[150px] rounded-full flex items-center justify-center" :style="{ background: donut }" role="img" :aria-label="`最多的分類是${byCategory[0]?.name}`">
                <div class="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center">
                  <span class="text-xs text-[#6E695F]">最多</span>
                  <span class="text-base font-black">{{ byCategory[0]?.name }}</span>
                </div>
              </div>
              <div class="flex-1 min-w-0 flex flex-col gap-2">
                <div v-for="c in byCategory" :key="c.id" class="flex items-center gap-2 text-sm">
                  <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: c.color }"></span>
                  <span class="flex-1 truncate">{{ c.name }}</span>
                  <span class="tabular-nums text-[#55504A]">{{ c.pct }}%</span>
                </div>
              </div>
            </div>
          </section>

          <section class="rounded-[20px] bg-[#2E2C29] text-white px-5 py-[18px]">
            <h2 class="mb-3 text-[17px] font-bold flex items-center gap-2"><font-awesome-icon icon="fa-solid fa-hand-holding-dollar" />結算建議</h2>
            <div v-if="settlement.transfers.length" class="flex flex-col gap-2">
              <div v-for="(t, i) in settlement.transfers" :key="i" class="flex items-center gap-3 rounded-[14px] bg-white/10 p-3.5">
                <span class="w-10 h-10 rounded-full bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center">{{ t.from.slice(0, 1) }}</span>
                <span class="flex-1 min-w-0 text-[15px] truncate">{{ t.from }} → {{ t.to }}</span>
                <span class="text-xl font-black tabular-nums">{{ yen(t.amount) }}</span>
              </div>
            </div>
            <p v-else class="text-sm text-[#D7D2C6] py-1">目前沒有需要結算的款項</p>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useTripStore } from '../../stores/trip'
import type { Expense } from '../../stores/types'
import { calculateSettlement } from '../../utils/settlementUtil'
import { categoryStyle } from './categoryStyle'

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', exp: Expense, idx: number): void
}>()

const store = useTripStore()
const { expenses, travelers } = storeToRefs(store)

const yen = (n: number) => '¥' + Math.round(n || 0).toLocaleString()
const shortDate = (d: string) => (d || '').replace(/^\d{4}[-/]/, '').replace('-', '/')
const twdRate = computed(() => store.currencies['TWD']?.rate || 0)
const me = computed(() => travelers.value[0] || '我')

const total = computed(() => expenses.value.reduce((s, e) => s + (e.amount || 0), 0))
const paidByMe = computed(() => expenses.value.filter((e) => e.payer === me.value).reduce((s, e) => s + (e.amount || 0), 0))
const dayCount = computed(() => new Set(expenses.value.map((e) => e.date).filter(Boolean)).size)

const categoryName = (id: string) => store.categories.find((c) => c.id === id)?.name || id || '其他'

const byCategory = computed(() => {
  const sums: Record<string, number> = {}
  expenses.value.forEach((e) => { sums[e.category] = (sums[e.category] || 0) + (e.amount || 0) })
  const t = total.value || 1
  return Object.entries(sums)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, v]) => ({ id, name: categoryName(id), value: v, pct: Math.round((v / t) * 100), color: categoryStyle(id).pin }))
})

const donut = computed(() => {
  const t = total.value || 1
  let acc = 0
  const stops = byCategory.value.map((c) => {
    const start = acc
    acc += (c.value / t) * 100
    return `${c.color} ${start.toFixed(1)}% ${acc.toFixed(1)}%`
  })
  return stops.length ? `conic-gradient(${stops.join(',')})` : '#EFEADC'
})

const filter = ref('all')
const chips = computed(() => [
  { id: 'all', name: '全部' },
  ...byCategory.value.map((c) => ({ id: c.id, name: c.name })),
])

const rows = computed(() => expenses.value
  .map((exp, idx) => ({ exp, idx }))
  .filter(({ exp }) => filter.value === 'all' || exp.category === filter.value))

const splitText = (e: Expense) => {
  const people = e.splitMethod === 'average' ? (e.involved || []) : Object.keys(e.customShares || {})
  if (!people.length) return '—'
  if (people.length === 1) return people[0] === e.payer ? `只算${people[0]}` : people[0]
  if (people.length === travelers.value.length) return e.splitMethod === 'average' ? `${people.length} 人平分` : `${people.length} 人分攤`
  return people.join('、')
}

const settlement = computed(() => calculateSettlement(expenses.value, travelers.value))
</script>
