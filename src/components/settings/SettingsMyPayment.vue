<template>
  <div class="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2" data-test="my-payment">
    <div class="flex items-center gap-2">
      <div class="text-xs font-bold text-gray-500 flex-1">我的收款帳號</div>
      <span v-if="savedHint" class="text-xs text-[#3E5124]">{{ savedHint }}</span>
    </div>
    <p class="text-xs leading-relaxed text-gray-500">可以填多家銀行（最多 {{ MAX_ACCOUNTS }} 組），對方會自動選跟他同一家的，省手續費。從清單選銀行（可打中文或代碼篩選）就能產生轉帳 QR。</p>
    <div v-for="(acc, i) in list" :key="i" class="rounded-xl border border-gray-200 bg-white p-2.5 space-y-2" :data-test="`my-pay-${i}`">
      <div class="flex items-center gap-2">
        <span class="text-xs font-bold text-gray-400 flex-1">第 {{ i + 1 }} 組</span>
        <button v-if="list.length > 1" type="button" class="text-xs text-gray-400 hover:text-[#C2363B]" :data-test="`my-pay-remove-${i}`" @click="list.splice(i, 1)">移除</button>
      </div>
      <div class="flex flex-col gap-2">
        <BankPicker v-model="acc.bank" input-class="border-gray-200 bg-white" :data-test="`my-pay-bank-${i}`" />
        <input v-model="acc.account" class="min-w-0 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm tabular-nums" placeholder="帳號" inputmode="numeric" :data-test="`my-pay-account-${i}`" />
      </div>
      <input v-model="acc.payLink" class="w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" placeholder="付款連結（https 開頭，可不填）" />
      <input v-model="acc.note" class="w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm" placeholder="備註（戶名等，可不填）" />
    </div>
    <button v-if="list.length < MAX_ACCOUNTS" type="button" class="w-full h-9 rounded-xl border border-dashed border-gray-300 text-sm font-bold text-gray-500" data-test="my-pay-add" @click="list.push(blank())">
      <font-awesome-icon icon="fa-solid fa-plus" class="mr-1" />再加一組帳號
    </button>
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
import { computed, ref, watch } from 'vue'
import { withWait } from '../../composables/useWait'
import type { PaymentAccount } from '../../stores/types'
import { payProfile, saveMyPayments, publishMyPayments } from '../../services/payProfile'
import { syncState } from '../../services/cloudSync'
import { MAX_ACCOUNTS, sameAccountList } from '../../utils/payment'
import BankPicker from '../BankPicker.vue'

const blank = (): PaymentAccount => ({ bank: '', account: '', payLink: '', note: '' })
const list = ref<PaymentAccount[]>([blank()])
const saving = ref(false)
const error = ref('')
const savedHint = ref('')

watch(() => payProfile.accounts, (accs) => {
  list.value = accs.length ? accs.map(a => ({ ...blank(), ...a })) : [blank()]
}, { immediate: true })

const dirty = computed(() => !sameAccountList(list.value, payProfile.accounts))

async function save() {
  saving.value = true
  error.value = ''
  savedHint.value = ''
  try {
    await withWait('正在儲存收款帳號', async () => {
      await saveMyPayments(list.value)
      // 開著的雲端行程立刻更新（其他行程打開時會自動補上）
      if (syncState.tripId) await publishMyPayments(syncState.tripId, payProfile.accounts).catch(() => {})
    })
    savedHint.value = '已儲存'
  } catch (e) {
    error.value = e instanceof Error && e.message ? `儲存失敗：${e.message}` : '儲存失敗，請稍後再試'
  } finally {
    saving.value = false
  }
}
</script>
