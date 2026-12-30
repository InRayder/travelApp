<template>
  <div v-if="code || leftover.ids.length || newer.id" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="dismiss"></div>
    <div role="dialog" aria-labelledby="join-trip-title" class="relative z-10 w-full max-w-sm bg-[#FDFCF6] rounded-3xl shadow-xl p-6 space-y-4">
      <div class="w-12 h-12 rounded-2xl bg-[#F3E7CA] text-jp-dark flex items-center justify-center">
        <font-awesome-icon icon="fa-solid fa-user-plus" />
      </div>

      <!-- 離線版比雲端舊 -->
      <template v-if="!code && !leftover.ids.length">
        <h3 id="join-trip-title" class="text-xl font-black text-jp-dark break-words">「{{ newer.title }}」有新的內容</h3>
        <p class="text-sm leading-relaxed text-gray-500">你的離線版是 {{ newerTaken }}，之後大家改過行程。拿最新的會換掉這份；如果你在離線版改過東西，舊的會留著，不會被蓋掉。</p>
        <p v-if="problem" class="text-sm text-[#C2363B]" role="alert">{{ problem }}</p>
        <button type="button" class="w-full h-12 rounded-2xl bg-jp-dark text-white font-bold text-sm disabled:opacity-60" :disabled="taking" data-test="newer-take" @click="takeNewer">{{ taking ? '正在拿…' : '拿最新的' }}</button>
        <button type="button" class="w-full h-11 text-sm font-bold text-gray-500" data-test="newer-skip" @click="dismiss">先不用</button>
      </template>

      <!-- 加入後，之前拿的離線版改過 -->
      <template v-else-if="!code">
        <h3 id="join-trip-title" class="text-xl font-black text-jp-dark">離線版要留著嗎？</h3>
        <p class="text-sm leading-relaxed text-gray-500">已經加入原本那趟了。你在離線版「{{ leftover.title }}」改過或記過東西，這些不會放進大家的行程。</p>
        <button type="button" class="w-full h-12 rounded-2xl bg-jp-dark text-white font-bold text-sm" data-test="offline-keep" @click="settleLeftover(true)">留著，當成我自己的一趟</button>
        <button type="button" class="w-full h-11 text-sm font-bold text-[#C2363B]" data-test="offline-drop" @click="settleLeftover(false)">不要了，刪掉離線版</button>
      </template>

      <!-- 還沒登入 -->
      <template v-else-if="!auth.user">
        <h3 id="join-trip-title" class="text-xl font-black text-jp-dark break-words">{{ offer ? `${offer.by || '朋友'} 邀請你加入「${offer.title}」` : '有人邀請你加入行程' }}</h3>
        <p class="text-sm leading-relaxed text-gray-500">用 Google 登入，就會加入並打開行程，大家改了都會同步。</p>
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
        <div v-if="offer || copy" class="space-y-2 border-t border-gray-200 pt-4" data-test="offline-box">
          <p class="text-sm leading-relaxed text-gray-500">{{ copy ? `你已經有一份離線版了，${takenAt(copy)}。` : '不想登入，可以拿一份離線版，存在這台裝置，沒網路也能看。之後大家改了，這份不會跟著變。想加入時再登入就好。' }}</p>
          <button v-if="copy" type="button" class="w-full h-12 rounded-2xl bg-jp-dark text-white font-bold text-sm" data-test="offline-open" @click="openCopy">打開我的離線版</button>
          <button v-if="offer" type="button" class="w-full h-12 rounded-2xl border border-gray-300 bg-white font-bold text-sm text-jp-dark disabled:opacity-60" :disabled="taking" data-test="offline-take" @click="take">{{ taking ? '正在拿…' : copy ? '重新拿一份最新的' : '不登入，拿離線版' }}</button>
          <p v-if="problem" class="text-sm text-[#C2363B]" role="alert">{{ problem }}</p>
        </div>
        <button type="button" class="w-full h-11 text-sm font-bold text-gray-500" data-test="join-later" @click="dismiss">先不要</button>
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

          <p v-if="copy && !problem" class="text-sm leading-relaxed text-gray-500" data-test="offline-had">你之前拿過這趟的離線版。加入後會看到大家最新的行程；離線版沒改過就自動收掉，改過會問你要不要留。</p>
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { askTraveler, fetchInvite, inviteState, isAlreadyIn, joinTrip, type InviteInfo } from '../services/members'
import { useRouter } from 'vue-router'
import { checkNewer, leftover, newer, offlineOf, offlineOffer, resolveLeftover, settleOffline, skipNewer, takenAt, takeOffline, tidyOffline, type OfflineOffer } from '../services/offlineTrip'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { clearPendingInvite, markAutoJoin, pendingInvite, takeAutoJoin } from '../services/inviteLink'

const auth = useAuthStore()
const notify = useNotificationStore()
const code = computed(() => pendingInvite.code)
const { zIndex } = useDynamicZIndex(computed(() => !!code.value || !!leftover.ids.length || !!newer.id))
const tripList = useTripListStore(), router = useRouter()
const offer = ref<OfflineOffer | null>(null), taking = ref(false)
const copy = computed(() => code.value ? offlineOf(code.value) : undefined)

const invite = ref<InviteInfo | null>(null)
const loading = ref(false)
const joining = ref(false)
const problem = ref('')

const load = async () => {
  invite.value = null
  problem.value = ''
  offer.value = null
  if (!code.value) return
  if (!auth.user) {
    // 登入狀態還沒確認完就先不問，免得登入的人也多問一次
    const asked = code.value
    if (!auth.ready) return
    const got = await offlineOffer(asked)
    if (asked === code.value && !auth.user) offer.value = got
    return
  }
  loading.value = true
  try {
    invite.value = await fetchInvite(code.value)
    if (invite.value) {
      const inv = invite.value
      // 已經在這個行程裡（例如擁有者自己掃 QR Code）：直接打開，不再顯示加入畫面
      if (await isAlreadyIn(inv)) {
        takeAutoJoin(code.value)
        const tripId = await withWait('正在打開行程', () => joinTrip(code.value))
        await tidy(tripId)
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
watch(() => [code.value, auth.user?.uid, auth.ready], load, { immediate: true })

const join = async () => {
  if (!code.value) return
  joining.value = true
  try {
    const tripId = await withWait('正在加入行程', () => joinTrip(code.value), '阿琵去把行程拿回來')
    notify.add(`已加入「${invite.value?.tripTitle || '行程'}」`, 'success')
    const asking = await tidy(tripId)
    clearPendingInvite()
    // 加入後才讀得到最新的旅伴名單，這時再問「你是哪一位」；離線版要不要留先問完
    if (!asking) askTraveler(tripId)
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

/** 行程已經加入了，離線版沒收好不能當成加入失敗 */
const tidy = async (tripId: string) => {
  try { return await tidyOffline(tripId) } catch (e) { console.warn('[offline] 離線版沒有收好', e); return false }
}
const settleLeftover = async (keep: boolean) => {
  const { tripId } = leftover
  await resolveLeftover(keep)
  notify.add(keep ? '離線版留著，在「我的行程」切換' : '離線版刪掉了', 'success')
  askTraveler(tripId)
}

/** 沒登入、開著離線版：打開或切回 App 時看看大家有沒有改過 */
const look = () => { if (auth.ready && !auth.user && !code.value && document.visibilityState === 'visible') void checkNewer(tripList.activeTripId) }
watch(() => [auth.ready, auth.user?.uid, tripList.activeTripId, code.value], () => { if (newer.id !== tripList.activeTripId) newer.id = ''; look() }, { immediate: true })
onMounted(() => document.addEventListener('visibilitychange', look))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', look))
const newerTrip = computed(() => tripList.trips.find(t => t.id === newer.id))
const newerTaken = computed(() => newerTrip.value ? takenAt(newerTrip.value) : '')

const take = () => takeFrom(code.value)
const takeNewer = () => takeFrom(newerTrip.value?.offline?.code || '')
const takeFrom = async (from: string) => {
  taking.value = true
  problem.value = ''
  try {
    await takeOffline(from)
    clearPendingInvite()
    newer.id = ''
    notify.add('離線版存好了，沒網路也能看', 'success', 3500)
    void router.push('/')
  } catch (e) { problem.value = (e as Error).message } finally { taking.value = false }
}
const openCopy = () => {
  const id = copy.value!.id
  clearPendingInvite()
  tripList.setActiveTrip(id)
  useTripStore().loadData(id)
  void router.push('/')
}

const dismiss = () => {
  problem.value = ''
  if (!code.value && !leftover.ids.length) return skipNewer()
  // 沒選就關掉：留著，不會誤刪
  if (!code.value) return void settleLeftover(true)
  // 登入了還是說先不要：離線版就是自己的一趟，不再問
  if (auth.user) settleOffline(code.value)
  clearPendingInvite()
}
</script>
