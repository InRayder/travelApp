<template>
  <!-- 找東西：輸入框固定在最上面，鍵盤從下面出來，不用量鍵盤多高 -->
  <div v-if="isOpen" class="fixed inset-0 flex flex-col bg-[#FDFCF6] text-[#2E2C29]" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="title" data-test="find-sheet" @keydown.esc="emit('close')">
    <div class="shrink-0 flex gap-2 px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))] bg-[#F3ECDA]" data-test="find-bar">
      <input ref="input" v-model="q" type="search" enterkeyhint="search" class="flex-1 min-w-0 h-[52px] px-4 rounded-2xl border-2 border-[#2E2C29] bg-white text-[17px]" placeholder="站名、確認碼、功能" aria-label="找東西" data-test="find-input" @keydown.enter="!$event.isComposing && hideKeyboard()" />
      <button type="button" class="w-16 font-bold" data-test="find-close" @click="emit('close')">關閉</button>
    </div>
    <!-- 一滑清單就收鍵盤，被鍵盤蓋住的結果才看得到 -->
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]" data-test="find-list" @touchmove.passive="hideKeyboard">
      <h2 class="text-xl font-black mb-1">{{ title }}</h2>
      <p v-if="!q && !purpose" class="text-sm text-[#6A645A]">有確認碼、有票券的站和常用功能</p>
      <button v-for="p in pages" :key="p.id" type="button" class="row" :data-test="`find-page-${p.id}`" @click="emit('page', p)">
        <span class="dot bg-[#F3ECDA]"><font-awesome-icon :icon="p.icon" /></span>
        <span class="flex-1 min-w-0"><b class="block truncate">{{ p.label }}</b><span class="block text-[13px] text-[#6A645A]">功能</span></span>
      </button>
      <button v-for="s in stops" :key="s.event.id" type="button" class="row" data-test="find-stop" @click="emit('stop', s.day, s.event)">
        <StopIcon :event="s.event" />
        <span class="flex-1 min-w-0"><b class="block truncate">{{ s.event.title }}</b><span class="block text-[13px] text-[#6A645A] truncate">{{ [dateText(store.days[s.day].dateStr), s.event.time, s.event.booking?.code && `確認碼 ${s.event.booking.code}`, s.event.location].filter(Boolean).join('・') }}</span></span>
        <font-awesome-icon v-if="ticketsOf(s.event.id).length" icon="fa-solid fa-qrcode" class="text-[#8A6A00]" />
      </button>
      <p v-if="!pages.length && !stops.length" class="py-4 text-[15px] text-[#6A645A]">{{ q ? '找不到，換個字試試' : purpose === 'ticket' ? '還沒有放票券' : '行程裡還沒有站' }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import type { FindFor } from '../../composables/usePhone'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useDynamicZIndex } from '../../composables/useZIndex'
import type { MenuItem } from '../../data/menuItems'
import { menuPrefs } from '../../services/menu'
import { ticketsOf } from '../../services/tickets'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { dateText } from '../../utils/dayLabel'
import { menuEntries } from '../../utils/menuPrefs'
import StopIcon from './StopIcon.vue'

const props = defineProps<{ isOpen: boolean; purpose: FindFor }>()
const emit = defineEmits<{ close: []; stop: [day: number, e: Event]; page: [item: MenuItem] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const ai = useAiAvailable()
const q = ref('')
const input = ref<HTMLInputElement | null>(null)
const title = computed(() => props.purpose === 'ticket' ? '出示哪一站的票券？' : props.purpose === 'nav' ? '導航到哪一站？' : '找東西')

const word = computed(() => q.value.trim().toLowerCase())
const all = computed(() => store.days.flatMap((d, day) => d.events.map(event => ({ event, day }))))
const stops = computed(() => {
  const catName = (e: Event) => store.categories.find(c => c.id === e.category)?.name || ''
  const hit = (e: Event) => [e.title, e.location, e.notes, e.booking?.code, e.booking?.note, catName(e)].join(' ').toLowerCase().includes(word.value)
  const list = props.purpose === 'ticket' ? all.value.filter(s => ticketsOf(s.event.id).length || s.event.transports?.some(t => t.passId)) : all.value
  if (word.value) return list.filter(s => hit(s.event)).slice(0, 12)
  return props.purpose ? list.slice(0, 30) : list.filter(s => s.event.booking?.code || ticketsOf(s.event.id).length).slice(0, 4)
})
const pages = computed(() => {
  if (props.purpose) return []
  const e = menuEntries(menuPrefs.value), list = [...e.bar, ...e.more, ...e.off].filter(i => (ai.value || !i.ai) && (!i.link?.trip || i.link.trip === store.id))
  return word.value ? list.filter(i => i.label.toLowerCase().includes(word.value)) : list.filter(i => ['checklist', 'journal', 'settings'].includes(i.id))
})

const hideKeyboard = () => input.value?.blur()
watch(() => props.isOpen, async open => {
  if (!open) return
  q.value = ''
  await nextTick()
  // 挑一站時先看清單，不急著跳鍵盤
  if (!props.purpose) input.value?.focus({ preventScroll: true })
}, { immediate: true })
</script>

<style scoped>
.row { width: 100%; min-height: 58px; padding: 6px 0; display: flex; align-items: center; gap: 12px; text-align: left; border-bottom: 1.5px solid #EAE3D0; }
.dot { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; font-size: 14px; flex: none; }
</style>
