<template>
  <div class="space-y-4">
    <div class="space-y-3">
      <!-- 個人習慣，存在這台裝置；不進行程設定，旅伴不會跟著改 -->
      <div class="text-xs font-bold text-gray-500" id="open-page-label">旅途中打開 App 時</div>
      <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="open-page-label">
        <button v-for="o in OPEN_PAGES" :key="o.id" type="button" role="radio" :aria-checked="openPage === o.id" :data-test="`open-page-${o.id}`"
          class="flex items-center gap-2.5 p-2 text-left rounded-xl border-2 transition-all" :class="openPage === o.id ? 'border-[#E6B422] shadow' : 'border-gray-200 hover:border-gray-300'"
          @click="pickOpenPage(o.id)">
          <!-- 示意預覽：便當格／時間軸 -->
          <svg class="block w-9 h-14 shrink-0" viewBox="0 0 54 88" aria-hidden="true">
            <rect x="1.5" y="1.5" width="51" height="85" rx="9" fill="#FDFCF6" stroke="#2E2C29" stroke-width="3" />
            <template v-if="o.id === 'today'"><rect x="7" y="10" width="40" height="30" rx="5" fill="#5C9CC4" /><circle cx="37" cy="19" r="5" fill="#F6CF57" /><rect x="7" y="44" width="18" height="17" rx="4" fill="#456B85" /><rect x="29" y="44" width="18" height="17" rx="4" fill="#CBDDC9" /><rect x="7" y="65" width="40" height="15" rx="4" fill="#2E3350" /></template>
            <template v-else><rect x="7" y="10" width="40" height="9" rx="4" fill="#E6B422" /><path d="M13 27v50" stroke="#D8CFBA" stroke-width="2.5" /><g fill="#2E2C29"><circle cx="13" cy="30" r="3" /><circle cx="13" cy="47" r="3" /><circle cx="13" cy="64" r="3" /></g><g fill="#D8CFBA"><rect x="20" y="25" width="27" height="11" rx="3" /><rect x="20" y="42" width="27" height="11" rx="3" /><rect x="20" y="59" width="27" height="11" rx="3" /></g></template>
          </svg>
          <span class="min-w-0">
            <span class="block text-sm font-bold text-jp-dark">{{ o.label }}</span>
            <span class="block text-[11px] text-gray-500 leading-snug">{{ o.note }}</span>
          </span>
        </button>
      </div>
      <p class="text-[11px] text-gray-500">只影響這台裝置，旅伴不會跟著改。從通知或連結打開時，照樣去原本的頁面。</p>

      <label class="block text-xs font-bold text-gray-500">預設幣別</label>
      <select :value="store.settings.currency" @change="updateCurrency" class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard">
        <option v-for="(info, code) in store.currencies" :key="code" :value="code">
          {{ info.name }} ({{ info.symbol }})
        </option>
      </select>

      <div class="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200 mt-2">
        <div class="flex items-center justify-between" v-if="store.currencies['TWD'] && rateBase !== 'TWD'">
          <div class="text-xs font-bold text-gray-600">匯率設定 (1 {{ rateBase }} = ? TWD)</div>
          <div class="flex items-center gap-2">
            <input 
              type="number" 
              :value="twdPerBase" 
              @input="updateTwdRate"
              step="0.0001"
              class="w-20 p-1.5 rounded bg-white border border-gray-200 text-xs text-right font-mono outline-none focus:border-jp-mustard"
            >
          </div>
        </div>
        <div v-if="store.currencies['TWD'] && rateBase !== 'TWD'" class="flex items-center gap-3">
          <p class="flex-1 min-w-0 text-xs text-gray-600 leading-relaxed" data-test="rate-note">{{ rateNote }}</p>
          <button v-if="store.canEditTrip && !store.settlement" type="button" class="shrink-0 h-11 px-3 rounded-lg bg-white border border-gray-200 text-xs font-bold disabled:opacity-50" :disabled="rateBusy" data-test="rate-refresh" @click="refreshRate">{{ rateBusy ? '查詢中…' : isManualRate(store.currencies) ? '改用自動匯率' : '現在更新' }}</button>
        </div>
      </div>

      <label class="block text-xs font-bold text-gray-500">時間格式</label>
      <div class="flex bg-gray-50 p-1 rounded-lg border border-gray-200">
        <button 
          @click="store.updateSettings({ timeFormat: '24h' })"
          class="flex-1 py-1.5 text-xs font-bold rounded transition-all"
          :class="store.settings.timeFormat === '24h' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
        >
          24小時制 (14:00)
        </button>
        <button 
          @click="store.updateSettings({ timeFormat: '12h' })"
          class="flex-1 py-1.5 text-xs font-bold rounded transition-all"
          :class="store.settings.timeFormat === '12h' ? 'bg-white shadow text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
        >
          12小時制 (2:00 PM)
        </button>
      </div>

      <label class="block text-xs font-bold text-gray-500">{{ store.destination.languageName }}語音設定</label>
      <div class="flex gap-2">
        <div class="relative flex-1">
          <select 
            :value="store.settings.voiceURI" 
            @change="updateVoice" 
            class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard appearance-none"
          >
            <option value="">預設語音</option>
            <option v-for="voice in availableVoices" :key="voice.voiceURI" :value="voice.voiceURI">
              {{ voice.name }}
            </option>
          </select>
          <div class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none text-xs">
            <font-awesome-icon icon="fa-solid fa-chevron-down" />
          </div>
        </div>
        <button 
          @click="previewVoice" 
          class="px-3 rounded-lg bg-gray-100 border border-gray-200 text-gray-600 hover:bg-jp-red hover:text-white hover:border-jp-red transition-all active:scale-95 flex items-center justify-center"
          title="試聽語音"
        >
          <font-awesome-icon icon="fa-solid fa-play" />
        </button>
      </div>

      <label class="block text-xs font-bold text-gray-500">地圖樣式</label>
      <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="地圖樣式">
        <button
          v-for="style in MAP_STYLES"
          :key="style.id"
          type="button"
          role="radio"
          :aria-checked="currentMapStyle === style.id"
          @click="store.updateSettings({ mapStyle: style.id })"
          class="text-left rounded-xl border-2 overflow-hidden transition-all"
          :class="currentMapStyle === style.id ? 'border-[#E6B422] shadow' : 'border-gray-200 hover:border-gray-300'"
        >
          <!-- 示意預覽：用各樣式的配色畫出簡化的街區 -->
          <svg class="block w-full h-16" viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="120" height="64" :fill="style.swatch.land" />
            <path d="M0 46 C30 40 50 56 80 50 S110 44 120 48 V64 H0 Z" :fill="style.swatch.water" />
            <rect x="74" y="6" width="30" height="20" rx="3" :fill="style.swatch.park" />
            <path d="M0 18 H120 M20 0 V64 M58 0 V64 M0 34 H120" :stroke="style.swatch.road" stroke-width="3" fill="none" />
            <path d="M0 8 L120 30" :stroke="style.swatch.major" stroke-width="5" fill="none" />
          </svg>
          <span class="block px-2 py-1.5">
            <span class="block text-xs font-bold text-jp-dark">{{ style.label }}</span>
            <span class="block text-[10px] text-gray-500 leading-tight">{{ style.description }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isManualRate, rateDate } from '../../utils/rates'
import { getRates } from '../../services/rates'
import { tripPhase } from '../../utils/today'
import { useNotificationStore } from '../../stores/notification'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useTripStore } from '../../stores/trip'
import { MAP_STYLES, getMapStyle } from '../../utils/mapTiles'
import { getOpenPage, setOpenPage, type OpenPage } from '../../utils/openPage'

const store = useTripStore()

const OPEN_PAGES: { id: OpenPage; label: string; note: string }[] = [
  { id: 'today', label: '先看今天', note: '下一站、天氣、末班車' },
  { id: 'plan', label: '先看行程', note: '停在行程頁的今天那一天' }
]
const openPage = ref(getOpenPage())
const pickOpenPage = (page: OpenPage) => {
  setOpenPage(page)
  openPage.value = page
}

const currentMapStyle = computed(() => getMapStyle(store.settings.mapStyle).id)

const updateCurrency = (e: Event) => {
  store.updateSettings({ currency: (e.target as HTMLSelectElement).value })
}

// 匯率內部以日圓為基準（1 JPY = rate），畫面改用預設幣別表示：1 預設幣別 = ? TWD
const rateBase = computed(() => (store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'))
const twdPerBase = computed(() => {
  const base = store.currencies[rateBase.value]?.rate || 1
  return Number(((store.currencies['TWD']?.rate || 0) / base).toPrecision(4))
})
const updateTwdRate = (e: Event) => {
  const val = parseFloat((e.target as HTMLInputElement).value)
  const base = store.currencies[rateBase.value]?.rate || 1
  if (!isNaN(val) && val > 0) store.updateCurrencyRate('TWD', val * base)
}

const rateNote = computed(() => {
  if (store.settlement) return '已經結算，匯率不會再變。'
  if (isManualRate(store.currencies)) return '你自己填的，不會自動更新。'
  const at = rateDate(store.currencies)
  if (!at) return '還沒更新過。'
  const [, m, d] = at.split('-').map(Number)
  const phase = tripPhase(store.startDate, store.days.length, new Date()).phase
  return `${m}/${d} 的匯率，來自 Frankfurter。${phase === 'before' || phase === 'empty' ? '出發前每天更新，出發後就固定。' : '出發後就固定，帳才不會一直變。'}`
})
const rateBusy = ref(false)
const refreshRate = async () => {
  rateBusy.value = true
  const r = await getRates(true)
  rateBusy.value = false
  if (!r) { useNotificationStore().add('查不到匯率，先用原本的。等一下再試', 'warning'); return }
  store.applyRates(r.date, r.rates)
}

const updateVoice = (e: Event) => {
  store.updateSettings({ voiceURI: (e.target as HTMLSelectElement).value })
}

// 語音清單：瀏覽器是非同步載入，需監聽 voiceschanged
const availableVoices = ref<SpeechSynthesisVoice[]>([])
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined

const loadVoices = () => {
  if (!synth) return
  const voices = synth.getVoices()
  // 優先列出目的地語言的語音；找不到時列出全部
  const lang = store.destination.lang
  const localVoices = voices.filter(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang)
  availableVoices.value = localVoices.length > 0 ? localVoices : voices
}

onMounted(() => {
  synth?.addEventListener('voiceschanged', loadVoices)
  loadVoices()
})
onBeforeUnmount(() => synth?.removeEventListener('voiceschanged', loadVoices))

const previewVoice = () => {
  if (!synth) return
  const utterance = new SpeechSynthesisUtterance(store.destination.sample)
  utterance.lang = store.destination.language
  utterance.rate = 0.9

  if (store.settings.voiceURI) {
    const selectedVoice = synth.getVoices().find(v => v.voiceURI === store.settings.voiceURI)
    if (selectedVoice) utterance.voice = selectedVoice
  }

  synth.speak(utterance)
}
</script>
