<template>
  <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
    <div class="relative w-full max-w-sm rounded-[24px] bg-[#FDFCF6] text-[#33312D] shadow-2xl p-5 text-center" data-test="transfer-qr">
      <button type="button" class="absolute right-3 top-3 w-10 h-10 rounded-xl text-[#6E695F] hover:bg-[#F6F3EA]" aria-label="關閉" @click="emit('close')">
        <font-awesome-icon icon="fa-solid fa-xmark" />
      </button>
      <h2 class="text-lg font-bold">轉帳給 {{ to }}</h2>
      <p class="mt-1 text-[13px] text-[#6E695F]">用行動銀行的「掃碼轉帳」掃這個 TWQR，會自動帶入帳號{{ amountTwd ? '和金額' : '' }}</p>
      <div class="mx-auto mt-4 w-60 h-60 rounded-2xl bg-white border border-[#EEE8D8] flex items-center justify-center">
        <img v-if="png" :src="png" alt="TWQR 轉帳 QR Code" class="w-56 h-56" data-test="transfer-qr-img" />
        <span v-else class="text-sm text-[#6E695F]">產生中…</span>
      </div>
      <div class="mt-3 text-2xl font-black tabular-nums">{{ amountTwd ? `NT$ ${amountTwd.toLocaleString()}` : '金額請自行輸入' }}</div>
      <div class="mt-1 text-[13px] text-[#6E695F] tabular-nums">{{ bank }}　{{ account }}</div>
      <p class="mt-3 text-xs text-[#8A847A] leading-relaxed">
        在同一支手機上：按「存成圖片」，再到銀行 App 掃碼時選「從相簿」。<br />部分銀行（例如國泰、將來）不會帶入金額，請轉帳前確認。
      </p>
      <div class="mt-4 flex gap-2">
        <a v-if="png" :href="png" :download="`轉帳給${to}.png`" class="flex-1 h-11 rounded-xl bg-[#F1EDE2] text-[#55504A] font-bold flex items-center justify-center">存成圖片</a>
        <button type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white font-bold" @click="emit('done')">已轉帳</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { buildTwqrTransfer } from '../../utils/twqr'

const props = defineProps<{ isOpen: boolean; to: string; bank?: string; account?: string; amountTwd: number }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'done'): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const png = ref('')
watch(() => [props.isOpen, props.bank, props.account, props.amountTwd], async () => {
  png.value = ''
  if (!props.isOpen) return
  const text = buildTwqrTransfer(props.bank, props.account, props.amountTwd)
  if (!text) return
  try {
    const QRCode = await import('qrcode')
    png.value = await QRCode.toDataURL(text, { margin: 2, width: 480, errorCorrectionLevel: 'M', color: { dark: '#1D1D1F', light: '#FFFFFF' } })
  } catch (e) {
    console.warn('產生轉帳 QR Code 失敗', e)
  }
}, { immediate: true })
</script>
