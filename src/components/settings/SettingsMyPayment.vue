<template>
  <div class="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2" data-test="my-payment">
    <div class="flex items-center gap-2">
      <div class="text-xs font-bold text-gray-500 flex-1">我的收款帳號</div>
      <span v-if="savedHint" class="text-xs text-[#3E5124]">{{ savedHint }}</span>
    </div>
    <p class="text-xs leading-relaxed text-gray-500">在共用行程裡結算時，要轉帳給你的旅伴會看到這組帳號，所有行程共用，只要填一次。銀行填 3 位數代碼（例如「822 中國信託」）就能產生轉帳 QR。</p>
    <div class="grid grid-cols-[110px_1fr] gap-2">
      <input v-model="form.bank" class="min-w-0 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" placeholder="銀行代碼 822" data-test="my-pay-bank" />
      <input v-model="form.account" class="min-w-0 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm tabular-nums" placeholder="帳號" inputmode="numeric" data-test="my-pay-account" />
    </div>
    <input v-model="form.payLink" class="w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" placeholder="付款連結（https 開頭，可不填）" />
    <input v-model="form.note" class="w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" placeholder="備註（戶名等，可不填）" />
    <p v-if="error" class="text-xs text-[#C2363B]">{{ error }}</p>
    <button
      type="button"
      class="w-full h-10 rounded-xl bg-jp-dark text-white font-bold text-sm disabled:opacity-50"
      :disabled="saving || !dirty"
      data-test="my-pay-save"
      @click="save"
    >{{ saving ? '儲存中…' : '儲存收款帳號' }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { PaymentAccount } from '../../stores/types'
import { payProfile, saveMyPayment, publishMyPayment, samePayment } from '../../services/payProfile'
import { syncState } from '../../services/cloudSync'

const form = reactive<PaymentAccount>({ bank: '', account: '', payLink: '', note: '' })
const saving = ref(false)
const error = ref('')
const savedHint = ref('')

watch(() => payProfile.account, (acc) => {
  Object.assign(form, { bank: '', account: '', payLink: '', note: '', ...(acc || {}) })
}, { immediate: true })

const dirty = computed(() => !samePayment(form, payProfile.account))

async function save() {
  saving.value = true
  error.value = ''
  savedHint.value = ''
  try {
    await saveMyPayment({ ...form })
    // 開著的雲端行程立刻更新（其他行程打開時會自動補上）
    if (syncState.tripId) await publishMyPayment(syncState.tripId, payProfile.account).catch(() => {})
    savedHint.value = '已儲存'
  } catch (e) {
    error.value = e instanceof Error && e.message ? `儲存失敗：${e.message}` : '儲存失敗，請稍後再試'
  } finally {
    saving.value = false
  }
}
</script>
