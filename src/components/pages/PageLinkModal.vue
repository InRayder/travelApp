<template>
  <!-- 打開朋友給的連結：說清楚是誰分享的，按「看看」才拿來，之後一樣要看過、同意才啟用 -->
  <div class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }" data-test="page-link-modal">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="clearPageLink"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="page-link-title" class="relative z-10 w-full max-w-sm space-y-4 rounded-3xl bg-[#FDFCF6] p-6 text-[#33312D] shadow-xl">
      <template v-if="!auth.user">
        <h3 id="page-link-title" class="text-xl font-black">朋友給你一個頁面</h3>
        <p class="text-sm leading-relaxed text-[#6E695F]">先用 Google 登入，就能看是誰給的、先試用再決定。</p>
        <LoginTerms />
        <p v-if="auth.error" class="text-sm text-[#C2363B]" role="alert">{{ auth.error }}</p>
      </template>
      <template v-else-if="link">
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg text-[#2E2C29]" :style="{ background: link.color }"><font-awesome-icon :icon="`fa-solid fa-${link.icon}`" /></span>
          <div class="min-w-0"><h3 id="page-link-title" class="truncate text-xl font-black">{{ link.name }}</h3><p class="truncate text-sm text-[#6E695F]">{{ link.by || '朋友' }} 分享的</p></div>
        </div>
        <p v-if="link.desc" class="text-sm">{{ link.desc }}</p>
        <p class="rounded-2xl bg-[#E9F0F5] p-3 text-sm leading-relaxed">{{ own ? '這是你自己做的連結，朋友打開會看到這個畫面。' : '這一頁沒有人審過，名字也是對方自己取的。先用範例行程試用，再決定要給它看什麼。' }}</p>
        <p v-if="full" class="text-sm text-[#C2363B]" role="alert">你已經有 {{ PAGE_LIMITS.pages }} 頁了，先刪掉不用的才能再拿。</p>
        <p v-if="problem" class="text-sm text-[#C2363B]" role="alert">{{ problem }}</p>
      </template>
      <template v-else>
        <h3 id="page-link-title" class="text-xl font-black">{{ loading ? '正在打開' : problem ? '現在打不開' : '這個連結不能用了' }}</h3>
        <p class="text-sm leading-relaxed text-[#6E695F]">{{ loading ? '看看朋友給了什麼…' : problem || '可能過期、被收回，或網址沒有複製完整。請朋友再傳一次新的。' }}</p>
      </template>
      <div class="flex gap-3">
        <button type="button" class="h-12 flex-1 rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold" data-test="page-link-close" @click="clearPageLink">{{ link && !own ? '先不要' : '關閉' }}</button>
        <button v-if="!auth.user" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold disabled:opacity-50" :disabled="auth.busy || !auth.ready" data-test="page-link-login" @click="auth.signInWithGoogle()">{{ auth.busy ? '登入中…' : '用 Google 登入' }}</button>
        <button v-else-if="link && !own" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold disabled:opacity-50" :disabled="busy || full || !pagesReady" data-test="page-link-take" @click="take">{{ busy ? '拿來中…' : '看看' }}</button>
        <button v-else-if="!link && problem" type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] text-sm font-bold" data-test="page-link-retry" @click="load">再試一次</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from '../LoginTerms.vue'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { clearPageLink, fetchLink, pendingPage, takeLink, takenLink, type PageLink } from '../../services/pageLinks'
import { myPages, pagesState } from '../../services/myPages'
import { useAuthStore } from '../../stores/auth'
import { PAGE_LIMITS } from '../../../shared/pageSpec'

const router = useRouter(), auth = useAuthStore()
const { zIndex } = useDynamicZIndex(computed(() => !!pendingPage.code))
const link = ref<PageLink | null>(null), loading = ref(true), busy = ref(false), problem = ref('')
const own = computed(() => link.value?.uid === auth.user?.uid)
/** 帳號裡的頁面還沒讀回來時，看不出以前有沒有拿過 */
const pagesReady = computed(() => pagesState.loaded && pagesState.backup !== 'busy')
const full = computed(() => !own.value && !!link.value && !takenLink(link.value) && myPages.value.length >= PAGE_LIMITS.pages)

async function load() {
  const code = pendingPage.code
  link.value = null
  problem.value = ''
  loading.value = true
  if (!auth.user) return
  try {
    const l = await fetchLink(code)
    if (code === pendingPage.code) link.value = l
  } catch (e) { problem.value = (e as Error).message } finally { loading.value = false }
}
watch(() => [pendingPage.code, auth.user?.uid], load, { immediate: true })

async function take() {
  busy.value = true
  problem.value = ''
  try {
    const to = await takeLink(link.value!)
    // 先換頁再關，才不會以為他什麼都沒拿、跳出第一個畫面
    await router.push(to)
    clearPageLink()
  } catch (e) { problem.value = (e as Error).message } finally { busy.value = false }
}
</script>
