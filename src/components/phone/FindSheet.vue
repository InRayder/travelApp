<template>
  <!-- 找東西：手機整個畫面，輸入框固定在最上面，鍵盤從下面出來，不用量鍵盤多高；iPad、電腦是中間的小視窗 -->
  <div v-if="isOpen" class="hidden md:block fixed inset-0 bg-black/40" :style="{ zIndex }" @click="emit('close')"></div>
  <div v-if="isOpen" class="fixed inset-0 md:inset-auto md:top-[9vh] md:left-1/2 md:-translate-x-1/2 md:w-[580px] md:h-[min(76vh,680px)] md:rounded-3xl md:shadow-2xl overflow-hidden flex flex-col bg-[#FDFCF6] text-[#2E2C29]" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="title" data-test="find-sheet" @keydown.esc="emit('close')">
    <div class="shrink-0 flex gap-2 px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))] bg-[#F3ECDA]" data-test="find-bar">
      <input ref="input" v-model="q" type="search" enterkeyhint="search" class="flex-1 min-w-0 h-[52px] px-4 rounded-2xl border-2 border-[#2E2C29] bg-white text-[17px]" placeholder="站名、確認碼、功能" aria-label="找東西" data-test="find-input" @keydown.enter="!$event.isComposing && enter()" />
      <button type="button" class="w-16 font-bold" data-test="find-close" @click="emit('close')">關閉</button>
    </div>
    <!-- 一滑清單就收鍵盤，被鍵盤蓋住的結果才看得到 -->
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]" data-test="find-list" @touchmove.passive="hideKeyboard">
      <h2 class="text-xl font-black mb-1">{{ title }}</h2>
      <p v-if="!q && !purpose" class="text-sm text-[#6A645A]">有確認碼、有票券的站和常用功能</p>
      <button v-for="h in hits.open" :key="h.id" type="button" class="row" :data-test="`find-page-${h.id}`" @click="emit('pick', h.target)">
        <span class="dot bg-[#F3ECDA]"><font-awesome-icon :icon="h.icon" /></span>
        <span class="flex-1 min-w-0"><b class="block truncate">{{ h.label }}</b><span class="block text-[13px] text-[#6A645A] truncate">{{ h.sub }}</span></span>
      </button>
      <button v-for="s in stops" :key="s.event.id" type="button" class="row" data-test="find-stop" @click="emit('stop', s.day, s.event)">
        <StopIcon :event="s.event" />
        <span class="flex-1 min-w-0"><b class="block truncate">{{ s.event.title }}</b><span class="block text-[13px] text-[#6A645A] truncate">{{ [dateText(store.days[s.day].dateStr), s.event.time, s.event.booking?.code && `確認碼 ${s.event.booking.code}`, s.event.location].filter(Boolean).join('・') }}</span></span>
        <font-awesome-icon v-if="ticketsOf(s.event.id).length" icon="fa-solid fa-qrcode" class="text-[#8A6A00]" />
      </button>
      <button v-for="h in hits.more" :key="h.id" type="button" class="row" :data-test="`find-more-${h.id}`" @click="emit('pick', h.target)">
        <span class="dot border-[1.5px] border-[#EAE3D0]"><font-awesome-icon :icon="h.icon" /></span>
        <span class="flex-1 min-w-0"><b class="block truncate">{{ h.label }}</b><span class="block text-[13px] text-[#6A645A]">{{ h.sub }}</span></span>
      </button>
      <p v-if="!hits.open.length && !hits.more.length && !stops.length" class="py-4 text-[15px] text-[#6A645A]">{{ q ? '找不到，換個字試試' : purpose === 'ticket' ? '還沒有放票券' : '行程裡還沒有站' }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import type { FindFor } from '../../composables/usePhone'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { loadFindHelp, pageHit, searchFeatures, type FindTarget } from '../../services/findFeatures'
import { menuPrefs } from '../../services/menu'
import { ticketsOf } from '../../services/tickets'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { dateText } from '../../utils/dayLabel'
import { menuEntries } from '../../utils/menuPrefs'
import StopIcon from './StopIcon.vue'

const props = defineProps<{ isOpen: boolean; purpose: FindFor }>()
const emit = defineEmits<{ close: []; stop: [day: number, e: Event]; pick: [target: FindTarget] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const ai = useAiAvailable()
const { isPhone } = useLayoutMode()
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
/** 功能：能直接打開的排在站的前面，設定和使用說明排在後面 */
const hits = computed(() => {
  if (props.purpose) return { open: [], more: [] }
  const e = menuEntries(menuPrefs.value), pages = [...e.bar, ...e.more, ...e.off].filter(i => (ai.value || !i.ai) && (!i.link?.trip || i.link.trip === store.id))
  return word.value ? searchFeatures(word.value, pages, ai.value) : { open: pages.filter(i => ['checklist', 'journal', 'settings'].includes(i.id)).map(pageHit), more: [] }
})

const hideKeyboard = () => input.value?.blur()
/** 手機按 Enter 只收鍵盤；iPad、電腦直接打開第一個 */
const enter = () => {
  if (isPhone.value || !word.value) return hideKeyboard()
  const first = hits.value.open[0], stop = stops.value[0], more = hits.value.more[0]
  if (first) emit('pick', first.target)
  else if (stop) emit('stop', stop.day, stop.event)
  else if (more) emit('pick', more.target)
}
watch(() => props.isOpen, async open => {
  if (!open) return
  q.value = ''
  if (!props.purpose) void loadFindHelp()
  await nextTick()
  // 挑一站時先看清單，不急著跳鍵盤
  if (!props.purpose) input.value?.focus({ preventScroll: true })
}, { immediate: true })
</script>

<style scoped>
.row { width: 100%; min-height: 58px; padding: 6px 0; display: flex; align-items: center; gap: 12px; text-align: left; border-bottom: 1.5px solid #EAE3D0; }
.dot { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; font-size: 14px; flex: none; }
</style>
