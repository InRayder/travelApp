<template>
  <!-- 一筆優惠：名稱、條件、期限、代碼、連結 -->
  <div class="rounded-xl bg-white border border-[#EDE6D3] px-3.5 py-3 flex flex-col gap-1.5" data-test="discount-item">
    <div class="font-bold text-sm leading-snug">{{ discount.name }}</div>
    <p v-if="discount.terms" class="text-xs text-[#55504A]">{{ discount.terms }}</p>
    <p v-if="discount.until" class="text-xs" :class="expired ? 'text-[#B4533A] font-bold' : 'text-[#6E695F]'" data-test="discount-until">{{ expired ? `${discount.until} 已經過期` : `到 ${discount.until}` }}</p>
    <div v-if="discount.code" class="flex flex-wrap items-center gap-2">
      <button type="button" class="h-8 px-3 rounded-lg border border-dashed border-[#C9A227] bg-[#FFF9E8] font-mono text-sm font-bold" :aria-label="`複製代碼 ${discount.code}`" data-test="discount-code" @click="copy">{{ discount.code }}<span class="ml-2 font-sans text-xs text-[#8A6A06]">{{ copied ? '已複製' : '複製' }}</span></button>
      <span class="text-xs text-[#B4533A]" data-test="discount-unverified">未驗證，結帳時確認</span>
    </div>
    <EvidenceNote :quote="quote" :reference="reference" />
    <div v-if="link || $slots.default" class="flex flex-wrap items-center gap-2">
      <a v-if="link" :href="link" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#F4F0E4] text-xs font-bold max-w-full min-w-0" data-test="discount-link">
        <font-awesome-icon icon="fa-solid fa-link" class="shrink-0 text-[#8A8478]" /><span class="truncate">{{ linkLabel }} {{ hostOf(link) }}</span>
      </a>
      <PassSiteLink v-if="discount.checkedAt && !discount.official" :pass="{ name: `${place || ''} ${discount.name}`.trim() }" />
      <slot />
    </div>
    <p v-if="discount.checkedAt" class="text-[11px]" :class="stale ? 'text-[#B4533A]' : 'text-[#6E695F]'" data-test="discount-checked">{{ discount.checkedAt }} 查的{{ stale ? `，已經 ${daysAgo} 天，用之前再核對一次` : '，用之前再看一次網頁' }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EventDiscount } from '../../stores/types'
import EvidenceNote from './EvidenceNote.vue'
import PassSiteLink from './PassSiteLink.vue'
import { STALE_DAYS, checkedDaysAgo, hostOf } from '../../utils/passCalc'
import { webUrl } from '../../utils/discounts'
import { localIsoDate } from '../../utils/today'

const props = defineProps<{ discount: EventDiscount; quote?: string; reference?: string; /** 店名，找官網時一起搜尋 */ place?: string }>()
const link = computed(() => webUrl(props.discount.url))
const linkLabel = computed(() => (props.discount.official ? '看官網' : props.discount.checkedAt ? '參考網頁' : '看網頁'))
const daysAgo = computed(() => checkedDaysAgo(props.discount.checkedAt))
const stale = computed(() => daysAgo.value !== null && daysAgo.value > STALE_DAYS)
const expired = computed(() => !!props.discount.until && props.discount.until < localIsoDate(new Date()))
const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(props.discount.code || '')
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch { /* 不能複製時，代碼本來就看得到 */ }
}
</script>
