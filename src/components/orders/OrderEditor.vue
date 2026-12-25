<template>
  <!-- 一筆訂單：上面勾要不要放、下面可以改 -->
  <section class="rounded-2xl bg-white border p-3" :class="o.keep && problem ? 'border-[#E9C4B6]' : 'border-[#EDE6D3]'" data-test="order-row">
    <div class="flex items-start gap-3">
      <input :id="`keep-${o.id}`" type="checkbox" class="mt-1 w-5 h-5 accent-[#E6B422] shrink-0" :checked="o.keep" data-test="order-keep" @change="set({ keep: ($event.target as HTMLInputElement).checked })">
      <label :for="`keep-${o.id}`" class="flex-1 min-w-0 cursor-pointer">
        <span class="block text-xs text-[#6E695F]"><font-awesome-icon :icon="ICON[o.kind]" class="mr-1" />{{ KIND[o.kind] }}・{{ when }}</span>
        <span class="block font-bold break-words">{{ name }}</span>
      </label>
      <button type="button" class="h-11 px-2 -mr-1 text-sm font-bold text-[#8A6A00] shrink-0" :aria-expanded="open" data-test="order-edit" @click="open = !open">{{ open ? '收起' : '修改' }}</button>
    </div>

    <p v-if="problem" class="mt-1 pl-8 text-sm font-bold text-[#A33D2B]" data-test="order-problem">{{ problem }}</p>
    <fieldset v-else-if="match && o.keep" class="mt-2 ml-8 text-sm" data-test="order-match">
      <legend class="text-[#6E695F]">{{ match.sure ? '行程裡已經有' : '這天行程裡有住宿' }}「{{ match.event.title }}」</legend>
      <label class="mt-1 flex items-center gap-2 min-h-9"><input type="radio" :name="`target-${o.id}`" class="w-4 h-4 accent-[#E6B422]" :checked="!!o.target" data-test="order-fill" @change="set({ target: match.event.id! })">補進去，只填空白的欄位</label>
      <label class="flex items-center gap-2 min-h-9"><input type="radio" :name="`target-${o.id}`" class="w-4 h-4 accent-[#E6B422]" :checked="!o.target" data-test="order-new" @change="set({ target: '' })">另外新增一站</label>
    </fieldset>

    <div v-if="open" class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
      <label v-for="f in fields" :key="f.key" class="block min-w-0 text-xs font-bold text-[#6E695F]" :class="f.wide ? 'col-span-2' : ''">{{ f.label }}
        <input :type="f.type || 'text'" :value="o[f.key]" :maxlength="f.type ? undefined : f.max || 80" class="mt-1 w-full min-w-0 h-11 px-3 rounded-xl bg-[#FBF8EF] border border-[#E4DCC6] text-[15px] font-normal text-[#33312D]" :data-test="`order-${f.key}`" @change="edit(f.key, ($event.target as HTMLInputElement).value)">
      </label>
      <label v-if="o.kind === 'other'" class="col-span-2 text-xs font-bold text-[#6E695F]">類別
        <select :value="o.category" class="mt-1 w-full h-11 px-3 rounded-xl bg-[#FBF8EF] border border-[#E4DCC6] text-[15px] font-normal text-[#33312D]" @change="set({ category: ($event.target as HTMLSelectElement).value as OrderDraft['category'] })">
          <option value="fun">景點、門票</option><option value="food">餐廳</option><option value="transport">交通</option>
        </select>
      </label>
      <button type="button" class="col-span-2 h-10 text-sm font-bold text-[#A33D2B]" data-test="order-remove" @click="emit('remove')">拿掉這一筆</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { findMatch, orderProblem, type OrderDraft, type OrderKind, type TripDays } from '../../utils/orders'

const props = defineProps<{ order: OrderDraft; trip: TripDays; startOpen?: boolean }>()
const emit = defineEmits<{ change: [order: OrderDraft]; remove: [] }>()

const KIND: Record<OrderKind, string> = { flight: '航班', stay: '住宿', other: '票券、訂位' }
const ICON: Record<OrderKind, string> = { flight: 'fa-solid fa-plane', stay: 'fa-solid fa-bed', other: 'fa-solid fa-ticket' }

type Key = Exclude<keyof OrderDraft, 'id' | 'kind' | 'keep' | 'category' | 'target'>
interface Field { key: Key; label: string; type?: 'date' | 'time'; wide?: boolean; max?: number }
const MORE: Field[] = [
  { key: 'code', label: '確認碼', max: 60 },
  { key: 'freeCancelUntil', label: '免費取消到', type: 'date' },
  { key: 'note', label: '備註', wide: true, max: 200 },
]
const FIELDS: Record<OrderKind, Field[]> = {
  flight: [
    { key: 'flightNo', label: '航班編號', max: 10 }, { key: 'date', label: '起飛日期', type: 'date' },
    { key: 'from', label: '出發機場' }, { key: 'to', label: '抵達機場' },
    { key: 'time', label: '起飛（當地）', type: 'time' }, { key: 'endTime', label: '抵達（當地）', type: 'time' }, ...MORE,
  ],
  stay: [
    { key: 'title', label: '名稱', wide: true }, { key: 'place', label: '地址', wide: true, max: 120 },
    { key: 'date', label: '入住日', type: 'date' }, { key: 'time', label: '入住時間', type: 'time' },
    { key: 'endDate', label: '退房日', type: 'date' }, { key: 'endTime', label: '退房時間', type: 'time' }, ...MORE,
  ],
  other: [
    { key: 'title', label: '名稱', wide: true }, { key: 'place', label: '地點', wide: true, max: 120 },
    { key: 'date', label: '日期', type: 'date' }, { key: 'time', label: '開始時間', type: 'time' }, { key: 'endTime', label: '結束時間', type: 'time' }, ...MORE,
  ],
}

const o = computed(() => props.order)
const open = ref(!!props.startOpen)
const fields = computed(() => FIELDS[o.value.kind])
const problem = computed(() => orderProblem(o.value, props.trip))
const match = computed(() => findMatch(o.value, props.trip))
/** 年份和行程不同時寫出來，才看得懂為什麼放不進去 */
const md = (iso: string) => iso ? iso.split('-').map(Number).slice(iso.slice(0, 4) === props.trip.startDate.slice(0, 4) ? 1 : 0).join('/') : '沒有日期'
const when = computed(() => {
  const x = o.value
  if (x.kind === 'stay') return `${md(x.date)}${x.endDate ? ` 到 ${md(x.endDate)}` : ''}`
  return [md(x.date), x.time && x.endTime ? `${x.time} 到 ${x.endTime}` : x.time].filter(Boolean).join(' ')
})
const name = computed(() => {
  const x = o.value
  if (x.kind !== 'flight') return x.title || '還沒填名稱'
  return [x.flightNo, x.from && x.to ? `${x.from} → ${x.to}` : ''].filter(Boolean).join('　') || '還沒填航班'
})

const set = (patch: Partial<OrderDraft>) => emit('change', { ...o.value, ...patch })
/** 改了內容，要重新看是不是行程裡的某一站；原本沒勾是因為缺資料的，補好就幫忙勾起來 */
function edit(key: Key, value: string) {
  const upper = key === 'flightNo' || key === 'from' || key === 'to'
  const next = { ...o.value, [key]: upper ? value.trim().toUpperCase() : value.trim() }
  const m = findMatch(next, props.trip)
  if (m?.event.id !== match.value?.event.id) next.target = m?.sure ? m.event.id! : ''
  if (problem.value && !orderProblem(next, props.trip)) next.keep = true
  emit('change', next)
}
</script>
