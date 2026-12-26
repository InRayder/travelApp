<template>
  <!-- 跟錢有關的個人資料放同一頁：信用卡只有自己看得到，收款帳號旅伴看得到，所以各自標清楚 -->
  <div class="space-y-7">
    <section class="space-y-3" data-setting="cards" data-test="wallet-cards">
      <div>
        <h4 class="flex items-center gap-2 font-bold text-jp-dark">信用卡<span class="px-2 py-0.5 rounded-full bg-[#EEEEEE] text-[#5A5348] text-xs font-bold"><font-awesome-icon icon="fa-solid fa-lock" class="mr-1" />只有你看得到</span></h4>
        <p class="mt-1 text-xs leading-relaxed text-[#6E695F]">填海外回饋和手續費，就知道這趟主刷哪張。不用也不要填卡號。{{ auth.user ? '存在你的帳號，每趟旅行共用。' : '現在存在這台裝置，登入後會帶到你的帳號。' }}</p>
      </div>
      <MyCards />
    </section>

    <section ref="pay" data-setting="pay" class="space-y-3 scroll-mt-2" data-test="wallet-pay">
      <div>
        <h4 class="flex items-center gap-2 font-bold text-jp-dark">收款帳號<span class="px-2 py-0.5 rounded-full bg-[#E3ECD6] text-[#3E5124] text-xs font-bold"><font-awesome-icon icon="fa-solid fa-user-group" class="mr-1" />共用行程的旅伴看得到</span></h4>
        <p class="mt-1 text-xs leading-relaxed text-[#6E695F]">結算時，要轉帳給你的旅伴會看到這些帳號。填一次，所有共用行程都會帶入。</p>
      </div>
      <SettingsMyPayment v-if="auth.user" />
      <div v-else class="rounded-2xl bg-white border border-[#EDE6D3] p-4 text-sm text-[#55504A]" data-test="wallet-login">
        登入後才能填自己的收款帳號。沒登入可以在記帳頁「結算建議」的「收款帳號」填這趟的。
        <button type="button" class="mt-3 block h-10 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold" @click="emit('login')">去登入</button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useAuthStore } from '../../stores/auth'
import MyCards from '../cards/MyCards.vue'
import SettingsMyPayment from './SettingsMyPayment.vue'

/** focusPay：從結算的「收款帳號」過來，直接捲到收款帳號 */
const props = defineProps<{ focusPay?: boolean }>()
const emit = defineEmits<{ login: [] }>()

const auth = useAuthStore()
const pay = ref<HTMLElement | null>(null)

watch(() => props.focusPay, async (on) => {
  if (!on) return
  await nextTick()
  pay.value?.scrollIntoView?.({ block: 'start' })
}, { immediate: true })
</script>
