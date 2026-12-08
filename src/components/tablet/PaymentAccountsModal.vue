<template>
  <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/30" @click="emit('close')"></div>
    <div class="relative w-full max-w-md max-h-[85vh] flex flex-col rounded-[24px] bg-[#FDFCF6] text-[#33312D] shadow-2xl" data-test="payment-accounts">
      <div class="flex items-center gap-2 px-5 pt-5 pb-3">
        <h2 class="flex-1 text-lg font-bold">收款帳號</h2>
        <button type="button" class="w-10 h-10 rounded-xl text-[#6E695F] hover:bg-[#F6F3EA]" aria-label="關閉" @click="emit('close')">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>
      <p class="px-5 pb-3 text-[13px] text-[#6E695F]">結算時別人要轉帳給你，就會看到這裡填的帳號，可以一鍵複製。銀行欄填 3 位數代碼（例如「822 中國信託」），就能產生行動銀行掃了自動帶入的轉帳 QR。</p>
      <div class="flex-1 overflow-y-auto px-5 pb-4 flex flex-col gap-3">
        <div v-for="name in travelers" :key="name" class="rounded-2xl border border-[#EEE8D8] bg-white p-3.5 flex flex-col gap-2">
          <div class="font-bold">{{ name }}</div>
          <div class="grid grid-cols-[110px_1fr] gap-2">
            <input v-model="draft[name].bank" class="h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm" placeholder="銀行代碼 822" :data-test="`acc-bank-${name}`" />
            <input v-model="draft[name].account" class="h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm tabular-nums" placeholder="帳號" inputmode="numeric" :data-test="`acc-number-${name}`" />
          </div>
          <input v-model="draft[name].payLink" class="h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm" placeholder="付款連結（LINE Pay、街口…，可不填）" />
          <input v-model="draft[name].note" class="h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm" placeholder="備註（戶名等，可不填）" />
        </div>
      </div>
      <div class="flex gap-2 px-5 pb-5 pt-2">
        <button type="button" class="flex-1 h-11 rounded-xl bg-[#F1EDE2] text-[#55504A] font-bold" @click="emit('close')">取消</button>
        <button type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white font-bold" data-test="acc-save" @click="save">儲存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, toRef, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { PaymentAccount } from '../../stores/types'
import { useDynamicZIndex } from '../../composables/useZIndex'

const props = defineProps<{ isOpen: boolean; travelers: string[] }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const store = useTripStore()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const draft = reactive<Record<string, PaymentAccount>>({})

watch(() => props.isOpen, (open) => {
  if (!open) return
  const saved = store.settings.paymentAccounts || {}
  for (const k of Object.keys(draft)) delete draft[k]
  props.travelers.forEach((n) => { draft[n] = { bank: '', account: '', payLink: '', note: '', ...saved[n] } })
}, { immediate: true })

function clean(a: PaymentAccount): PaymentAccount | null {
  const out: PaymentAccount = {}
  for (const key of ['bank', 'account', 'payLink', 'note'] as const) {
    const v = (a[key] || '').trim()
    if (v) out[key] = v
  }
  return Object.keys(out).length ? out : null
}

function save() {
  // 保留不在目前旅伴名單裡的舊資料（改名前的），其餘用新填的
  const next: Record<string, PaymentAccount> = { ...(store.settings.paymentAccounts || {}) }
  props.travelers.forEach((n) => {
    const c = clean(draft[n])
    if (c) next[n] = c
    else delete next[n]
  })
  store.updateSettings({ paymentAccounts: next })
  emit('close')
}
</script>
