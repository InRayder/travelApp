<template>
  <!-- 經驗回流：把過去行程沒去成的想去帶進這趟的攻略 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="past-wishes">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div class="relative w-full sm:max-w-lg max-h-[90dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-clock-rotate-left" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">從過去的行程帶入</h3>
            <p class="text-xs text-[#6E695F]">以前想去但沒去成的地方，勾選後加進這趟的攻略</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div v-if="countryName" class="px-5 pb-2 flex gap-2 shrink-0" role="radiogroup" aria-label="範圍">
          <button v-for="o in scopes" :key="o.id" type="button" role="radio" :aria-checked="scope === o.id"
            class="h-8 px-3 rounded-full text-xs font-bold border"
            :class="scope === o.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
            :data-test="`past-wishes-scope-${o.id}`" @click="scope = o.id">{{ o.label }}</button>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-2 flex flex-col gap-2">
          <p v-if="!hasAny" class="py-8 text-center text-sm text-[#6E695F]" data-test="past-wishes-empty">
            旅行護照裡還沒有結束的行程。<br />行程結束後，沒去成的想去會出現在這裡。
          </p>
          <p v-else-if="!list.length" class="py-8 text-center text-sm text-[#6E695F]" data-test="past-wishes-empty">
            {{ scope === 'country' ? `過去去${countryName}的行程沒有沒去成的地方（或都已經在攻略裡）。` : '過去的行程沒有沒去成的地方（或都已經在攻略裡）。' }}
          </p>
          <label v-for="w in list" :key="w.key" class="flex items-center gap-3 rounded-xl bg-white border border-[#EDE6D3] px-3 py-2.5" :data-test="`past-wish-${w.key}`">
            <input type="checkbox" class="w-4 h-4 accent-[#E6B422] shrink-0" :checked="picked.has(w.key)" @change="toggle(w.key)" />
            <span class="w-10 h-10 rounded-lg bg-[#F1ECDD] bg-cover bg-center shrink-0 flex items-center justify-center text-[#B9AE92]" :style="w.thumb ? { backgroundImage: `url('${w.thumb}')` } : {}">
              <font-awesome-icon v-if="!w.thumb" icon="fa-solid fa-bookmark" />
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-sm font-bold truncate">{{ w.name }}<span v-if="w.must" class="ml-1.5 text-[10px] font-bold text-[#8A6A06] bg-[#FBE7A6] rounded px-1 py-px align-middle">一定要</span></span>
              <span class="block text-[11px] text-[#8A8478] truncate">{{ w.fromTitle }}・{{ w.fromStart.slice(0, 7).replace('-', '/') }}{{ w.desc ? `・${w.desc}` : '' }}</span>
            </span>
          </label>
        </div>

        <footer class="px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-[#EDE6D3] flex items-center gap-3 shrink-0">
          <button v-if="list.length" type="button" class="text-xs font-bold text-[#6E695F]" @click="toggleAll">{{ picked.size === list.length ? '全部取消' : '全選' }}</button>
          <span class="flex-1"></span>
          <button type="button" class="h-11 px-5 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!picked.size" data-test="past-wishes-add" @click="add">
            加進攻略{{ picked.size ? `（${picked.size}）` : '' }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { pastEntries } from '../../services/experience'
import { carryOverWishes, wishToGuide } from '../../utils/experience'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'added', keys: string[]): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()

const current = computed(() => ({ id: store.id || '', title: store.title, startDate: store.startDate }))
const dest = computed(() => store.destination)
const countryName = computed(() => dest.value.country || '')
const scope = ref<'country' | 'all'>('country')
const scopes = computed(() => [
  { id: 'country' as const, label: `只看${countryName.value}` },
  { id: 'all' as const, label: '全部國家' },
])
const entries = computed(() => pastEntries(current.value))
const hasAny = computed(() => Object.keys(entries.value).length > 0)
const list = computed(() => carryOverWishes(entries.value, {
  ...(scope.value === 'country' && countryName.value ? { country: dest.value.id, countryName: countryName.value } : {}),
  existing: Object.keys(store.attractionGuides || {}),
}))

const picked = ref(new Set<string>())
watch(() => props.isOpen, open => {
  if (!open) return
  scope.value = 'country'
  picked.value = new Set(list.value.filter(w => w.must).map(w => w.key))
})
watch(scope, () => { picked.value = new Set([...picked.value].filter(k => list.value.some(w => w.key === k))) })

const toggle = (key: string) => {
  const next = new Set(picked.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  picked.value = next
}
const toggleAll = () => { picked.value = picked.value.size === list.value.length ? new Set() : new Set(list.value.map(w => w.key)) }

function add() {
  if (!store.canEditTrip) {
    store.guardEdit()
    return
  }
  const chosen = list.value.filter(w => picked.value.has(w.key))
  chosen.forEach((w, i) => store.updateGuide(w.name, wishToGuide(w, i)))
  useNotificationStore().add(`已把 ${chosen.length} 個地方加進攻略`, 'success')
  emit('added', chosen.map(w => w.name))
  emit('close')
}
</script>
