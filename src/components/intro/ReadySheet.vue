<template>
  <!-- 排好第一趟自己的行程才問一次：加到主畫面、找旅伴 -->
  <div ref="root" class="intro-film fixed inset-0" :class="{ 'if-still': still }" :style="{ zIndex }" role="dialog" aria-modal="true" aria-labelledby="ready-title" tabindex="-1" data-test="ready-sheet" @keydown.esc="emit('close')">
    <div class="if-stage">
      <div class="if-scene if-sheet">
        <div class="if-card">
          <svg class="if-peek" viewBox="0 0 220 120" aria-hidden="true" v-html="AP_FOUND"></svg>
          <h2 id="ready-title">行程排好了！</h2>
          <p class="if-card-sub">{{ auth.configured ? '做這兩件事，出門更安心' : '做這件事，出門更安心' }}</p>
          <div class="if-row">
            <span class="if-ico" style="background: #5E7A3E"><font-awesome-icon icon="fa-solid fa-download" /></span>
            <p><b>加到主畫面</b><span>{{ help || '沒網路也打得開' }}</span></p>
            <button v-if="!help" type="button" :disabled="installed" data-test="ready-install" @click="install">{{ installed ? '已加入' : store.installPromptEvent ? '加入' : '怎麼加' }}</button>
          </div>
          <div v-if="auth.configured" class="if-row">
            <span class="if-ico" style="background: #5B84B1"><font-awesome-icon icon="fa-solid fa-user-group" /></span>
            <p><b>找旅伴一起</b><span>{{ auth.error || (auth.isSignedIn ? '傳連結給他們' : '登入後傳連結') }}</span></p>
            <button v-if="auth.isSignedIn" type="button" data-test="ready-invite" @click="emit('close', 'members')">邀請</button>
            <button v-else type="button" :disabled="auth.busy" data-test="ready-login" @click="auth.signInWithGoogle()">{{ auth.busy ? '登入中' : '登入' }}</button>
          </div>
          <LoginTerms v-if="auth.configured && !auth.isSignedIn" />
          <button type="button" class="if-enter" data-test="ready-go" @click="emit('close')">看我的行程</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import LoginTerms from '../LoginTerms.vue'
import { AP_FOUND } from '../mascot/apei'
import '@fontsource/huninn/400.css'
import './intro.css'

/** settings：關掉後打開設定的哪一項 */
const emit = defineEmits<{ close: [settings?: string] }>()
const store = useTripStore(), auth = useAuthStore()
const { zIndex } = useDynamicZIndex(ref(true))
const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const root = ref<HTMLElement | null>(null)
onMounted(() => root.value?.focus({ preventScroll: true }))

const ua = navigator.userAgent.toLowerCase()
const isIOS = /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1)
const installed = ref(!!window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)
const help = ref('')
async function install() {
  const e = store.installPromptEvent
  if (!e) {
    help.value = isIOS ? '按瀏覽器的「分享」，再選「加入主畫面」' : '打開瀏覽器選單，選「安裝」或「加入主畫面」'
    return
  }
  e.prompt()
  const { outcome } = await e.userChoice
  store.clearInstallPrompt()
  if (outcome === 'accepted') installed.value = true
}
</script>
