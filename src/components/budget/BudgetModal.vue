<template>
  <div class="fixed inset-0 flex items-end sm:items-center justify-center sm:px-4" :style="{ zIndex }" data-test="budget-modal">
    <div class="absolute inset-0 bg-black/30 backdrop-blur-sm" @click="emit('close')"></div>
    <div class="relative z-10 w-full sm:max-w-md max-h-[90vh] flex flex-col bg-[#FDFCF6] rounded-t-3xl sm:rounded-3xl shadow-xl overflow-hidden text-[#2E2C29]">
      <div class="px-5 pt-5 pb-3 flex items-center gap-2 border-b border-[#EDE6D3]">
        <h3 class="text-lg font-bold">行前預算</h3><ScopeMark kind="all" /><span class="flex-1"></span>
        <button type="button" class="w-9 h-9 rounded-full hover:bg-[#F1ECDF]" aria-label="關閉" @click="emit('close')">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
        <label class="block">
          <span class="text-sm font-bold">整趟總預算（全員合計，{{ base }}）</span>
          <input v-model.number="total" type="number" inputmode="numeric" min="0" class="mt-1.5 h-12 w-full rounded-xl border border-[#E5DFCE] bg-white px-3 text-lg tabular-nums" placeholder="不填就用下面各類加總" data-test="budget-total-input" />
          <span v-if="people > 1 && (total || 0) > 0" class="mt-1 block text-xs text-[#6E695F]">每人約 {{ money((total || 0) / people) }}</span>
        </label>

        <div>
          <div class="flex items-center gap-2">
            <span class="flex-1 text-sm font-bold">各類預算（選填）</span>
            <button v-if="hasSuggest" type="button" class="text-[13px] font-bold text-[#B88A0A] underline" data-test="budget-use-suggest" @click="useSuggest">用行程預估帶入</button>
          </div>
          <div class="mt-2 flex flex-col gap-2">
            <div v-for="c in store.categories" :key="c.id" class="flex items-center gap-2">
              <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: categoryStyle(c.id).pin }"></span>
              <span class="w-16 shrink-0 text-sm truncate">{{ c.name }}</span>
              <input v-model.number="cats[c.id]" type="number" inputmode="numeric" min="0" class="h-10 flex-1 min-w-0 rounded-xl border border-[#E5DFCE] bg-white px-3 tabular-nums" :placeholder="suggest[c.id] ? `預估 ${Math.round(suggest[c.id]).toLocaleString()}` : '—'" :data-test="`budget-cat-input-${c.id}`" />
            </div>
          </div>
          <p class="mt-2 text-xs text-[#6E695F] leading-relaxed">
            <template v-if="hasSuggest">「預估」是行程上每站的費用、車資和用到的票券 × {{ people }} 人加總，住宿、機票沒填在行程上的話要自己補。</template>
            <template v-else>行程上的站點填了費用，這裡會幫你算預估。</template>
          </p>
          <p v-if="catSum > 0" class="mt-1 text-xs text-[#55504A]">各類加總 {{ money(catSum) }}<template v-if="(total || 0) > 0 && catSum > (total || 0)">，比總預算多 {{ money(catSum - (total || 0)) }}</template></p>
        </div>
      </div>

      <div class="px-5 py-4 border-t border-[#EDE6D3] flex flex-wrap gap-2">
        <ScopeSave kind="all" class="w-full" />
        <button v-if="existing" type="button" class="h-12 px-4 rounded-xl border border-[#E5DFCE] text-[15px] font-bold text-[#C0392B]" data-test="budget-clear" @click="clear">清除</button>
        <button type="button" class="h-12 flex-1 rounded-xl bg-[#2E2C29] text-white text-[15px] font-bold disabled:opacity-40" :disabled="!valid" data-test="budget-save" @click="save">儲存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ScopeSave from '../scope/ScopeSave.vue'
import ScopeMark from '../scope/ScopeMark.vue'
import { computed, reactive, ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { convertAmount } from '../../utils/eventForm'
import { suggestFromItinerary } from '../../utils/budget'
import { categoryStyle } from '../tablet/categoryStyle'

const emit = defineEmits<{ close: [] }>()
const store = useTripStore()
const { zIndex } = useDynamicZIndex(ref(true))

const base = computed(() => (store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'))
const people = computed(() => Math.max(1, store.travelers.length))
const existing = store.settings.budget
const conv = (n?: number) => (n && existing?.currency && existing.currency !== base.value ? Math.round(convertAmount(n, existing.currency, base.value, store.currencies)) : n)

const total = ref<number | undefined>(conv(existing?.total) || undefined)
const cats = reactive<Record<string, number | undefined>>(
  Object.fromEntries(Object.entries(existing?.categories || {}).map(([k, v]) => [k, conv(v) || undefined])),
)
const suggest = computed(() => suggestFromItinerary(store.days, people.value, base.value, store.currencies, store.passes))
const hasSuggest = computed(() => Object.keys(suggest.value).length > 0)
const catSum = computed(() => Object.values(cats).reduce<number>((s, v) => s + (Number(v) > 0 ? Number(v) : 0), 0))
const valid = computed(() => (Number(total.value) || 0) > 0 || catSum.value > 0)
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`

function useSuggest() {
  for (const [k, v] of Object.entries(suggest.value)) if (!(Number(cats[k]) > 0)) cats[k] = v
}

function save() {
  const categories: Record<string, number> = {}
  for (const [k, v] of Object.entries(cats)) if (Number(v) > 0) categories[k] = Number(v)
  const t = Number(total.value) || 0
  store.updateSettings({ budget: { currency: base.value, ...(t > 0 ? { total: t } : {}), categories } })
  emit('close')
}

function clear() {
  store.updateSettings({ budget: undefined })
  emit('close')
}
</script>
