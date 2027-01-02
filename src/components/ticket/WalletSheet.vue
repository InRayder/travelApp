<template>
  <!-- 怎麼把登機證加到手機錢包。網頁不能直接放進錢包，所以是教步驟，截圖先幫忙存好 -->
  <TodaySheet :isOpen="isOpen" :title="`加到 ${wallet} 錢包`" data-test="wallet-sheet" @close="emit('close')">
    <WalletTip title="到航空公司 App 按「加到錢包」">多半在報到後的登機證頁面。加進去的是航空公司的原版，最推薦。</WalletTip>
    <p v-if="wallet === 'Google'" class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">先打開 Google 錢包看一下，Gmail 有時會自動幫你加好。</p>
    <h3 class="mt-4 text-base font-black">沒有那顆按鈕，就用截圖加</h3>
    <ol class="mt-3 flex flex-col gap-3">
      <li v-for="(s, i) in steps" :key="s[0]" class="flex gap-3">
        <span class="w-7 h-7 shrink-0 rounded-full bg-[#2E2C29] text-white text-sm font-black flex items-center justify-center" aria-hidden="true">{{ i + 1 }}</span>
        <p class="flex-1 min-w-0 pt-0.5"><b class="block text-[15px]">{{ s[0] }}</b><span class="text-[13px] text-[#6E695F]">{{ s[1] }}</span></p>
      </li>
    </ol>
    <button type="button" class="mt-4 w-full h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2 disabled:opacity-60" :disabled="!file" data-test="wallet-save" @click="save"><font-awesome-icon icon="fa-solid fa-download" />{{ wallet === 'Apple' ? '存到照片' : '存到手機' }}</button>
    <p v-if="message" class="mt-2 text-sm font-bold" :class="failed ? 'text-[#B5473A]' : 'text-[#2F6B33]'" role="status" data-test="wallet-message">{{ message }}</p>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">條碼會定時更換的票不能這樣加。加不進去也沒關係，在這裡出示截圖一樣能掃。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TodaySheet from '../today/TodaySheet.vue'
import WalletTip from './WalletTip.vue'
import { ticketFile } from '../../services/tickets'
import { downloadFiles, shareFiles } from '../../utils/shareFiles'
import type { Wallet } from '../../utils/wallet'

const props = defineProps<{ isOpen: boolean; wallet: Wallet; ticketId: string }>()
const emit = defineEmits<{ close: [] }>()
const steps = computed(() => props.wallet === 'Apple' ? [
  ['把截圖存到「照片」', '按下面的按鈕，選「儲存影像」'],
  ['在「照片」打開它，往上滑', '或點下面的 ⓘ'],
  ['點「加到錢包」', '要 iPhone 15 Pro 以上，並開啟 Apple Intelligence'],
] : [
  ['把截圖存到手機', '按下面的按鈕'],
  ['打開 Google 錢包，點「加到錢包」', '再選「照片」'],
  ['選剛剛那張截圖', '填上名稱，按「新增」'],
])

// 分享選單要在按下去的當下打開，所以圖先讀好
const file = ref<File | null>(null), message = ref(''), failed = ref(false)
const say = (text: string, bad = false) => { message.value = text; failed.value = bad }
watch(() => [props.isOpen, props.ticketId] as const, async ([open, id]) => {
  file.value = null
  say('')
  if (!open || !id) return
  const blob = await ticketFile(id).catch(() => null)
  if (!props.isOpen || props.ticketId !== id) return
  if (blob) file.value = new File([blob], `登機證.${blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'}`, { type: blob.type })
  else say('這張圖讀不到了，請重新放一次', true)
}, { immediate: true })

async function save() {
  if (!file.value) return
  say('')
  // iPhone 下載的圖會跑到「檔案」，要從分享選單才存得進「照片」
  if (props.wallet === 'Apple') { const err = await shareFiles([file.value], '登機證'); if (err) say(err, true); return }
  downloadFiles([file.value])
  say('存好了，在手機的「下載」裡')
}
</script>
