<template>
  <!-- 預設幣別與匯率：和旅伴共用，算帳大家才一致 -->
  <div class="space-y-3">
    <label class="block text-xs font-bold text-gray-500" for="trip-currency" data-setting="currency">預設幣別</label>
    <select id="trip-currency" :disabled="!store.canEditTrip" :value="store.settings.currency" @change="updateCurrency" class="w-full p-2 rounded-lg bg-gray-50 border border-gray-200 text-sm outline-none focus:border-jp-mustard">
      <option v-for="(info, code) in store.currencies" :key="code" :value="code">
        {{ info.name }} ({{ info.symbol }})
      </option>
    </select>

    <div class="space-y-2 bg-gray-50 p-3 rounded-xl border border-gray-200" data-setting="rate">
      <div class="flex items-center justify-between" v-if="store.currencies['TWD'] && rateBase !== 'TWD'">
        <div class="text-xs font-bold text-gray-600">匯率設定 (1 {{ rateBase }} = ? TWD)</div>
        <div class="flex items-center gap-2">
          <input 
            :disabled="!store.canEditTrip || !!store.settlement"
            aria-label="匯率"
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
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { getRates } from '../../services/rates'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { isManualRate, rateDate } from '../../utils/rates'
import { tripPhase } from '../../utils/today'

const store = useTripStore()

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
</script>
