<template>
  <!-- 打開朋友給的行程：說清楚是誰給的，按「看看行程」再選自己的出發日 -->
  <div class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }" data-test="trip-link-modal">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="clearTripLink"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="trip-link-title" class="relative z-10 w-full max-w-sm space-y-4 rounded-3xl bg-[#FDFCF6] p-6 text-[#33312D] shadow-xl">
      <template v-if="!auth.user">
        <h3 id="trip-link-title" class="text-xl font-black">朋友給你一趟行程</h3>
        <p class="text-sm leading-relaxed text-[#6E695F]">先用 Google 登入，就能看內容，再決定要不要變成自己的一趟。</p>
        <LoginTerms />
        <p v-if="auth.error" class="text-sm text-[#C2363B]" role="alert">{{ auth.error }}</p>
      </template>
      <template v-else-if="link">
        <div><h3 id="trip-link-title" class="text-xl font-black break-words">{{ link.content!.title }}</h3><p class="text-sm text-[#6E695F]">{{ link.by || '朋友' }} 分享的，{{ link.content!.days.length }} 天 {{ stops }} 站</p></div>
        <p class="rounded-2xl bg-[#E9F0F5] p-3 text-sm leading-relaxed">{{ own ? '這是你自己做的連結，朋友打開會看到這個畫面。' : '選好出發日，就會變成你自己的一趟。之後怎麼改，都不會動到對方的。' }}</p>
      </template>
      <template v-else>
        <h3 id="trip-link-title" class="text-xl font-black">{{ loading ? '正在打開' : problem ? '現在打不開' : '這個連結不能用了' }}</h3>
        <p class="text-sm leading-relaxed text-[#6E695F]">{{ loading ? '看看朋友排了什麼…' : problem || '可能過期、被收回，或網址沒有複製完整。請朋友再傳一次新的。' }}</p>
      </template>
      <div class="flex gap-3">
        <button type="button" class="h-12 flex-1 rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold" data-test="trip-link-close" @click="clearTripLink">{{ link && !own ? '先不要' : '關閉' }}</button>
        <button v-if="!auth.user" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold disabled:opacity-50" :disabled="auth.busy || !auth.ready" data-test="trip-link-login" @click="auth.signInWithGoogle()">{{ auth.busy ? '登入中…' : '用 Google 登入' }}</button>
        <button v-else-if="link && !own" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="trip-link-look" @click="look">看看行程</button>
        <button v-else-if="!link && problem" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="trip-link-retry" @click="load">再試一次</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from './LoginTerms.vue'
import { computed, shallowRef, ref, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { openCopyFrom } from '../services/copyTrip'
import { clearTripLink, fetchTripLink, pendingTrip, type TripLink } from '../services/tripLinks'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const { zIndex } = useDynamicZIndex(computed(() => !!pendingTrip.code))
const link = shallowRef<TripLink | null>(null), loading = ref(true), problem = ref('')
const own = computed(() => link.value?.uid === auth.user?.uid)
const stops = computed(() => link.value?.content?.days.reduce((n, d) => n + d.events.length, 0) || 0)

async function load() {
  const code = pendingTrip.code
  link.value = null
  problem.value = ''
  loading.value = true
  if (!auth.user) return
  try {
    const l = await fetchTripLink(code)
    if (code === pendingTrip.code) link.value = l
  } catch (e) { problem.value = (e as Error).message } finally { loading.value = false }
}
watch(() => [pendingTrip.code, auth.user?.uid], load, { immediate: true })

function look() {
  openCopyFrom(link.value!.content!, link.value!.by || '朋友')
  clearTripLink()
}
</script>
