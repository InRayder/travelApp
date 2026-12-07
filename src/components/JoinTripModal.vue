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
        <p class="text-sm leading-relaxed text-gray-500">先用 Google 登入，登入後就會看到行程內容並加入。</p>
        <p v-if="auth.error" class="text-sm text-[#C2363B]">{{ auth.error }}</p>
        <button
          type="button"
          class="w-full h-12 rounded-2xl border border-gray-300 bg-white font-bold text-jp-dark flex items-center justify-center gap-3 disabled:opacity-60"
          :disabled="auth.busy || !auth.ready"
          @click="auth.signInWithGoogle()"
        >
          <span aria-hidden="true" class="w-6 h-6 rounded-full border border-gray-300 text-[13px] font-black text-[#4285F4] flex items-center justify-center">G</span>
          {{ auth.busy ? '登入中…' : '使用 Google 帳號繼續' }}
        </button>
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

          <fieldset v-if="!problem" class="space-y-2" data-test="traveler-picker">
            <legend class="text-sm font-bold text-jp-dark mb-2">你是哪一位旅伴？</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="t in invite.travelers"
                :key="t"
                type="button"
                class="px-3 py-1.5 rounded-full border text-sm font-bold transition-colors disabled:opacity-40 disabled:line-through"
                :class="choice === t ? 'bg-jp-dark text-white border-jp-dark' : 'bg-white text-jp-dark border-gray-200'"
                :disabled="invite.claimed.includes(t)"
                :aria-pressed="choice === t"
                :title="invite.claimed.includes(t) ? '已經有人選了' : ''"
                @click="choice = t"
              >{{ t }}</button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-full border border-dashed text-sm font-bold"
                :class="choice === NEW ? 'bg-jp-dark text-white border-jp-dark' : 'bg-white text-gray-600 border-gray-300'"
                :aria-pressed="choice === NEW"
                data-test="traveler-new"
                @click="choice = NEW"
              >＋ 都不是，新增我</button>
            </div>
            <input
              v-if="choice === NEW"
              v-model="newName"
              type="text"
              maxlength="40"
              class="w-full p-2.5 rounded-xl bg-white border border-gray-200 text-base outline-none focus:border-jp-mustard"
              placeholder="你的名字"
              aria-label="你的名字"
            />
            <p class="text-xs text-gray-400">記帳時會預設是你付的錢。之後也可以在設定的「成員與邀請」改。</p>
          </fieldset>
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
import { computed, ref, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { fetchInvite, inviteState, joinTrip, type InviteInfo } from '../services/members'
import { clearPendingInvite, pendingInvite } from '../services/inviteLink'

const auth = useAuthStore()
const notify = useNotificationStore()
const code = computed(() => pendingInvite.code)
const { zIndex } = useDynamicZIndex(computed(() => !!code.value))

const invite = ref<InviteInfo | null>(null)
const loading = ref(false)
const joining = ref(false)
const problem = ref('')

const NEW = '__new__'
/** 選的旅伴名字；NEW 表示用新名字加入 */
const choice = ref('')
const newName = ref('')

const load = async () => {
  invite.value = null
  problem.value = ''
  if (!code.value || !auth.user) return
  loading.value = true
  try {
    invite.value = await fetchInvite(code.value)
    if (invite.value) {
      const open = invite.value.travelers.filter(t => !invite.value!.claimed.includes(t))
      const mine = auth.user?.name || ''
      // 名字剛好在名單上就幫他選好；名單是空的（舊連結）就直接用新名字
      choice.value = open.includes(mine) ? mine : invite.value.travelers.length ? '' : NEW
      newName.value = mine
      const st = inviteState(invite.value)
      if (st === 'revoked') problem.value = '這個邀請連結已經作廢，請向行程擁有者索取新的連結。'
      if (st === 'expired') problem.value = '這個邀請連結已經過期，請向行程擁有者索取新的連結。'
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
    const traveler = choice.value === NEW
      ? (newName.value.trim() ? { name: newName.value.trim(), isNew: !invite.value?.travelers.includes(newName.value.trim()) } : null)
      : choice.value ? { name: choice.value, isNew: false } : null
    await joinTrip(code.value, traveler)
    notify.add(`已加入「${invite.value?.tripTitle || '行程'}」`, 'success')
    clearPendingInvite()
  } catch (e: any) {
    const msg = String(e?.code || '').includes('permission-denied') ? '邀請已失效或權限不符，請向行程擁有者索取新的連結' : (e?.message || String(e))
    problem.value = '加入失敗：' + msg
  } finally {
    joining.value = false
  }
}

const dismiss = () => clearPendingInvite()
</script>
