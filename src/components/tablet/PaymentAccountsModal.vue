<template>
  <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/30" @click="emit('close')"></div>
    <div class="relative w-full max-w-md max-h-[85vh] flex flex-col rounded-[24px] bg-[#FDFCF6] text-[#33312D] shadow-2xl" data-test="payment-accounts">
      <div class="flex items-center gap-2 px-5 pt-5 pb-3">
        <h2 class="text-lg font-bold">收款帳號</h2><ScopeMark kind="all" /><span class="flex-1"></span>
        <button type="button" class="w-10 h-10 rounded-xl text-[#6E695F] hover:bg-[#F6F3EA]" aria-label="關閉" @click="emit('close')">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>
      <p class="px-5 pb-3 text-[13px] text-[#6E695F]">結算時要轉帳給誰，就會看到他的帳號，可以一鍵複製。已用 Google 帳號綁定的旅伴，由本人在「設定 → 信用卡與收款帳號」填寫；沒綁定的才在這裡代填。銀行從清單選（可打中文或代碼篩選），就能產生行動銀行掃了自動帶入的轉帳 QR。</p>
      <div class="flex-1 overflow-y-auto px-5 pb-4 flex flex-col gap-3">
        <div v-for="name in travelers" :key="name" class="rounded-2xl border border-[#EEE8D8] bg-white p-3.5 flex flex-col gap-2">
          <div class="flex items-center gap-2">
            <span class="font-bold flex-1">{{ store.nameOf(name) }}</span>
            <span v-if="linked(name)" class="text-xs text-[#6E695F]">{{ name === myTraveler ? '你自己' : '已綁定帳號' }}</span>
          </div>
          <p v-if="disputed.has(name)" class="text-xs text-[#C2363B]">有兩個帳號都選了「我是{{ store.nameOf(name) }}」，先不顯示收款帳號。請到「設定 → 成員與邀請」改正。</p>
          <!-- 綁定帳號而且本人填過：只能看，要改請本人到設定 -->
          <template v-else-if="ownList(name).length">
            <div v-for="(acc, k) in ownList(name)" :key="k" class="text-sm tabular-nums" :data-test="`acc-own-${name}-${k}`">
              {{ [acc.bank, acc.account].filter(Boolean).join(' ') || '（只有付款連結）' }}<span v-if="acc.note" class="text-xs text-[#6E695F]">・{{ acc.note }}</span>
            </div>
            <button v-if="name === myTraveler" type="button" class="self-start text-[13px] font-bold text-[#5B84B1]" @click="openMySettings">到設定修改</button>
            <div v-else class="text-xs text-[#9A9488]">由 {{ store.nameOf(name) }} 本人在設定裡維護</div>
          </template>
          <template v-else>
            <p v-if="name === myTraveler" class="text-xs text-[#6E695F]">建議到 <button type="button" class="font-bold text-[#5B84B1]" @click="openMySettings">設定 → 信用卡與收款帳號</button> 填你自己的收款帳號，所有行程都會用到。</p>
            <p v-else-if="linked(name)" class="text-xs text-[#6E695F]">{{ store.nameOf(name) }} 還沒在自己的設定裡填，可以先在這裡代填。</p>
            <div v-for="(acc, k) in draft[name]" :key="k" class="flex flex-col gap-2" :class="k > 0 ? 'pt-2 border-t border-[#F1EDE2]' : ''">
              <div v-if="draft[name].length > 1" class="flex items-center">
                <span class="flex-1 text-xs text-[#9A9488]">第 {{ k + 1 }} 組</span>
                <button type="button" class="text-xs text-[#9A9488] hover:text-[#C2363B]" @click="draft[name].splice(k, 1)">移除</button>
              </div>
              <div class="flex flex-col gap-2">
                <BankPicker v-model="acc.bank" :data-test="`acc-bank-${name}-${k}`" />
                <input v-model="acc.account" class="min-w-0 h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm tabular-nums" placeholder="帳號" inputmode="numeric" :data-test="`acc-number-${name}-${k}`" />
              </div>
              <input v-model="acc.payLink" class="min-w-0 h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm" placeholder="付款連結（https 開頭，可不填）" />
              <input v-model="acc.note" class="min-w-0 h-10 px-3 rounded-xl border border-[#E5DFCE] text-sm" placeholder="備註（戶名等，可不填）" />
            </div>
            <button v-if="draft[name].length < MAX_ACCOUNTS" type="button" class="self-start text-[13px] font-bold text-[#5B84B1]" :data-test="`acc-add-${name}`" @click="draft[name].push(blank())">
              <font-awesome-icon icon="fa-solid fa-plus" class="mr-1" />再加一組帳號
            </button>
          </template>
        </div>
      </div>
      <div class="flex flex-wrap gap-2 px-5 pb-5 pt-2">
        <ScopeSave kind="all" class="w-full" />
        <button type="button" class="flex-1 h-11 rounded-xl bg-[#F1EDE2] text-[#55504A] font-bold" @click="emit('close')">取消</button>
        <button type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white font-bold" data-test="acc-save" @click="save">儲存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ScopeSave from '../scope/ScopeSave.vue'
import ScopeMark from '../scope/ScopeMark.vue'
import { reactive, toRef, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { PaymentAccount } from '../../stores/types'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { MAX_ACCOUNTS, toAccountList } from '../../utils/payment'
import BankPicker from '../BankPicker.vue'

const props = defineProps<{ isOpen: boolean; travelers: string[] }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const store = useTripStore()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const draft = reactive<Record<string, PaymentAccount[]>>({})
const blank = (): PaymentAccount => ({ bank: '', account: '', payLink: '', note: '' })
const { byTraveler, disputed, myTraveler } = useTravelerLinks()
const linked = (name: string) => !!byTraveler.value[name]
const ownList = (name: string) => byTraveler.value[name]?.payments || []
function openMySettings() {
  emit('close')
  store.setSettingsOpen(true, 'pay')
}

watch(() => props.isOpen, (open) => {
  if (!open) return
  const saved = store.settings.paymentAccounts || {}
  for (const k of Object.keys(draft)) delete draft[k]
  props.travelers.forEach((n) => {
    const list = toAccountList(saved[n])
    draft[n] = list.length ? list.map(a => ({ ...blank(), ...a })) : [blank()]
  })
}, { immediate: true })

function save() {
  // 保留不在目前旅伴名單裡的舊資料（改名前的），其餘用新填的
  const next: Record<string, PaymentAccount | PaymentAccount[]> = { ...(store.settings.paymentAccounts || {}) }
  props.travelers.forEach((n) => {
    const list = toAccountList(draft[n])
    if (list.length) next[n] = list
    else delete next[n]
  })
  store.updateSettings({ paymentAccounts: next })
  emit('close')
}
</script>
