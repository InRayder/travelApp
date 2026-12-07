<template>
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end justify-center pointer-events-none md:items-center md:p-6" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/30 pointer-events-auto transition-opacity" @click="emit('close')"></div>
      <div class="bg-white w-full max-w-md rounded-t-3xl p-6 md:max-w-xl md:rounded-3xl md:p-8 pointer-events-auto shadow-2xl modal-body flex flex-col relative z-50">
        
        <div class="flex justify-between items-center mb-6 shrink-0">
          <h3 class="font-bold text-lg flex items-center gap-2">
            <span class="w-8 h-8 rounded-full bg-jp-accent-green text-white flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-yen-sign" /></span>
            {{ initialData ? '編輯支出' : '新增支出' }}
          </h3>
          <div class="flex gap-2">
            <button v-if="initialData" @click="emit('delete')" class="text-gray-400 hover:text-red-500"><font-awesome-icon icon="fa-solid fa-trash" /></button>
            <button @click="emit('close')" class="text-gray-400 hover:text-gray-600"><font-awesome-icon icon="fa-solid fa-times" /></button>
          </div>
        </div>

        <div class="space-y-5 overflow-y-auto flex-1 pb-6 px-1 hide-scrollbar">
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

          <!-- Title & Category -->
          <div class="flex gap-3">
            <div class="flex-1">
              <label class="text-xs font-bold text-gray-500 block mb-1">項目名稱</label>
              <input v-model="form.title" class="w-full bg-gray-50 p-3 rounded-xl outline-none focus:ring-2 focus:ring-jp-accent-green" placeholder="e.g. 拉麵">
            </div>
            <div class="w-1/3">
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
                {{ p }}
              </button>
            </div>
          </div>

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
                  {{ p }}
                </button>
              </div>
            </div>

            <div v-else class="space-y-2">
              <div v-for="p in store.travelers" :key="p" class="flex items-center gap-2">
                <span class="text-sm font-bold text-gray-600 w-12">{{ p }}</span>
                <input v-if="form.customShares" v-model.number="form.customShares[p]" @input="onShareChange(p)" type="number" class="flex-1 bg-white p-2 rounded-lg border border-gray-200 text-xs font-mono" placeholder="金額" :data-test="`share-${p}`">
              </div>
              <div class="text-xs" :class="shareDiff === 0 ? 'text-gray-400' : 'text-[#C2363B] font-bold'" data-test="share-total">
                分攤合計 {{ shareTotal }} / {{ form.amount || 0 }}<span v-if="shareDiff !== 0">（差 {{ shareDiff > 0 ? '少' : '多' }} {{ Math.abs(shareDiff) }}，請調整後再儲存）</span>
              </div>
            </div>
          </div>
        </div>

        <div class="pt-4 border-t border-gray-100 flex gap-3 shrink-0">
          <button @click="emit('close')" class="flex-1 py-3 rounded-xl bg-gray-100 text-gray-600 font-bold">取消</button>
          <button @click="save" class="flex-[2] py-3 rounded-xl bg-jp-accent-green text-white font-bold shadow-lg shadow-green-500/30">儲存支出</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { useTravelerLinks } from '../composables/useTravelerLinks'
import { ref, watch, toRef, computed } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import type { Expense } from '../stores/trip.ts'
import { useDynamicZIndex } from '../composables/useZIndex'

const props = defineProps<{
  isOpen: boolean
  initialData?: Expense | null
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close', 'save', 'delete'])

const store = useTripStore()
const { myTraveler } = useTravelerLinks()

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

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    fixedTravelers.value.clear()
    if (props.initialData) {
      // 原封不動帶入已存的分攤，不重新計算
      form.value = JSON.parse(JSON.stringify(props.initialData))
      if (!form.value.customShares) form.value.customShares = {}
      store.travelers.forEach(t => { if (!(t in form.value.customShares!)) form.value.customShares![t] = 0 })
      // 從行程預填的新記帳（還沒有 id）：付款人也預設是自己
      if (!form.value.id && myTraveler.value) form.value.payer = myTraveler.value
    } else {
      form.value = {
        id: Date.now().toString(),
        title: '', 
        amount: 0, 
        currency: store.settings.currency, 
        category: 'food', 
        // 共用行程裡已經認領旅伴的人，預設是自己付錢
        payer: myTraveler.value || store.travelers[0],
        splitMethod: 'average', 
        involved: [...store.travelers], 
        customShares: {},
        date: store.days[0].dateStr.split(' ')[0],
        split: []
      }
      // 初始化自訂分攤 (Init custom shares)
      if (!form.value.customShares) form.value.customShares = {}
      store.travelers.forEach(t => form.value.customShares![t] = 0)
    }
  }
})



const fixedTravelers = ref<Set<string>>(new Set())

const initCustomShares = () => {
  const total = form.value.amount
  const count = store.travelers.length
  if (count === 0) return
  
  const avg = Math.floor(total / count)
  const remainder = total % count
  
  if (!form.value.customShares) form.value.customShares = {}
  store.travelers.forEach((t, i) => {
    form.value.customShares![t] = avg + (i < remainder ? 1 : 0)
  })
  fixedTravelers.value.clear()
}

const recalculateShares = () => {
    const total = form.value.amount
    let fixedSum = 0
    const fixed = Array.from(fixedTravelers.value)
    
    fixed.forEach(p => {
        if (form.value.customShares) {
            fixedSum += (form.value.customShares[p] || 0)
        }
    })
    
    const remainingAmount = total - fixedSum
    const others = store.travelers.filter(t => !fixedTravelers.value.has(t))
    
    if (others.length > 0) {
        const avg = Math.floor(remainingAmount / others.length)
        const remainder = remainingAmount % others.length
        
        others.forEach((t, i) => {
            if (form.value.customShares) {
                form.value.customShares[t] = avg + (i < remainder ? 1 : 0)
            }
        })
    }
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

const toggleInvolved = (person: string) => {
  if (!form.value.involved) form.value.involved = []
  const idx = form.value.involved.indexOf(person)
  if (idx > -1) form.value.involved.splice(idx, 1)
  else form.value.involved.push(person)
}

const save = () => {
  if (!form.value.title || form.value.amount === undefined) return
  if (shareDiff.value !== 0) return
  // 深拷貝：存進 store 的資料不能和這個表單共用同一個物件，否則之後表單變動會改到已存的記帳
  const data = JSON.parse(JSON.stringify(form.value)) as Expense
  if (data.splitMethod === 'custom') {
    const shares: Record<string, number> = {}
    for (const [p, v] of Object.entries(data.customShares || {})) shares[p] = Number(v) || 0
    data.customShares = shares
  }
  emit('save', data)
}
</script>
