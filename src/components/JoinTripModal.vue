<template>
  <div v-if="code" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="dismiss"></div>
    <div role="dialog" aria-labelledby="join-trip-title" class="relative z-10 w-full max-w-sm bg-[#FDFCF6] rounded-3xl shadow-xl p-6 space-y-4">
      <div class="w-12 h-12 rounded-2xl bg-[#F3E7CA] text-jp-dark flex items-center justify-center">
        <font-awesome-icon icon="fa-solid fa-user-plus" />
      </div>

      <!-- 還沒登入 -->
      <template v-if="!auth.user">
        <h3 id="join-trip-title" class="text-xl font-black text-jp-dark">有人邀請你加入行程</h3>
        <p class="text-sm leading-relaxed text-gray-500">先用 Google 登入，登入後會自動加入並打開行程。</p>
        <p v-if="auth.error" class="text-sm text-[#C2363B]">{{ auth.error }}</p>
        <button
          type="button"
          class="w-full h-12 rounded-2xl border border-gray-300 bg-white font-bold text-jp-dark flex items-center justify-center gap-3 disabled:opacity-60"
          :disabled="auth.busy || !auth.ready"
          @click="signIn"
        >
          <span aria-hidden="true" class="w-6 h-6 rounded-full border border-gray-300 text-[13px] font-black text-[#4285F4] flex items-center justify-center">G</span>
          {{ auth.busy ? '登入中…' : '使用 Google 帳號繼續' }}
        </button>
        <LoginTerms />
      </template>

      <template v-else>
        <div v-if="loading" class="py-6 text-center text-sm text-gray-400">讀取邀請中…</div>
        <template v-else-if="invite">
          <h3 id="join-trip-title" class="text-xl font-black text-jp-dark">加入「{{ invite.tripTitle }}」</h3>
          <p class="text-sm leading-relaxed text-gray-500">
            <span v-if="invite.createdByName" class="font-bold text-jp-dark">{{ invite.createdByName }}</span>
            邀請你一起規劃這個行程。加入後你可以：
          </p>
          <ul class="text-sm space-y-1.5">
            <li class="flex items-center gap-2"><font-awesome-icon icon="fa-solid fa-check" class="text-[#5E7A3E] text-xs" />查看行程與記帳</li>
            <li class="flex items-center gap-2" :class="invite.canEdit ? '' : 'text-gray-400'">
              <font-awesome-icon :icon="invite.canEdit ? 'fa-solid fa-check' : 'fa-solid fa-xmark'" :class="invite.canEdit ? 'text-[#5E7A3E]' : ''" class="text-xs" />編輯行程內容
            </li>
            <li class="flex items-center gap-2" :class="invite.canExpense ? '' : 'text-gray-400'">
              <font-awesome-icon :icon="invite.canExpense ? 'fa-solid fa-check' : 'fa-solid fa-xmark'" :class="invite.canExpense ? 'text-[#5E7A3E]' : ''" class="text-xs" />新增與修改記帳
            </li>
          </ul>

          <p v-if="!problem" class="text-xs text-gray-400">加入後會請你選自己是哪一位旅伴。</p>
          <p v-if="problem" class="text-sm text-[#C2363B]">{{ problem }}</p>
        </template>
        <template v-else>
          <h3 id="join-trip-title" class="text-xl font-black text-jp-dark">找不到這個邀請</h3>
          <p class="text-sm text-gray-500">{{ problem || '連結可能已被刪除，請向行程擁有者索取新的連結。' }}</p>
        </template>

        <div class="flex gap-3 pt-1">
          <button type="button" class="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm" @click="dismiss">
            {{ invite && !problem ? '先不要' : '關閉' }}
          </button>
          <button
            v-if="invite && !problem"
            type="button"
            class="flex-1 py-3 rounded-xl bg-jp-dark text-white font-bold text-sm disabled:opacity-50"
            :disabled="joining"
            data-test="join-trip"
            @click="join"
          >
            {{ joining ? '加入中…' : '加入行程' }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from './LoginTerms.vue'
import { computed, ref, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { askTraveler, fetchInvite, inviteState, isAlreadyIn, joinTrip, type InviteInfo } from '../services/members'
import { clearPendingInvite, markAutoJoin, pendingInvite, takeAutoJoin } from '../services/inviteLink'

const auth = useAuthStore()
const notify = useNotificationStore()
const code = computed(() => pendingInvite.code)
const { zIndex } = useDynamicZIndex(computed(() => !!code.value))

const invite = ref<InviteInfo | null>(null)
const loading = ref(false)
const joining = ref(false)
const problem = ref('')

const load = async () => {
  invite.value = null
  problem.value = ''
  if (!code.value || !auth.user) return
  loading.value = true
  try {
    invite.value = await fetchInvite(code.value)
    if (invite.value) {
      const inv = invite.value
      // 已經在這個行程裡（例如擁有者自己掃 QR Code）：直接打開，不再顯示加入畫面
      if (await isAlreadyIn(inv)) {
        takeAutoJoin(code.value)
        await withWait('正在打開行程', () => joinTrip(code.value))
        clearPendingInvite()
        notify.add(`已打開「${inv.tripTitle}」`, 'success')
        return
      }
      const st = inviteState(inv)
      if (st === 'revoked') problem.value = '這個邀請連結已經作廢，請向行程擁有者索取新的連結。'
      if (st === 'expired') problem.value = '這個邀請連結已經過期，請向行程擁有者索取新的連結。'
      // 在這個視窗按了登入：登入回來直接加入
      if (!problem.value && takeAutoJoin(code.value)) {
        loading.value = false
        await join()
        return
      }
    }
  } catch (e: any) {
    problem.value = '讀取邀請失敗：' + (e?.message || e)
  } finally {
    loading.value = false
  }
}
watch(() => [code.value, auth.user?.uid], load, { immediate: true })

const join = async () => {
  if (!code.value) return
  joining.value = true
  try {
    const tripId = await withWait('正在加入行程', () => joinTrip(code.value), '阿琵去把行程拿回來')
    notify.add(`已加入「${invite.value?.tripTitle || '行程'}」`, 'success')
    clearPendingInvite()
    // 加入後才讀得到最新的旅伴名單，這時再問「你是哪一位」
    askTraveler(tripId)
  } catch (e: any) {
    const msg = String(e?.code || '').includes('permission-denied') ? '邀請已失效或權限不符，請向行程擁有者索取新的連結' : (e?.message || String(e))
    problem.value = '加入失敗：' + msg
  } finally {
    joining.value = false
  }
}

const signIn = () => {
  markAutoJoin()
  void auth.signInWithGoogle()
}

const dismiss = () => clearPendingInvite()
</script>
