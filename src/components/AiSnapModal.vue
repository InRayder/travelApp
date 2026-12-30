<template>
  <!-- AI 拍拍：拍收據自動記帳、拍菜單／看板翻譯 -->
  <transition name="slide-up">
    <div v-if="aiSnap.open" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="ai-snap">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-camera" /></span>
          <h3 class="flex-1 text-lg font-black">AI 拍拍</h3>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <!-- 模式 -->
        <div class="px-5 shrink-0">
          <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F1ECDD]" role="tablist">
            <button v-for="m in MODES" :key="m.id" type="button" role="tab" :aria-selected="aiSnap.mode === m.id"
              class="h-10 rounded-lg text-sm font-bold flex items-center justify-center gap-2"
              :class="aiSnap.mode === m.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'"
              :data-test="`snap-mode-${m.id}`"
              @click="switchMode(m.id)">
              <font-awesome-icon :icon="m.icon" />{{ m.label }}
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <p v-if="aiSnap.mode === 'receipt' && store.settlement" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-3 py-2" data-test="snap-locked">已經結算，記帳鎖住了，拍收據也存不進去。要記帳請先到記帳頁「取消結算」。</p>
          <!-- 拍照／選照片 -->
          <div v-if="!photo" class="flex flex-col gap-3">
            <p class="text-sm text-[#6E695F]">{{ aiSnap.mode === 'receipt' ? '拍收據，AI 讀出店名、金額、幣別與類別，確認後存進記帳。' : '拍菜單、看板或商品說明，AI 翻成中文，並告訴你要注意什麼。' }}</p>
            <p class="text-xs text-[#6E695F]" data-test="snap-notice">照片會送給 Google Gemini 讀。先避開證件、完整卡號和別人的臉。</p>
            <label class="h-28 rounded-2xl bg-[#2E2C29] text-white flex flex-col items-center justify-center gap-2 cursor-pointer" data-test="snap-camera">
              <font-awesome-icon icon="fa-solid fa-camera" class="text-2xl text-[#F3D06B]" />
              <span class="font-bold">拍照</span>
              <input type="file" accept="image/*" capture="environment" class="hidden" @change="onFile" />
            </label>
            <label class="h-12 rounded-xl bg-white border border-[#EDE6D3] flex items-center justify-center gap-2 cursor-pointer text-sm font-bold">
              <font-awesome-icon icon="fa-regular fa-image" />從相簿選
              <input type="file" accept="image/*" class="hidden" data-test="snap-file" @change="onFile" />
            </label>
          </div>

          <div v-else class="flex flex-col gap-4">
            <div class="relative rounded-2xl overflow-hidden bg-black/5">
              <img :src="photo" alt="拍的照片" class="w-full max-h-56 object-contain" />
              <div v-if="loading" class="absolute inset-0 bg-black/40 text-white flex flex-col items-center justify-center gap-2" data-test="snap-loading">
                <font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl" />
                <span class="text-sm font-bold">{{ aiSnap.mode === 'receipt' ? '讀收據中…' : '翻譯中…' }}</span>
              </div>
            </div>

            <div v-if="error" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3" data-test="snap-error">{{ error }}</div>

            <!-- 菜單結果 -->
            <template v-if="menu">
              <div class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3">
                <div class="text-xs text-[#6E695F]">{{ menu.kind }}</div>
                <div class="text-[15px] font-bold mt-0.5">{{ menu.summary }}</div>
                <ul v-if="menu.tips.length" class="mt-2 flex flex-col gap-1">
                  <li v-for="(t, i) in menu.tips" :key="i" class="text-sm text-[#55504A] flex gap-1.5"><font-awesome-icon icon="fa-solid fa-lightbulb" class="text-[#E6B422] text-xs mt-1" />{{ t }}</li>
                </ul>
              </div>
              <ol class="rounded-2xl bg-white border border-[#EDE6D3] px-4" data-test="snap-menu-items">
                <li v-for="(it, i) in menu.items" :key="i" class="py-3 border-b border-[#F4F0E4] last:border-0 flex items-start gap-3">
                  <div class="flex-1 min-w-0">
                    <div class="font-bold">{{ it.zh }}<span v-if="it.price" class="ml-2 text-sm text-[#C99A12] tabular-nums">{{ it.price }}</span></div>
                    <div class="text-xs text-[#8A8478]">{{ it.original }}</div>
                    <div v-if="it.tags.length" class="flex flex-wrap gap-1 mt-1.5" data-test="snap-tags">
                      <span v-for="t in it.tags" :key="t" class="px-2 py-0.5 rounded-full text-xs font-bold text-white" :style="{ background: MENU_TAGS[t].color }">{{ MENU_TAGS[t].label }}</span>
                    </div>
                    <div v-if="it.note" class="text-xs text-[#55504A] mt-1">{{ it.note }}</div>
                  </div>
                  <button type="button" class="w-9 h-9 rounded-full bg-[#F4F0E4] shrink-0" :aria-label="`唸出 ${it.original}`" @click="say(it.original)">
                    <font-awesome-icon icon="fa-solid fa-volume-high" class="text-sm" />
                  </button>
                </li>
              </ol>
              <p v-if="menu.items.some(it => it.tags.length)" class="text-xs text-[#6E695F]" data-test="snap-tags-note">標籤是 AI 看菜名判斷的，可能漏標。會過敏或不能吃的，點餐前請再問店家。</p>
            </template>

            <div class="flex gap-2">
              <button type="button" class="flex-1 h-11 rounded-xl bg-white border border-[#EDE6D3] text-sm font-bold" @click="reset">重拍</button>
              <button v-if="error" type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold" @click="analyze">再試一次</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </transition>

  <ExpenseModal :isOpen="expenseOpen" :initialData="draft" @close="expenseOpen = false" @save="saveExpense" />
</template>

<script setup lang="ts">
import { voiceFor } from '../services/displayPrefs'
import { computed, ref, toRef, watch } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import type { Expense } from '../stores/types'
import { aiSnap, type SnapMode } from '../composables/useAiSnap'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTravelerLinks } from '../composables/useTravelerLinks'
import { useNotificationStore } from '../stores/notification'
import ExpenseModal from './ExpenseModal.vue'
import { shrinkImageDataUrl } from '../utils/imageResize'
import { dataUrlToAiImage, toAiError } from '../services/geminiClient'
import { MENU_TAGS, readMenu, readReceipt, receiptToExpense, type MenuResult } from '../services/snapAi'
import { tripPhase } from '../utils/today'
import { speak } from '../utils/speech'

const MODES: { id: SnapMode; label: string; icon: string }[] = [
  { id: 'receipt', label: '拍收據記帳', icon: 'fa-solid fa-receipt' },
  { id: 'menu', label: '拍菜單翻譯', icon: 'fa-solid fa-language' },
]

const store = useTripStore()
const notify = useNotificationStore()
const { myTraveler } = useTravelerLinks()
const { zIndex } = useDynamicZIndex(toRef(aiSnap, 'open'))

const photo = ref('')
const loading = ref(false)
const error = ref('')
const menu = ref<MenuResult | null>(null)
const draft = ref<Expense | null>(null)
const expenseOpen = ref(false)
let controller: AbortController | null = null

const reset = () => {
  controller?.abort()
  photo.value = ''
  loading.value = false
  error.value = ''
  menu.value = null
}
const close = () => { reset(); aiSnap.open = false }
const switchMode = (m: SnapMode) => { if (aiSnap.mode !== m) { reset(); aiSnap.mode = m } }
watch(() => aiSnap.open, open => {
  if (!open) { reset(); return }
  // 分享進來的圖片：直接分析
  if (aiSnap.preset) {
    const preset = aiSnap.preset
    aiSnap.preset = ''
    void shrinkImageDataUrl(preset, 1600, 0.82, 0).catch(() => preset).then(p => { photo.value = p; void analyze() })
  }
}, { immediate: true })

const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = () => reject(r.error)
  r.readAsDataURL(file)
})

const onFile = async (e: globalThis.Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    // 長邊 1600px 的 JPEG：看得清楚字，也不會超過 App 提供的 AI 的大小上限
    photo.value = await shrinkImageDataUrl(await readFile(file), 1600, 0.82, 0)
  } catch {
    error.value = '讀不到這張照片，請換一張'
    return
  }
  void analyze()
}

const dayKeys = computed(() => store.days.map(d => d.dateStr.split(' ')[0]))
const defaultDate = () => {
  const p = tripPhase(store.startDate, store.days.length, new Date())
  return dayKeys.value[p.phase === 'during' ? p.dayIndex : 0] || ''
}

const analyze = async () => {
  if (!photo.value) return
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  error.value = ''
  menu.value = null
  const dest = store.destination
  try {
    const image = dataUrlToAiImage(photo.value)
    if (aiSnap.mode === 'receipt') {
      const r = await readReceipt(image, { config: store.settings.aiSettings, country: dest.country, currencyHint: store.settings.currency || 'JPY', signal: controller.signal })
      if (!r.total) { error.value = '看不出這是收據或金額，請拍清楚一點再試一次'; return }
      const { expense, currencyMissing } = receiptToExpense(r, {
        currencies: store.currencies,
        baseCurrency: store.settings.currency || 'JPY',
        categories: store.categories.map(c => c.id),
        dayKeys: dayKeys.value,
        defaultDate: defaultDate(),
        travelers: store.travelers,
        payer: myTraveler.value || store.travelers[0] || '',
        japan: dest.id === 'jp',
      })
      if (currencyMissing) notify.add(`收據是 ${r.currency}，這趟還沒有這個幣別，先用 ${expense.currency} 填入，請確認金額`, 'info')
      draft.value = expense
      aiSnap.open = false
      expenseOpen.value = true
    } else {
      menu.value = await readMenu(image, { config: store.settings.aiSettings, languageName: dest.languageName, signal: controller.signal })
      if (!menu.value.items.length) error.value = '照片裡沒有讀到文字，請拍清楚一點再試一次'
    }
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') error.value = err.message
  } finally {
    loading.value = false
  }
}

const saveExpense = (data: Expense) => {
  const ok = store.addExpenseRecord(data)
  expenseOpen.value = false
  if (ok) notify.add('已記帳', 'success')
}

const say = (text: string) => speak(text, store.destination.language, voiceFor(store.destination.language, store.settings.voiceURI))
</script>
