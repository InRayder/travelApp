<template>
  <div class="space-y-4">
    <div class="space-y-3">
      <label class="block text-xs font-bold text-gray-500">預設幣別 / 旅遊國家</label>
      <select :value="store.settings.currency" @change="updateCurrency" class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard">
        <option v-for="(info, code) in store.currencies" :key="code" :value="code">
          {{ info.name }} ({{ info.symbol }})
        </option>
      </select>

      <div class="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200 mt-2">
        <div class="flex items-center justify-between" v-if="store.currencies['TWD']">
          <div class="text-xs font-bold text-gray-600">匯率設定 (1 JPY = ? TWD)</div>
          <div class="flex items-center gap-2">
            <input 
              type="number" 
              :value="store.currencies['TWD'].rate" 
              @input="(e) => updateRate('TWD', e)"
              step="0.0001"
              class="w-20 p-1.5 rounded bg-white border border-gray-200 text-xs text-right font-mono outline-none focus:border-jp-mustard"
            >
          </div>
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

      <label class="block text-xs font-bold text-gray-500">日語語音設定</label>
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
          <span class="relative block h-16 bg-gray-100 overflow-hidden">
            <img
              v-for="(layer, i) in style.layers"
              :key="i"
              :src="previewTile(layer.url)"
              alt=""
              loading="lazy"
              @error="($event.target as HTMLImageElement).style.visibility = 'hidden'"
              class="absolute inset-0 w-full h-full object-cover"
              :class="layer.options.className"
            >
          </span>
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
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useTripStore } from '../../stores/trip'
import { MAP_STYLES, getMapStyle } from '../../utils/mapTiles'

const store = useTripStore()

const currentMapStyle = computed(() => getMapStyle(store.settings.mapStyle).id)
// 預覽用：福岡市中心的一張圖磚（App 地圖的預設位置）
const previewTile = (url: string) => url.replace('{z}', '15').replace('{x}', '28255').replace('{y}', '13137')

const updateCurrency = (e: Event) => {
  store.updateSettings({ currency: (e.target as HTMLSelectElement).value })
}

const updateRate = (code: string, e: Event) => {
  const val = parseFloat((e.target as HTMLInputElement).value)
  if (!isNaN(val) && val > 0) store.updateCurrencyRate(code, val)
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
  // 優先列出日語語音；找不到時列出全部
  const jpVoices = voices.filter(v => v.lang.includes('ja') || v.lang.includes('JP'))
  availableVoices.value = jpVoices.length > 0 ? jpVoices : voices
}

onMounted(() => {
  synth?.addEventListener('voiceschanged', loadVoices)
  loadVoices()
})
onBeforeUnmount(() => synth?.removeEventListener('voiceschanged', loadVoices))

const previewVoice = () => {
  if (!synth) return
  const utterance = new SpeechSynthesisUtterance('こんにちは、これはテストです。') // "Hello, this is a test."
  utterance.lang = 'ja-JP'
  utterance.rate = 0.9

  if (store.settings.voiceURI) {
    const selectedVoice = synth.getVoices().find(v => v.voiceURI === store.settings.voiceURI)
    if (selectedVoice) utterance.voice = selectedVoice
  }

  synth.speak(utterance)
}
</script>
