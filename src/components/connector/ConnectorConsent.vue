<template>
  <!-- 在聊天 App 按「連接」後打開的授權頁：說清楚它能看到什麼，按了「允許」才給 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#2E2C29]" data-test="conn-consent">
    <div class="min-h-full max-w-[480px] mx-auto px-5 flex flex-col justify-center pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <template v-if="request.error !== undefined">
        <h1 class="text-2xl font-black">不能連接</h1>
        <p class="mt-2 leading-relaxed text-[#5F5A50]" role="alert" data-test="consent-bad">{{ request.error }}</p>
        <button type="button" class="btn bg-[#E6B422]" @click="router.replace('/')">回 Easy Trip</button>
      </template>

      <template v-else>
        <h1 class="text-2xl font-black">讓 {{ app }} 看你的行程？</h1>
        <p class="mt-2 leading-relaxed text-[#5F5A50]">你剛剛在 {{ app }} 按了連接，才按「允許」。不是你按的，就按「不要」。</p>

        <template v-if="!auth.user">
          <p v-if="!auth.configured" class="mt-5 font-bold text-[#A33D2B]" role="alert">這個網站沒有設定雲端，不能連接。</p>
          <template v-else>
            <p class="mt-5 text-sm text-[#5F5A50]">先登入平常用的帳號。{{ app }} 只看得到存在雲端的行程。</p>
            <button type="button" class="btn bg-white border border-[#DCD4BF]" :disabled="auth.busy || !auth.ready" data-test="consent-login" @click="auth.signInWithGoogle()">
              <span aria-hidden="true" class="w-6 h-6 rounded-full border border-gray-300 text-[13px] font-black text-[#4285F4] flex items-center justify-center">G</span>
              {{ auth.busy ? '登入中…' : '使用 Google 帳號繼續' }}
            </button>
            <LoginTerms class="mt-2" />
            <p v-if="auth.error" class="mt-2 text-sm font-bold text-[#A33D2B]" role="alert">{{ auth.error }}</p>
          </template>
        </template>

        <template v-else>
          <p class="mt-4 text-sm text-[#5F5A50]" data-test="consent-user">用「{{ auth.user.name }}」的帳號連接</p>
          <div class="mt-2 rounded-[20px] bg-white border border-[#EEE8D8] divide-y divide-[#F3EDDD]">
            <div class="row">
              <font-awesome-icon icon="fa-solid fa-check" class="mt-1 w-5 text-[#5E7A3E]" />
              <span><strong>看行程</strong><small>你的雲端行程，也包含旅伴分享給你的：站名、時間、地點、交通、備案</small></span>
            </div>
            <label v-if="request.scopes.includes(SCOPES.guides)" class="row cursor-pointer">
              <input v-model="guides" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="consent-guides">
              <span><strong>看攻略</strong><small>收集的景點和店家，還有幾個人想去。不會說是誰投的，留言也不給</small></span>
            </label>
            <label v-if="request.scopes.includes(SCOPES.lists)" class="row cursor-pointer">
              <input v-model="lists" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="consent-lists">
              <span><strong>看清單</strong><small>要帶的、要買的東西。有寫藥品或私人物品，就不要開</small></span>
            </label>
            <label v-if="request.scopes.includes(SCOPES.propose)" class="row cursor-pointer">
              <input v-model="propose" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="consent-propose">
              <span><strong>提出修改和新行程</strong><small>{{ app }} 不能直接改。你在這裡看過、按「套用」或「建立行程」才會有。也能幫你記帳、加票券和會話句</small></span>
            </label>
            <label v-if="request.scopes.includes(SCOPES.pages)" class="row cursor-pointer">
              <input v-model="pages" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="consent-pages">
              <span><strong>幫你做頁面</strong><small>放草稿到「我的頁面」和口袋書，也能幫你寫劇本殺。看得到你現有頁面的內容。你按了才會用</small></span>
            </label>
            <label class="row cursor-pointer">
              <input v-model="notes" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="consent-notes">
              <span><strong>也看備註</strong><small>每一站的備註和攻略的「我的筆記」。有寫訂位代號或電話，就不要開</small></span>
            </label>
          </div>
          <p class="mt-3 text-sm leading-relaxed text-[#5F5A50]">確認碼、記過的花費、收款帳號、信用卡、日記和票券照片都不會給。{{ app }} 看到的內容會留在你和它的對話裡。要停掉，到「設定 → 已連接的服務」按「中斷」。</p>
          <p v-if="error" class="mt-3 text-sm font-bold text-[#A33D2B]" role="alert" data-test="consent-error">{{ error }}</p>
          <button type="button" class="btn bg-[#E6B422]" :disabled="busy" data-test="consent-allow" @click="allow">{{ busy ? '連接中…' : '允許' }}</button>
        </template>
        <button type="button" class="btn !mt-2 text-[#5F5A50]" :disabled="busy" data-test="consent-deny" @click="deny">不要</button>
        <p class="mt-2 text-center text-xs text-[#6E695F]">按完會回到 {{ backTo }}</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from '../LoginTerms.vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { APP_NAMES, callbackUrl, readAuthRequest, SCOPES } from '../../../shared/connector'
import { authorizeApp } from '../../services/connectorLink'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const request = computed(() => readAuthRequest(route.query, location.origin))
const app = computed(() => request.value.error === undefined ? APP_NAMES[request.value.kind] : '')
/** 告訴他按完會去哪裡，跟網址列對得起來 */
const backTo = computed(() => request.value.error !== undefined ? '' : request.value.kind === 'code' ? '這台電腦上的 Claude Code' : new URL(request.value.redirectUri).host)

const propose = ref(true)
const pages = ref(true)
const guides = ref(true)
const lists = ref(false)
const notes = ref(false)
const busy = ref(false)
const error = ref('')

/** 回到聊天 App；網址已經檢查過是它們的 */
const leave = (url: string) => { location.assign(url) }

async function allow() {
  busy.value = true
  error.value = ''
  try {
    leave(await authorizeApp(route.query, { without: [...(propose.value ? [] : [SCOPES.propose]), ...(pages.value ? [] : [SCOPES.pages])], also: [...(guides.value ? [SCOPES.guides] : []), ...(lists.value ? [SCOPES.lists] : [])], notes: notes.value }))
  } catch (e) {
    error.value = e instanceof Error ? e.message : '連不上，請再試一次'
    busy.value = false
  }
}
function deny() {
  if (request.value.error === undefined) leave(callbackUrl(request.value, location.origin, { error: 'access_denied' }))
}
</script>

<style scoped>
.row { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; }
.row small { display: block; margin-top: 2px; font-size: 14px; line-height: 1.5; color: #5F5A50; }
.btn { margin-top: 20px; width: 100%; min-height: 52px; padding: 0 16px; border-radius: 16px; display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 800; }
.btn:disabled { opacity: .5; }
</style>
