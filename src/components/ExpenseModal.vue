<template>
  <!-- 手機：底部抽屜（維持原樣）；iPad／桌面：右側面板，付款人與分攤並排 -->
  <transition :name="isPhone ? 'slide-up' : 'slide-left'">
    <div v-if="isOpen && isPhone" class="fixed inset-0 flex items-end justify-center pointer-events-none" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/30 pointer-events-auto transition-opacity" @click="emit('close')"></div>
      <div class="bg-white w-full max-w-md rounded-t-3xl p-6 pointer-events-auto shadow-2xl modal-body flex flex-col relative z-50">
        
        <div class="flex justify-between items-center mb-6 shrink-0">
          <h3 class="font-bold text-lg flex items-center gap-2">
            <span class="w-8 h-8 rounded-full bg-jp-accent-green text-white flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-yen-sign" /></span>
            <span class="whitespace-nowrap">{{ locked ? '查看支出' : initialData?.id ? '編輯支出' : '新增支出' }}</span>
            <ScopeMark kind="all" />
          </h3>
          <div class="flex gap-2">
            <button v-if="initialData?.id && !locked" @click="emit('delete')" class="text-gray-400 hover:text-red-500"><font-awesome-icon icon="fa-solid fa-trash" /></button>
            <button @click="emit('close')" class="text-gray-400 hover:text-gray-600"><font-awesome-icon icon="fa-solid fa-times" /></button>
          </div>
        </div>

        <!-- 捲動要放在外層：fieldset 自己捲不動，下面的欄位會被按鈕蓋住 -->
        <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain hide-scrollbar" data-test="expense-scroll">
        <fieldset :disabled="locked" class="min-w-0 disabled:opacity-60 space-y-5 pb-6 px-1">
          <!-- Amount -->
          <div class="relative">
            <label class="text-xs font-bold text-gray-500 block mb-1">金額</label>
            <div class="flex gap-2">
              <select v-model="form.currency" class="w-1/3 bg-gray-50 p-4 rounded-2xl outline-none text-lg font-bold text-gray-600 text-center">
                <option v-for="(_, code) in store.currencies" :key="code" :value="code">{{ code }}</option>
              </select>
              <input v-model.number="form.amount" @input="onAmountInput" @focus="($event.target as HTMLInputElement).select()" type="number" class="w-2/3 bg-gray-50 p-4 rounded-2xl outline-none focus:ring-2 focus:ring-jp-accent-green text-3xl font-bold text-jp-dark font-mono text-center placeholder-gray-300" placeholder="0">
            </div>
          </div>

          <!-- 項目、日期、類別 -->
          <div class="flex gap-3">
            <div class="flex-1">
              <label class="text-xs font-bold text-gray-500 block mb-1">項目名稱</label>
              <input v-model="form.title" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-accent-green" placeholder="e.g. 拉麵">
            </div>
          </div>
          <div class="flex gap-3">
            <div class="flex-1">
              <label class="text-xs font-bold text-gray-500 block mb-1">日期</label>
              <select v-model="form.date" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-accent-green text-sm" aria-label="日期" data-test="expense-date">
                <option v-for="o in dateOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </div>
            <div class="flex-1">
              <label class="text-xs font-bold text-gray-500 block mb-1">類別</label>
              <select v-model="form.category" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-accent-green text-sm">
                <option v-for="cat in store.categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
              </select>
            </div>
          </div>

          <!-- Payer -->
          <div>
            <label class="text-xs font-bold text-gray-500 block mb-2">誰付錢？</label>
            <div class="flex gap-2">
              <button v-for="p in store.travelers" :key="p" @click="form.payer = p" class="flex-1 py-2 rounded-xl border transition-all font-bold text-sm" :class="form.payer === p ? 'bg-jp-accent-green text-white border-jp-accent-green' : 'bg-white text-gray-500 border-gray-200'">
                {{ store.nameOf(p) }}
              </button>
            </div>
          </div>

          <ExpenseCardPick ref="cardPick" v-model="form" />
          <ExpenseRefundPick v-model="form" />

          <!-- Split Method -->
          <div class="bg-gray-50 p-4 rounded-xl border border-gray-100">
            <label class="text-xs font-bold text-gray-500 block mb-2">分帳方式</label>
            <div class="flex bg-white rounded-lg p-1 border border-gray-200 mb-3">
              <button @click="setSplitMethod('average')" class="flex-1 py-1.5 rounded-md text-xs font-bold transition-all" :class="form.splitMethod === 'average' ? 'bg-jp-accent-green text-white shadow-sm' : 'text-gray-400'">均分</button>
              <button @click="setSplitMethod('custom')" class="flex-1 py-1.5 rounded-md text-xs font-bold transition-all" :class="form.splitMethod === 'custom' ? 'bg-jp-accent-green text-white shadow-sm' : 'text-gray-400'">自訂</button>
            </div>

            <div v-if="form.splitMethod === 'average'">
              <div class="text-xs text-gray-400 mb-2">選擇分攤人：</div>
              <div class="flex flex-wrap gap-2">
                <button v-for="p in store.travelers" :key="p" @click="toggleInvolved(p)" class="px-3 py-1.5 rounded-full border text-xs font-bold transition-all" :class="(form.involved || []).includes(p) ? 'bg-green-100 text-green-700 border-green-200' : 'bg-white text-gray-300 border-gray-100'">
                  {{ store.nameOf(p) }}
                </button>
              </div>
            </div>

            <div v-else class="space-y-2">
              <div v-for="p in store.travelers" :key="p" class="flex items-center gap-2">
                <span class="text-sm font-bold text-gray-600 w-12">{{ store.nameOf(p) }}</span>
                <input v-if="form.customShares" v-model.number="form.customShares[p]" @input="onShareChange(p)" type="number" class="flex-1 bg-white p-2 rounded-lg border border-gray-200 text-xs font-mono" placeholder="金額" :data-test="`share-${p}`">
              </div>
              <div class="text-xs" :class="shareDiff === 0 ? 'text-gray-400' : 'text-[#C2363B] font-bold'" data-test="share-total">
                分攤合計 {{ shareTotal }} / {{ form.amount || 0 }}<span v-if="shareDiff !== 0">（差 {{ shareDiff > 0 ? '少' : '多' }} {{ Math.abs(shareDiff) }}，請調整後再儲存）</span>
              </div>
            </div>
          </div>
        </fieldset>
        </div>

        <p v-if="locked" class="shrink-0 mb-3 rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-3 py-2 flex items-center gap-2" data-test="expense-locked"><font-awesome-icon icon="fa-solid fa-lock" />已經結算，記帳鎖住了，只能查看。要修改請先到結算區「取消結算」。</p>
        <p v-if="tried && problem" class="shrink-0 mb-3 rounded-xl bg-[#FDECEC] text-[#C2363B] text-sm font-bold px-3 py-2" role="alert" data-test="expense-problem">{{ problem }}</p>
        <ScopeSave v-if="!locked" kind="all" class="shrink-0 pt-3 border-t border-gray-100" />
        <div class="flex gap-3 shrink-0" :class="scopeVisible && !locked ? 'pt-3' : 'pt-4 border-t border-gray-100'">
          <button @click="emit('close')" class="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold">{{ locked ? '關閉' : '取消' }}</button>
          <button v-if="!locked" @click="save" class="flex-[2] py-3 rounded-xl bg-jp-accent-green text-white font-bold shadow-lg shadow-green-500/30">儲存支出</button>
        </div>
      </div>
    </div>
    <!-- iPad／桌面：右側記帳面板 -->
    <div v-else-if="isOpen" class="fixed inset-0 flex items-stretch justify-end pointer-events-none" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/10 pointer-events-auto" data-test="expense-backdrop" @click="onBackdropClick"></div>
      <div class="relative z-50 w-[min(600px,100%)] h-full bg-[#FDFCF6] text-[#33312D] rounded-l-[28px] shadow-2xl pointer-events-auto flex flex-col" data-test="expense-panel">
        <header class="shrink-0 flex items-center gap-2 px-8 pt-[max(24px,env(safe-area-inset-top))] pb-4">
          <span class="w-11 h-11 rounded-2xl bg-jp-accent-green text-white flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-yen-sign" /></span>
          <h3 class="text-[24px] font-black truncate">{{ locked ? '查看支出' : initialData?.id ? '編輯支出' : '新增支出' }}</h3><ScopeMark kind="all" /><span class="flex-1"></span>
          <button v-if="initialData?.id && !locked" type="button" class="h-10 px-3.5 rounded-xl border border-[#E5DFCE] bg-white text-sm text-[#55504A] flex items-center gap-1.5 hover:border-red-300 hover:text-red-600" @click="emit('delete')">
            <font-awesome-icon icon="fa-solid fa-trash" />刪除
          </button>
          <button type="button" class="w-10 h-10 rounded-xl text-[#6E695F] hover:bg-[#F6F3EA] flex items-center justify-center" aria-label="關閉" @click="emit('close')">
            <font-awesome-icon icon="fa-solid fa-xmark" class="text-lg" />
          </button>
        </header>

        <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain" data-test="expense-scroll">
        <fieldset :disabled="locked" class="min-w-0 disabled:opacity-60 px-8 pb-6 flex flex-col gap-5">
          <!-- 金額：大字置中，幣別用切換鈕 -->
          <section class="rounded-[20px] bg-white border border-[#EEE8D8] px-6 py-5">
            <div class="flex items-center gap-2">
              <span class="text-[13px] text-[#6E695F] flex-1">金額</span>
              <div class="flex gap-1 rounded-full bg-[#F6F3EA] p-1" role="radiogroup" aria-label="幣別">
                <button
                  v-for="(_, code) in store.currencies" :key="code" type="button" role="radio" :aria-checked="form.currency === code"
                  class="h-8 px-3 rounded-full text-[13px] font-bold"
                  :class="form.currency === code ? 'bg-[#2E2C29] text-white' : 'text-[#6E695F]'"
                  @click="form.currency = code as string"
                >{{ code }}</button>
              </div>
            </div>
            <input
              v-model.number="form.amount" type="number" inputmode="decimal" placeholder="0" aria-label="金額"
              class="mt-2 w-full bg-transparent outline-none text-[48px] leading-tight font-black tabular-nums text-center placeholder-[#D7D2C6]"
              @input="onAmountInput" @focus="($event.target as HTMLInputElement).select()"
            >
          </section>

          <!-- 項目與類別 -->
          <section class="flex flex-col gap-3">
            <label class="text-[13px] text-[#6E695F]">項目名稱
              <input v-model="form.title" class="mt-1.5 w-full h-12 px-4 rounded-xl bg-white border border-[#E5DFCE] outline-none focus:border-jp-accent-green text-base" placeholder="e.g. 拉麵">
            </label>
            <label class="text-[13px] text-[#6E695F]">日期
              <select v-model="form.date" class="mt-1.5 w-full h-12 px-4 rounded-xl bg-white border border-[#E5DFCE] outline-none focus:border-jp-accent-green text-base" data-test="expense-date">
                <option v-for="o in dateOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </label>
            <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="類別">
              <button
                v-for="cat in store.categories" :key="cat.id" type="button" role="radio" :aria-checked="form.category === cat.id"
                class="h-10 px-4 rounded-full border text-sm flex items-center gap-2"
                :class="form.category === cat.id ? 'bg-[#2E2C29] text-white border-[#2E2C29] font-bold' : 'bg-white border-[#E5DFCE] text-[#55504A] hover:border-jp-accent-green'"
                @click="form.category = cat.id"
              >
                <font-awesome-icon :icon="cat.icon" class="text-xs" />{{ cat.name }}
              </button>
            </div>
          </section>

          <ExpenseCardPick ref="cardPick" v-model="form" />
          <ExpenseRefundPick v-model="form" />

          <!-- 誰付錢／分給誰 並排 -->
          <div class="grid grid-cols-2 gap-4 items-start">
            <section class="rounded-[20px] bg-white border border-[#EEE8D8] p-4">
              <h4 class="text-[15px] font-bold mb-3">誰付錢？</h4>
              <div class="flex flex-col gap-2" role="radiogroup" aria-label="付款人">
                <button
                  v-for="p in store.travelers" :key="p" type="button" role="radio" :aria-checked="form.payer === p"
                  class="h-11 px-3 rounded-xl border flex items-center gap-2.5 text-left"
                  :class="form.payer === p ? 'border-jp-accent-green bg-green-50 font-bold' : 'border-[#EEE8D8]'"
                  @click="form.payer = p"
                >
                  <span class="w-7 h-7 rounded-full text-xs font-black flex items-center justify-center" :class="form.payer === p ? 'bg-jp-accent-green text-white' : 'bg-[#F6F3EA] text-[#6E695F]'">{{ store.nameOf(p).slice(0, 1) }}</span>
                  <span class="flex-1 truncate">{{ store.nameOf(p) }}</span>
                  <font-awesome-icon v-if="form.payer === p" icon="fa-solid fa-check" class="text-jp-accent-green" />
                </button>
              </div>
            </section>

            <section class="rounded-[20px] bg-white border border-[#EEE8D8] p-4">
              <div class="flex items-center gap-2 mb-3">
                <h4 class="flex-1 text-[15px] font-bold">分給誰</h4>
                <div class="flex rounded-full bg-[#F6F3EA] p-1">
                  <button type="button" class="h-7 px-3 rounded-full text-xs font-bold" :class="form.splitMethod === 'average' ? 'bg-jp-accent-green text-white' : 'text-[#6E695F]'" @click="setSplitMethod('average')">均分</button>
                  <button type="button" class="h-7 px-3 rounded-full text-xs font-bold" :class="form.splitMethod === 'custom' ? 'bg-jp-accent-green text-white' : 'text-[#6E695F]'" @click="setSplitMethod('custom')">自訂</button>
                </div>
              </div>
              <div v-if="form.splitMethod === 'average'" class="flex flex-col gap-2">
                <button
                  v-for="p in store.travelers" :key="p" type="button" role="checkbox" :aria-checked="(form.involved || []).includes(p)"
                  class="h-11 px-3 rounded-xl border flex items-center gap-2.5 text-left"
                  :class="(form.involved || []).includes(p) ? 'border-jp-accent-green bg-green-50' : 'border-[#EEE8D8] text-[#B5AE9C]'"
                  @click="toggleInvolved(p)"
                >
                  <font-awesome-icon :icon="(form.involved || []).includes(p) ? 'fa-solid fa-square-check' : 'fa-regular fa-square'" :class="(form.involved || []).includes(p) ? 'text-jp-accent-green' : ''" />
                  <span class="flex-1 truncate font-bold">{{ store.nameOf(p) }}</span>
                  <span v-if="(form.involved || []).includes(p)" class="text-sm tabular-nums text-[#55504A]">{{ perPerson }}</span>
                </button>
              </div>
              <div v-else class="flex flex-col gap-2">
                <label v-for="p in store.travelers" :key="p" class="h-11 px-3 rounded-xl border border-[#EEE8D8] flex items-center gap-2.5">
                  <span class="flex-1 truncate font-bold">{{ store.nameOf(p) }}</span>
                  <input v-if="form.customShares" v-model.number="form.customShares[p]" type="number" class="w-28 h-8 px-2 rounded-lg bg-[#F6F3EA] text-right tabular-nums outline-none focus:ring-2 focus:ring-jp-accent-green" placeholder="金額" :data-test="`share-${p}`" @input="onShareChange(p)">
                </label>
                <div class="text-xs" :class="shareDiff === 0 ? 'text-[#8C877D]' : 'text-[#C2363B] font-bold'" data-test="share-total">
                  分攤合計 {{ shareTotal }} / {{ form.amount || 0 }}<span v-if="shareDiff !== 0">（差 {{ shareDiff > 0 ? '少' : '多' }} {{ Math.abs(shareDiff) }}，請調整後再儲存）</span>
                </div>
              </div>
            </section>
          </div>
        </fieldset>
        </div>

        <p v-if="locked" class="shrink-0 mx-8 mb-3 rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-3 py-2 flex items-center gap-2" data-test="expense-locked"><font-awesome-icon icon="fa-solid fa-lock" />已經結算，記帳鎖住了，只能查看。要修改請先到結算區「取消結算」。</p>
        <p v-if="tried && problem" class="shrink-0 mx-8 mb-3 rounded-xl bg-[#FDECEC] text-[#C2363B] text-sm font-bold px-3 py-2" role="alert" data-test="expense-problem">{{ problem }}</p>
        <footer class="shrink-0 flex items-center justify-end gap-3 px-8 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] border-t border-[#ECE6D6]">
          <ScopeSave v-if="!locked" kind="all" class="mr-auto" />
          <button type="button" class="shrink-0 h-12 px-8 rounded-xl bg-[#F1EDE2] text-[#55504A] font-bold" @click="emit('close')">{{ locked ? '關閉' : '取消' }}</button>
          <button v-if="!locked" type="button" class="shrink-0 h-12 px-10 rounded-xl bg-jp-accent-green text-white font-bold shadow-lg shadow-green-500/30" @click="save">儲存支出</button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import ScopeMark from './scope/ScopeMark.vue'
import ScopeSave from './scope/ScopeSave.vue'
import { scopeVisible } from '../composables/useScope'
import { useTravelerLinks } from '../composables/useTravelerLinks'
import { ref, watch, toRef, computed } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import type { Expense } from '../stores/trip.ts'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useLayoutMode } from '../composables/useLayoutMode'
import { tripPhase } from '../utils/today'
import ExpenseCardPick from './cards/ExpenseCardPick.vue'
import ExpenseRefundPick from './refund/ExpenseRefundPick.vue'
import { myCards } from '../services/myCards'
import { moneyDecimals } from '../utils/settlementUtil'

const props = defineProps<{
  isOpen: boolean
  initialData?: Expense | null
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

/** 桌面版：點到遮罩下面的另一筆明細就直接切換（由列表處理），點空白處才關閉 */
function onBackdropClick(e: MouseEvent) {
  const under = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(e.clientX, e.clientY) : []
  const row = under.map(el => el.closest('[data-expense-row]')).find(Boolean) as HTMLElement | undefined
  if (row) row.click()
  else emit('close')
}
const { isPhone } = useLayoutMode()

const emit = defineEmits(['close', 'save', 'delete'])

const store = useTripStore()

/** 新記帳的日期：旅途中預設今天，其他時候預設第一天 */
const defaultExpenseDate = () => {
  const p = tripPhase(store.startDate, store.days.length, new Date())
  const day = store.days[p.phase === 'during' ? p.dayIndex : 0]
  return day ? day.dateStr.split(' ')[0] : ''
}
/** 日期選項：行程每一天；舊資料的日期不在行程內時也保留 */
const dateOptions = computed(() => {
  const opts = store.days.map((d, i) => ({ value: d.dateStr.split(' ')[0], label: `Day ${i + 1} · ${d.dateStr}` }))
  const cur = form.value.date
  if (cur && !opts.some(o => o.value === cur)) opts.unshift({ value: cur, label: cur })
  opts.push({ value: '', label: '未指定日期' })
  return opts
})
const { myTraveler } = useTravelerLinks()
const cardPick = ref<InstanceType<typeof ExpenseCardPick> | null>(null)

const form = ref<Expense>({
  id: '',
  title: '',
  amount: 0,
  currency: 'JPY',
  category: 'food',
  payer: '',
  splitMethod: 'average',
  involved: [],
  customShares: {},
  date: '',
  split: []
})

// 桌面版面板開著時點另一筆：直接換內容，不先收起
watch(() => props.initialData, (data, prev) => {
  if (props.isOpen && data !== prev) loadForm()
})
watch(() => props.isOpen, (newVal) => { if (newVal) loadForm() })
function loadForm() {
  {
    fixedTravelers.value.clear()
    tried.value = false
    saved = false
    if (props.initialData) {
      // 原封不動帶入已存的分攤，不重新計算
      form.value = JSON.parse(JSON.stringify(props.initialData))
      if (!form.value.customShares) form.value.customShares = {}
      store.travelers.forEach(t => { if (!(t in form.value.customShares!)) form.value.customShares![t] = 0 })
      // 從行程預填的新記帳（還沒有 id）：付款人也預設是自己
      if (!form.value.id && myTraveler.value) form.value.payer = myTraveler.value
      if (!form.value.id && !form.value.date) form.value.date = defaultExpenseDate()
    } else {
      form.value = {
        id: crypto.randomUUID(),
        title: '', 
        amount: 0, 
        currency: store.settings.currency, 
        category: 'food', 
        // 共用行程裡已經認領旅伴的人，預設是自己付錢
        payer: myTraveler.value || store.travelers[0],
        splitMethod: 'average', 
        involved: [...store.travelers], 
        customShares: {},
        date: defaultExpenseDate(),
        split: []
      }
      // 初始化自訂分攤 (Init custom shares)
      if (!form.value.customShares) form.value.customShares = {}
      store.travelers.forEach(t => form.value.customShares![t] = 0)
    }
  }
}



/** 按過儲存才顯示哪裡沒填 */
const tried = ref(false)
/** 已經送出過：面板收起來的動畫還在跑時又點一次，不要記成兩筆 */
let saved = false

/** 把金額平均分給這些人，除不盡的從第一位開始各多一塊（有小數的幣別是一分），加起來剛好 */
const splitEvenly = (total: number, people: string[]) => {
  const unit = moneyDecimals(form.value.currency) || !Number.isInteger(form.value.amount) ? 100 : 1
  const all = Math.round((Number(total) || 0) * unit)
  const each = Math.floor(all / people.length)
  const extra = all - each * people.length
  people.forEach((t, i) => { form.value.customShares![t] = (each + (i < extra ? 1 : 0)) / unit })
}

const fixedTravelers = ref<Set<string>>(new Set())

const initCustomShares = () => {
  if (!store.travelers.length) return
  if (!form.value.customShares) form.value.customShares = {}
  splitEvenly(form.value.amount, store.travelers)
  fixedTravelers.value.clear()
}

const recalculateShares = () => {
    const total = form.value.amount
    let fixedSum = 0
    const fixed = Array.from(fixedTravelers.value)
    
    fixed.forEach(p => {
        if (form.value.customShares) {
            fixedSum += (Number(form.value.customShares[p]) || 0)
        }
    })
    
    const remainingAmount = total - fixedSum
    const others = store.travelers.filter(t => !fixedTravelers.value.has(t))
    
    if (others.length > 0) splitEvenly(remainingAmount, others)
}

const onShareChange = (person: string) => {
    fixedTravelers.value.add(person)
    
    // If everyone is locked (unlocked count <= 0), reset others to pivot
    // "應該是第三人設定時...清除所有人的鎖定註記"
    // This implies we allow N-1 locks (1 person takes variance).
    // Only when we try to lock the Nth person (0 left), we reset.
    if (store.travelers.length - fixedTravelers.value.size <= 0) {
        fixedTravelers.value.clear()
        fixedTravelers.value.add(person)
    }
    
    recalculateShares()
}

/**
 * 自訂分攤只在「使用者自己操作」時重新平均：按「自訂」或改總金額。
 * 以前是 watch splitMethod／amount，打開別人存好的自訂分攤時也會觸發，
 * 畫面被改回平均（例如 500／700 變成 600／600），一按儲存就把正確的資料蓋掉。
 */
const setSplitMethod = (method: 'average' | 'custom') => {
  if (form.value.splitMethod === method) return
  form.value.splitMethod = method
  if (method === 'custom') initCustomShares()
}

const onAmountInput = () => {
  if (form.value.splitMethod === 'custom') initCustomShares()
}

const shareTotal = computed(() => Object.entries(form.value.customShares || {})
  .reduce((sum, [, v]) => sum + (Number(v) || 0), 0))
/** 正數：分攤加起來比總金額少；負數：多 */
const shareDiff = computed(() => form.value.splitMethod === 'custom'
  ? Math.round(((Number(form.value.amount) || 0) - shareTotal.value) * 100) / 100 : 0)

/** 均分時每人要付多少（顯示用） */
const perPerson = computed(() => {
  const n = (form.value.involved || []).length
  if (!n) return ''
  const v = Math.round(((Number(form.value.amount) || 0) / n) * 100) / 100
  return `${form.value.currency} ${v.toLocaleString()}`
})

const toggleInvolved = (person: string) => {
  if (!form.value.involved) form.value.involved = []
  const idx = form.value.involved.indexOf(person)
  if (idx > -1) form.value.involved.splice(idx, 1)
  else form.value.involved.push(person)
}

/** 已結算：記帳鎖住，只能看 */
const locked = computed(() => !!store.settlement)

/** 還不能儲存的原因；都填好了是空字串 */
const problem = computed(() => {
  const f = form.value, amount = Number(f.amount)
  if (!amount || !Number.isFinite(amount)) return '還沒填金額'
  if (!f.title?.trim()) return '還沒填項目名稱'
  if (!f.payer) return '還沒選誰付錢'
  if (f.splitMethod === 'average' && !f.involved?.length) return '至少要選一個人分攤'
  if (shareDiff.value !== 0) return '分攤加起來和總金額不一樣，調整後再儲存'
  if (f.splitMethod === 'custom' && Object.values(f.customShares || {}).some(v => Number(v) * amount < 0)) return '有人的分攤變成負的，檢查一下每個人的金額'
  return ''
})

const save = () => {
  tried.value = true
  if (saved || problem.value) return
  // 深拷貝：存進 store 的資料不能和這個表單共用同一個物件，否則之後表單變動會改到已存的記帳
  const data = JSON.parse(JSON.stringify(form.value)) as Expense
  if (data.splitMethod === 'custom') {
    const shares: Record<string, number> = {}
    for (const [p, v] of Object.entries(data.customShares || {})) shares[p] = Number(v) || 0
    data.customShares = shares
  }
  // 改成別人付或台幣：自己的卡就不算了（別人選的卡不動）
  if (!cardPick.value?.show && !cardPick.value?.unlinked && myCards.cards.some(c => c.id === data.card)) delete data.card
  if (!data.card || !data.cardBonus) delete data.cardBonus
  // 改成不是日圓就不算退稅
  if (!data.refund?.by || data.currency !== 'JPY') delete data.refund
  saved = true
  emit('save', data)
}
</script>
