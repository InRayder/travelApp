<template>
  <TodaySheet :isOpen="orderImport.open" title="匯入訂單" data-test="order-import" @close="close">
    <p v-if="!planning && !store.canEditTrip" class="pb-4 text-[15px] leading-relaxed text-[#55504A]" data-test="order-readonly">你在這趟行程沒有編輯權限，不能匯入訂單。</p>

    <!-- 選檔案 -->
    <template v-else-if="step === 'pick'">
      <button v-if="orders.length" type="button" class="mb-3 w-full min-h-12 px-4 rounded-2xl bg-[#FFF4D6] border border-[#E6B422] text-left text-sm font-bold flex items-center gap-2" data-test="order-resume" @click="step = 'review'">
        <span class="flex-1">上次還有 {{ orders.length }} 筆沒{{ planning ? '帶進去' : '放進行程' }}</span>接著看<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" />
      </button>
      <p class="text-[15px] leading-relaxed text-[#55504A]">{{ planning ? '看過之後，日期、航班和住宿會帶進新行程。' : `放進「${store.title || '我的行程'}」。看過再放，不會直接改行程。` }}</p>
      <label class="mt-3 min-h-20 px-4 rounded-2xl border-2 border-dashed border-[#CDBF97] bg-white flex items-center gap-3 focus-within:outline-3 focus-within:outline-[#2E2C29]" :class="busy ? 'opacity-60' : 'cursor-pointer'">
        <span class="w-11 h-11 rounded-xl bg-[#F7DEDC] text-[#8E2A2C] flex items-center justify-center shrink-0"><font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-file-pdf'" :spin="busy" /></span>
        <span><strong class="block">{{ busy ? '讀取中…' : aiAvailable ? '選 PDF、行事曆檔或截圖' : '選 PDF 或行事曆檔' }}</strong><span class="text-[13px] text-[#6E695F]">機票、訂房、票券都可以</span></span>
        <input type="file" :accept="aiAvailable ? 'application/pdf,.pdf,text/calendar,.ics,image/*' : 'application/pdf,.pdf,text/calendar,.ics'" class="sr-only" :disabled="busy" data-test="order-file" @change="onPick">
      </label>
      <textarea v-model="pasted" rows="4" placeholder="或貼上確認信的文字" aria-label="貼上確認信的文字" class="mt-3 w-full p-3 rounded-2xl bg-white border border-[#E4DCC6] text-[15px]" data-test="order-paste"></textarea>
      <button v-if="pasted.trim()" type="button" class="btn btn-main" data-test="order-paste-go" @click="useText(pasted)">下一步</button>
      <button v-else type="button" class="btn btn-plain" data-test="order-manual" @click="manual('stay')">自己填</button>
      <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">PDF 在這台裝置上讀，檔案不會上傳。行事曆檔（.ics）不用 AI。</p>
    </template>

    <!-- 送給 AI 前先看清楚 -->
    <template v-else-if="step === 'check'">
      <template v-if="text">
        <p class="text-[15px] font-bold" data-test="order-read">讀到文字了{{ masked.count ? `，遮掉 ${masked.count} 個個資` : '' }}</p>
        <pre class="mt-2 max-h-52 overflow-y-auto p-3 rounded-2xl bg-white border border-[#EDE6D3] text-[13px] leading-relaxed whitespace-pre-wrap break-words font-sans" tabindex="0" aria-label="讀到的文字" data-test="order-text">{{ masked.text }}</pre>
        <p class="mt-2 text-[13px] leading-relaxed text-[#6E695F]">{{ aiAvailable ? '上面就是會給 AI 看的內容。護照、信用卡、證號、生日、email 會自動遮掉，姓名不會。' : '還沒開通 AI，可以對著上面的文字自己填。' }}</p>
      </template>
      <template v-else>
        <p class="text-[15px] font-bold">{{ scanned ? '這份 PDF 是掃描的圖片，讀不到文字' : '這張截圖要給 AI 讀' }}</p>
        <img :src="image" alt="要給 AI 讀的圖片" class="mt-2 max-h-64 mx-auto rounded-xl border border-[#EDE6D3]">
        <p class="mt-2 text-[13px] leading-relaxed text-[#6E695F]">{{ aiAvailable ? `${scanned ? '會把第一頁' : '會把整張圖'}給 AI 看，圖片不能自動遮。有護照或信用卡號的話，先裁掉再放。` : '還沒開通 AI，可以對著圖片自己填。' }}</p>
      </template>
      <button v-if="aiAvailable" type="button" class="btn btn-main" :disabled="busy" data-test="order-ai" @click="askAi"><font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="busy" />{{ busy ? '整理中…' : '讓 AI 整理（用 1 次）' }}</button>
      <button type="button" class="btn" :class="aiAvailable ? 'btn-plain' : 'btn-main'" :disabled="busy" @click="manual('stay')">自己填</button>
      <button type="button" class="btn text-[#6E695F]" @click="restart">換一份</button>
    </template>

    <!-- 核對 -->
    <template v-else-if="step === 'review'">
      <p class="text-[15px] leading-relaxed text-[#55504A]" data-test="order-count">{{ byHand ? '填好再按下面的按鈕。' : `找到 ${orders.length} 筆。對一下原本的訂單，沒問題再放進去。` }}</p>
      <p v-if="skipped" class="mt-1 text-[13px] text-[#6E695F]">另外 {{ skipped }} 筆不在 {{ tripRange(trip) }}，沒有列出來。</p>
      <details v-if="byHand && (text || image)" open class="mt-2 text-[13px]">
        <summary class="min-h-9 font-bold cursor-pointer">看原文</summary>
        <pre v-if="text" class="max-h-44 overflow-y-auto p-3 rounded-xl bg-white border border-[#EDE6D3] leading-relaxed whitespace-pre-wrap break-words font-sans" tabindex="0" data-test="order-source">{{ text }}</pre>
        <img v-else :src="image" alt="原本的訂單" class="max-w-full rounded-xl border border-[#EDE6D3]">
      </details>
      <div class="mt-3 flex flex-col gap-2.5">
        <OrderEditor v-for="o in orders" :key="o.id" :order="o" :trip="trip" :startOpen="fresh.has(o.id)" @change="change" @remove="put(orders.filter(x => x.id !== o.id))" />
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold">
        <span class="text-[#6E695F]">加一筆</span>
        <button v-for="(label, k) in ADD" :key="k" type="button" class="h-10 px-3 rounded-xl bg-white border border-[#E4DCC6]" :data-test="`order-add-${k}`" @click="manual(k)">{{ label }}</button>
      </div>
      <button type="button" class="btn btn-main" :disabled="!ready" data-test="order-apply" @click="apply">{{ planning ? '帶進新行程' : '放進行程' }}（{{ ready }} 筆）</button>
      <button type="button" class="btn text-[#6E695F]" data-test="order-discard" @click="discard">{{ asking ? '確定全部不要？' : '全部不要' }}</button>
    </template>

    <!-- 放好了 -->
    <template v-else>
      <p class="text-[17px] font-black" role="status" data-test="order-done">{{ doneText }}</p>
      <p class="mt-1 text-[15px] leading-relaxed text-[#55504A]">到「預訂」總表可以看到全部。原本填過的內容沒有動。</p>
      <button type="button" class="btn btn-main" @click="close">好</button>
      <button v-if="canUndo" type="button" class="btn btn-plain" data-test="order-undo" @click="undo"><font-awesome-icon icon="fa-solid fa-rotate-left" />復原</button>
      <button type="button" class="btn text-[#6E695F]" @click="restart">再匯入一份</button>
    </template>

    <p v-if="error" class="mt-3 text-sm font-bold text-[#A33D2B]" role="alert" data-test="order-error">{{ error }}</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { orderImport } from '../../composables/useOrderImport'
import { dataUrlToAiImage, toAiError } from '../../services/geminiClient'
import { orderFileKind, readPdf } from '../../services/orderFile'
import { NEW_TRIP, pendingOrders, prunePending, readOrders, savePending } from '../../services/orders'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import type { Day, Event } from '../../stores/types'
import { shrinkImageDataUrl } from '../../utils/imageResize'
import { applyOrders, dayIndexOf, emptyOrder, maskPrivate, orderProblem, ordersFromIcs, settleOrder, tripRange, type OrderDraft, type OrderKind } from '../../utils/orders'
import TodaySheet from '../today/TodaySheet.vue'
import OrderEditor from './OrderEditor.vue'

const ADD: Record<OrderKind, string> = { flight: '航班', stay: '住宿', other: '票券、訂位' }

const store = useTripStore()
const aiAvailable = useAiAvailable()
/** 建立行程途中打開的：還沒有行程可以對日期 */
const planning = computed(() => orderImport.planning)
const tripId = computed(() => planning.value ? NEW_TRIP : store.id)
const trip = computed(() => planning.value ? { days: [], startDate: '', anyDate: true } : { days: store.days, startDate: store.startDate })
const orders = computed(() => pendingOrders.value[tripId.value] || [])
const put = (list: OrderDraft[]) => { savePending(tripId.value, list); asking.value = false }
const ready = computed(() => orders.value.filter(o => o.keep && !orderProblem(o, trip.value)).length)

const step = ref<'pick' | 'check' | 'review' | 'done'>('pick')
const pasted = ref(''), text = ref(''), image = ref('')
const scanned = ref(false), byHand = ref(false), asking = ref(false), busy = ref(false)
const error = ref(''), skipped = ref(0)
/** 剛加的空白筆數，直接打開讓人填 */
const fresh = ref(new Set<string>())
const masked = computed(() => maskPrivate(text.value))
let controller: AbortController | null = null

function restart() {
  controller?.abort()
  step.value = 'pick'
  pasted.value = text.value = image.value = error.value = ''
  scanned.value = byHand.value = asking.value = busy.value = false
  skipped.value = 0
}
function close() {
  orderImport.open = false
}

watch(() => orderImport.open, open => {
  if (!open) { controller?.abort(); return }
  restart()
  prunePending([store.id, ...useTripListStore().trips.map(t => t.id)])
  const file = orderImport.file
  orderImport.file = null
  if (file && (planning.value || store.canEditTrip)) void take(file)
}, { immediate: true })
// 開著的時候換了行程（例如雲端清單更新），不要把訂單放到別趟
watch(tripId, () => { if (orderImport.open) restart() })

function useText(value: string) {
  error.value = ''
  text.value = value.trim()
  image.value = ''
  step.value = 'check'
}

async function onPick(ev: globalThis.Event) {
  const input = ev.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (file) await take(file)
}

const readUrl = (f: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = () => reject(r.error)
  r.readAsDataURL(f)
})

async function take(file: File) {
  error.value = ''
  busy.value = true
  const forTrip = tripId.value
  try {
    const kind = orderFileKind(file)
    if (kind === 'ics') {
      const all = ordersFromIcs(await file.text(), planning.value?.country || store.settings.destination?.id || 'jp')
      if (tripId.value !== forTrip) return
      if (!all.length) throw new Error('這個行事曆檔裡沒有看得懂的預訂')
      const inTrip = all.filter(o => planning.value || dayIndexOf(trip.value, o.date) >= 0)
      if (!inTrip.length) throw new Error(`裡面的 ${all.length} 筆都不在這趟的日期（${tripRange(trip.value)}）`)
      addOrders(inTrip)
      skipped.value = all.length - inTrip.length
    } else if (kind === 'pdf') {
      const r = await readPdf(file)
      if (tripId.value !== forTrip) return
      text.value = r.text
      image.value = r.image
      scanned.value = !r.text
      step.value = 'check'
    } else if (kind === 'image') {
      const url = await readUrl(file)
      image.value = await shrinkImageDataUrl(url, 1600, 0.82, 0).catch(() => { throw new Error('這張圖打不開，換一張截圖試試') })
      text.value = ''
      scanned.value = false
      step.value = 'check'
    } else {
      throw new Error('只能放 PDF、行事曆檔（.ics）或截圖')
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '這個檔案讀不出來'
  } finally {
    busy.value = false
  }
}

function addOrders(list: OrderDraft[]) {
  byHand.value = false
  put([...orders.value, ...list.map(o => settleOrder(o, trip.value))])
  step.value = 'review'
}

async function askAi() {
  error.value = ''
  busy.value = true
  const run = controller = new AbortController(), forTrip = tripId.value
  try {
    const list = await readOrders(
      text.value ? { text: masked.value.text } : { image: dataUrlToAiImage(image.value) },
      { config: store.settings.aiSettings || null, year: (!planning.value && Number(store.startDate.slice(0, 4))) || new Date().getFullYear(), signal: run.signal },
    )
    if (run.signal.aborted || tripId.value !== forTrip) return
    if (!list.length) { error.value = '沒讀到航班、住宿或其他預訂。可以按「自己填」。'; return }
    addOrders(list)
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') error.value = err.message
  } finally {
    if (controller === run) busy.value = false
  }
}

function manual(kind: OrderKind) {
  error.value = ''
  if (step.value !== 'review') byHand.value = true
  const o = emptyOrder(kind, planning.value ? '' : store.startDate)
  fresh.value.add(o.id)
  put([...orders.value, o])
  step.value = 'review'
}
const change = (o: OrderDraft) => put(orders.value.map(x => x.id === o.id ? o : x))
function discard() {
  if (!asking.value) { asking.value = true; return }
  put([])
  restart()
}

// --- 放進行程、復原 ---
const last = ref<{ id: string; after: string; days: Day[]; backups: Event[]; orders: OrderDraft[] } | null>(null)
const doneText = ref('')
const content = () => JSON.stringify([store.days.map(d => d.events), store.backups])
/** 放好之後又改過行程，復原會蓋掉新改的，所以就不給復原了 */
const canUndo = computed(() => !!last.value && last.value.id === store.id && last.value.after === content())

function apply() {
  const used = orders.value.filter(o => o.keep && !orderProblem(o, trip.value))
  if (planning.value) {
    const { take } = planning.value
    put([])
    close()
    take(used)
    return
  }
  const r = applyOrders(used, trip.value)
  const before = store.replaceStops(r.days, store.backups)
  if (!before) return
  last.value = { ...before, id: store.id, after: content(), orders: orders.value }
  doneText.value = [r.added && `新增 ${r.added} 站`, r.filled && `補好 ${r.filled} 站`].filter(Boolean).join('，')
  put([])
  step.value = 'done'
}
function undo() {
  if (!last.value || !canUndo.value) return
  store.replaceStops(last.value.days, last.value.backups)
  put(last.value.orders)
  last.value = null
  step.value = 'review'
}
</script>

<style scoped>
.btn { margin-top: 10px; width: 100%; min-height: 48px; border-radius: 16px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 15px; font-weight: 800; }
.btn:disabled { opacity: .5; }
.btn-main { background: #E6B422; color: #2E2C29; }
.btn-plain { background: #fff; border: 1px solid #E4DCC6; }
</style>
