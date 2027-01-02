<template>
  <!-- 放票券、刪票券 -->
  <TodaySheet :isOpen="ticketBox.mode === 'edit'" :title="`${ticketBox.title} 的${name}`" scope="me" data-test="ticket-sheet" @close="close">
    <p v-if="!list.length" class="text-[15px] leading-relaxed text-[#55504A]">{{ ticketBox.boarding ? '報到後，把登機證截圖放進來，到機場一按就全螢幕打開給人掃。' : '把門票、訂房確認信的截圖放進來，到了直接打開給人看。' }}</p>
    <ul v-else class="grid grid-cols-3 gap-2.5">
      <li v-for="(t, i) in list" :key="t.id" class="flex flex-col" data-test="ticket-item">
        <button type="button" class="aspect-square rounded-2xl overflow-hidden border border-[#E5DFCE] bg-white" :aria-label="`看第 ${i + 1} 張`" @click="show(i)">
          <img :src="t.thumb" alt="" class="w-full h-full object-cover" />
        </button>
        <button type="button" class="h-11 text-[13px]" :class="asking === t.id ? 'font-bold text-[#B5473A]' : 'text-[#6E695F]'" data-test="ticket-delete" @click="remove(t.id)">{{ asking === t.id ? '確定刪掉？' : '刪掉' }}</button>
      </li>
    </ul>
    <label class="mt-4 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2 focus-within:outline-3 focus-within:outline-[#2E2C29]" :class="busy ? 'opacity-60' : 'cursor-pointer'">
      <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-plus'" :spin="busy" />{{ busy ? '放進去…' : list.length ? '再放一張' : '選截圖' }}
      <input type="file" accept="image/*" multiple class="sr-only" :disabled="busy" data-test="ticket-file" @change="pick" />
    </label>
    <WalletTip v-if="ticketBox.boarding" title="想放進手機錢包？" class="mt-3.5">先到航空公司 App，在登機證頁面按「加到錢包」。</WalletTip>
    <p v-if="error" class="mt-2 text-sm font-bold text-[#B5473A]" role="alert" data-test="ticket-error">{{ error }}</p>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">只存在這台裝置，旅伴看不到，沒網路也打得開。清除瀏覽器資料或換手機就沒有了，原本的票請留著。PDF 請先截圖。不要放護照和信用卡。</p>
  </TodaySheet>

  <!-- 全螢幕出示：底色用白的，螢幕比較亮、條碼比較好掃 -->
  <div v-if="ticketBox.mode === 'show'" ref="viewer" role="dialog" aria-modal="true" :aria-label="`${ticketBox.title} 的${name}`" tabindex="-1"
    class="fixed inset-0 bg-white text-[#2E2C29] flex flex-col outline-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" :style="{ zIndex }" data-test="ticket-show"
    @keydown.esc="close" @keydown.left="go(at - 1)" @keydown.right="go(at + 1)">
    <header class="shrink-0 h-14 pl-4 pr-1.5 flex items-center gap-2">
      <h2 class="flex-1 min-w-0 text-[17px] font-black truncate">{{ ticketBox.title }}</h2>
      <button type="button" class="h-11 px-3 text-sm font-bold text-[#55504A]" data-test="ticket-manage" @click="ticketBox.mode = 'edit'">管理</button>
      <button type="button" class="w-11 h-11 rounded-full text-lg" aria-label="關閉" data-test="ticket-close" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
    </header>
    <div ref="track" class="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory [scrollbar-width:none]" @scroll.passive="onScroll">
      <div v-for="(t, i) in list" :key="t.id" class="w-full h-full shrink-0 snap-center overflow-auto flex">
        <p v-if="files[t.id] === null" class="m-auto px-8 text-center text-[#6E695F]">這張圖讀不到了，可能被系統清掉。到「管理」刪掉後再放一次。</p>
        <img v-else-if="files[t.id]" :src="files[t.id]!" :alt="`${ticketBox.title} 的${name}，第 ${i + 1} 張`" class="m-auto shrink-0" :class="zoomed ? 'max-w-none' : 'max-w-full max-h-full object-contain'"
          :style="zoomed ? { width: `${widthOf(t.id)}px` } : undefined" data-test="ticket-image" @load="measure(t.id, $event)" @click="zoomed = !zoomed" />
      </div>
    </div>
    <div v-if="ticketBox.boarding && wallet" class="shrink-0 px-4 pt-2">
      <button type="button" class="w-full h-12 rounded-2xl border-2 border-[#2E2C29] font-black flex items-center justify-center gap-2" data-test="ticket-wallet" @click="walletOpen = true"><font-awesome-icon icon="fa-solid fa-wallet" />怎麼加到 {{ wallet }} 錢包</button>
    </div>
    <footer class="shrink-0 h-16 px-4 flex items-center gap-3">
      <button v-if="list.length > 1" type="button" class="w-12 h-12 rounded-full bg-[#F3ECDA] disabled:opacity-30" aria-label="上一張" :disabled="at <= 0" @click="go(at - 1)"><font-awesome-icon icon="fa-solid fa-chevron-left" /></button>
      <p class="flex-1 min-w-0 text-center text-[13px] text-[#6E695F]"><b v-if="list.length > 1" class="mr-2 text-[#2E2C29] tabular-nums" data-test="ticket-count">{{ at + 1 }} / {{ list.length }}</b><template v-if="!zoomed">掃不到就把螢幕調亮</template></p>
      <button type="button" class="h-12 px-4 rounded-full bg-[#2E2C29] text-white text-sm font-bold" :aria-pressed="zoomed" data-test="ticket-zoom" @click="zoomed = !zoomed">{{ zoomed ? '看整張' : '放大' }}</button>
      <button v-if="list.length > 1" type="button" class="w-12 h-12 rounded-full bg-[#F3ECDA] disabled:opacity-30" aria-label="下一張" :disabled="at >= list.length - 1" @click="go(at + 1)"><font-awesome-icon icon="fa-solid fa-chevron-right" /></button>
    </footer>
  </div>
  <WalletSheet v-if="wallet" :isOpen="walletOpen && showing" :wallet="wallet" :ticketId="list[at]?.id || ''" @close="walletOpen = false" />
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import TodaySheet from '../today/TodaySheet.vue'
import WalletSheet from './WalletSheet.vue'
import WalletTip from './WalletTip.vue'
import { ticketBox } from '../../composables/useTickets'
import { useStayAwake } from '../../composables/useStayAwake'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { addTickets, removeTicket, ticketFile, tickets, ticketsOf } from '../../services/tickets'
import { zoomWidth } from '../../utils/ticketImage'
import { walletOf } from '../../utils/wallet'

const list = computed(() => ticketsOf(ticketBox.id))
const showing = computed(() => ticketBox.mode === 'show')
const { zIndex } = useDynamicZIndex(showing)
const close = () => { ticketBox.mode = '' }
const name = computed(() => ticketBox.boarding ? '登機證' : '票券')
const wallet = walletOf(navigator.userAgent), walletOpen = ref(false)

// ---- 放和刪 ----
const busy = ref(false), error = ref(''), asking = ref('')
watch(() => [ticketBox.mode, ticketBox.id], () => { error.value = ''; asking.value = '' })
async function pick(e: Event) {
  const input = e.target as HTMLInputElement, picked = [...(input.files || [])]
  input.value = ''
  if (!picked.length) return
  busy.value = true
  error.value = ''
  try { await addTickets({ id: ticketBox.id, title: ticketBox.title }, picked) }
  catch (err) { error.value = (err as Error).message }
  finally { busy.value = false }
}
async function remove(id: string) {
  if (asking.value !== id) { asking.value = id; return }
  asking.value = ''
  try { await removeTicket(id) } catch (err) { console.warn('[tickets] 刪除失敗', err); error.value = '沒有刪掉，再試一次' }
}
function show(i: number) {
  ticketBox.at = i
  ticketBox.mode = 'show'
}
// 換到別的行程，這一站就不在了
watch(() => tickets.trip, close)

// ---- 出示 ----
const viewer = ref<HTMLElement | null>(null), track = ref<HTMLElement | null>(null)
const zoomed = ref(false), at = ref(0)
/** 圖片網址；null 是讀不到 */
const files = reactive<Record<string, string | null>>({})
const sizes = reactive<Record<string, { w: number; h: number }>>({})
const measure = (id: string, e: Event) => { const el = e.target as HTMLImageElement; sizes[id] = { w: el.naturalWidth, h: el.naturalHeight } }
const widthOf = (id: string) => zoomWidth(sizes[id] || { w: 1, h: 1 }, { w: track.value?.clientWidth || 360, h: track.value?.clientHeight || 640 })
const onScroll = () => { const el = track.value; if (el?.clientWidth) at.value = Math.round(el.scrollLeft / el.clientWidth) }
// 放大後從左右正中間開始看，條碼多半在中間
watch(zoomed, async on => {
  await nextTick()
  if (on) for (const el of track.value?.children || []) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
})
function go(i: number, smooth = true) {
  const el = track.value
  if (!el || i < 0 || i >= list.value.length) return
  el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
}

useStayAwake(showing)
function cleanup() {
  for (const id of Object.keys(files)) { if (files[id]) URL.revokeObjectURL(files[id]!); delete files[id] }
}
let back: HTMLElement | null = null
watch(showing, async open => {
  cleanup()
  walletOpen.value = false
  if (!open) { back?.focus?.({ preventScroll: true }); back = null; return }
  back = document.activeElement as HTMLElement | null
  zoomed.value = false
  at.value = ticketBox.at
  await nextTick()
  viewer.value?.focus({ preventScroll: true })
  go(ticketBox.at, false)
  for (const t of list.value) {
    const blob = await ticketFile(t.id).catch(() => null)
    if (!showing.value) return
    files[t.id] = blob && URL.createObjectURL(blob)
  }
})
onBeforeUnmount(cleanup)
</script>
