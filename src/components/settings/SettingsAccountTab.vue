<template>
  <div class="space-y-5">
    <!-- 尚未設定 Firebase -->
    <div v-if="!auth.configured" class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark">
      <div class="font-bold mb-1">雲端同步尚未開啟</div>
      目前行程只存在這台裝置。網站管理者設定好 Firebase 後，這裡就能用 Google 登入，讓行程在手機、iPad、電腦之間同步。
    </div>

    <template v-else-if="!auth.ready">
      <div class="py-8 text-center text-sm text-gray-400">讀取登入狀態中…</div>
    </template>

    <!-- 未登入 -->
    <template v-else-if="!auth.user">
      <div>
        <h4 class="text-base font-bold text-jp-dark">登入 Easy Trip</h4>
        <p class="mt-1 text-sm leading-relaxed text-gray-500">登入後，行程會同步到你的手機、iPad 和電腦，沒網路時也能照常編輯，連上後自動上傳。</p>
      </div>
      <div class="space-y-3">
        <button
          type="button"
          class="w-full h-12 rounded-2xl border border-gray-300 bg-white font-bold text-jp-dark flex items-center justify-center gap-3 hover:bg-gray-50 disabled:opacity-60"
          :disabled="auth.busy"
          @click="auth.signInWithGoogle()"
        >
          <span aria-hidden="true" class="w-6 h-6 rounded-full border border-gray-300 text-[13px] font-black text-[#4285F4] flex items-center justify-center">G</span>
          {{ auth.busy ? '登入中…' : '使用 Google 帳號繼續' }}
        </button>
        <button
          type="button"
          disabled
          class="w-full h-12 rounded-2xl bg-[#06C755]/40 text-white font-bold flex items-center justify-center gap-2 cursor-not-allowed"
        >
          使用 LINE 繼續（即將推出）
        </button>
      </div>
      <p v-if="auth.error" class="text-sm text-[#C2363B]">{{ auth.error }}</p>
      <LoginTerms />
      <p class="text-xs leading-relaxed text-gray-500">會取得你的名字、email 和大頭貼。旅伴只看得到名字和大頭貼。AI 金鑰只存在這台裝置，不會上傳。</p>
    </template>

    <!-- 已登入 -->
    <template v-else>
      <div class="flex items-center gap-3">
        <img v-if="auth.user.photoURL" :src="auth.user.photoURL" alt="" referrerpolicy="no-referrer" class="w-12 h-12 rounded-full object-cover" />
        <div v-else class="w-12 h-12 rounded-full bg-[#5B84B1] text-white font-bold flex items-center justify-center">{{ auth.user.name.slice(0, 1) }}</div>
        <div class="min-w-0 flex-1">
          <div class="font-bold text-jp-dark truncate">{{ auth.user.name }}</div>
          <div class="text-xs text-gray-400">已用 Google 登入</div>
        </div>
      </div>

      <button type="button" class="w-full flex items-center gap-2 rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3 text-left text-sm" data-test="account-open-pay" @click="emit('openPay')">
        <span class="flex-1 text-jp-dark">收款帳號搬到「信用卡與收款帳號」了</span>
        <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#C9BE9F]" />
      </button>

      <div class="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2">
        <div class="text-xs font-bold text-gray-500">目前行程</div>
        <div class="flex items-center gap-2 text-sm">
          <span class="w-2 h-2 rounded-full shrink-0" :class="status.dot"></span>
          <span class="font-bold text-jp-dark">{{ status.label }}</span>
        </div>
        <p v-if="syncState.error && activeIsCloud" class="text-xs text-[#C2363B]">{{ syncState.error }}</p>
        <button
          v-if="!activeIsCloud"
          type="button"
          class="w-full mt-1 py-2.5 rounded-xl bg-jp-mustard text-jp-dark font-bold text-sm disabled:opacity-60"
          :disabled="uploading"
          @click="uploadActive"
        >
          {{ uploading ? '上傳中…' : '上傳這個行程到雲端' }}
        </button>
      </div>

      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <div class="text-xs font-bold text-gray-500" data-setting="cloud-trips">雲端上的行程</div>
          <button type="button" class="text-xs font-bold text-gray-400 hover:text-gray-600 disabled:opacity-50" :disabled="refreshing" @click="refresh">
            {{ refreshing ? '讀取中…' : '重新讀取' }}
          </button>
        </div>
        <p v-if="cloudListState.error" class="text-xs leading-relaxed text-[#C2363B]">{{ cloudListState.error }}</p>
        <p v-else-if="!cloudListState.loaded" class="text-xs text-gray-400">讀取中…</p>
        <p v-else-if="cloudTrips.length === 0" class="text-xs text-gray-400">雲端上還沒有行程。</p>
        <div
          v-for="t in cloudTrips"
          :key="t.id"
          class="flex items-center gap-1 rounded-xl border"
          :class="t.id === tripList.activeTripId ? 'border-[#E6B422] bg-[#F3E7CA]/40' : 'border-gray-100'"
        >
          <button type="button" class="min-w-0 flex-1 flex items-center gap-3 p-3 text-left" @click="openTrip(t.id)">
            <span class="min-w-0 flex-1 font-bold text-sm text-jp-dark truncate">{{ t.title }}</span>
            <span class="text-xs text-gray-400 shrink-0">{{ t.id === tripList.activeTripId ? '目前開啟' : '開啟' }}</span>
          </button>
          <button
            v-if="t.role === 'owner'"
            type="button"
            class="w-10 h-10 mr-1 shrink-0 rounded-lg text-gray-300 hover:text-[#C2363B] flex items-center justify-center"
            :aria-label="`從雲端刪除「${t.title}」`"
            @click="confirmDeleteCloud(t.id, t.title)"
          >
            <font-awesome-icon icon="fa-solid fa-trash-can" class="text-sm" />
          </button>
        </div>
      </div>

      <button
        v-if="localCount > 0"
        type="button"
        class="w-full py-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 font-bold text-sm hover:bg-gray-100"
        @click="auth.isMigrationOpen = true"
      >
        這台裝置還有 {{ localCount }} 個本機行程，選擇要上傳的
      </button>

      <button
        type="button"
        class="w-full py-3 rounded-xl border border-gray-200 text-gray-500 font-bold text-sm hover:bg-gray-50"
        @click="handleSignOut"
      >
        登出
      </button>
      <p class="text-xs leading-relaxed text-gray-400">登出後，這台裝置只會留下本機行程；雲端行程不會被刪除，下次登入會再下載。</p>

      <div class="pt-4 mt-2 border-t border-gray-100 space-y-2">
        <label v-if="sharedCount" class="flex items-start gap-3 rounded-xl bg-gray-50 border border-gray-100 p-3 cursor-pointer">
          <input v-model="eraseShared" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#C2363B]" :disabled="auth.busy" data-test="delete-erase-shared" />
          <span class="text-sm text-jp-dark">刪除帳號時，也刪掉我在旅伴的 {{ sharedCount }} 趟行程裡寫的日記、照片、投票、留言和分享的頁面<small class="block text-xs text-gray-500">不勾就留給旅伴看，之後你自己刪不到。</small></span>
        </label>
        <button
          type="button"
          class="w-full py-3 rounded-xl border border-[#C2363B]/40 text-[#C2363B] font-bold text-sm hover:bg-[#C2363B]/5 disabled:opacity-50"
          :disabled="auth.busy"
          data-test="delete-account"
          data-setting="delete-account"
          @click="handleDeleteAccount"
        >
          {{ auth.busy ? '正在刪除帳號與雲端行程…' : '刪除帳號' }}
        </button>
        <p class="text-xs leading-relaxed text-gray-400">會刪除你建立的所有雲端行程、AI 開通紀錄、提醒和這個帳號，所有裝置都看不到，且無法復原。旅伴行程裡大家共用的行程、花費、清單和你的旅伴名字會留著。這台裝置上「只在這台裝置」的行程會保留。</p>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from '../LoginTerms.vue'
import { computed, inject, ref } from 'vue'
import { withWait } from '../../composables/useWait'
import { useAuthStore } from '../../stores/auth'
import { useTripListStore } from '../../stores/tripList'
import { trashTrip, TRASH_DAYS } from '../../services/trash'
import { cloudListState, localOnlyTrips, syncState, uploadLocalTrip, watchCloudTrips } from '../../services/cloudSync'
import { useTripStore } from '../../stores/trip'
import { SETTINGS_DIALOG_KEY } from './dialog'

const emit = defineEmits<{ openPay: [] }>()
const auth = useAuthStore()
const tripList = useTripListStore()
const dialog = inject(SETTINGS_DIALOG_KEY, null)
const uploading = ref(false)

const activeIsCloud = computed(() => !!tripList.activeTrip?.cloud)
const localCount = computed(() => {
  void tripList.trips.map(t => t.updatedAt)
  return localOnlyTrips().length
})
const cloudTrips = computed(() => tripList.trips.filter(t => t.cloud))
/** 旅伴分享給我的：刪除帳號時，我在裡面寫的東西要不要一起刪 */
const sharedCount = computed(() => cloudTrips.value.filter(t => t.role !== 'owner').length)
const eraseShared = ref(true)
const tripStore = useTripStore()
const refreshing = ref(false)

const refresh = async () => {
  refreshing.value = true
  try {
    await watchCloudTrips()
  } catch {
    // 錯誤訊息顯示在 cloudListState.error
  } finally {
    refreshing.value = false
  }
}

const confirmDeleteCloud = (id: string, title: string) => {
  const run = async () => {
    try {
      await withWait('正在刪除行程', () => trashTrip(id))
    } catch (e: any) {
      dialog?.openAlert('刪除失敗：' + (e?.message || e))
    }
  }
  if (dialog) {
    dialog.open('刪除行程', `「${title}」會移到「我的行程」的回收桶，你的其他裝置和旅伴都會看不到。${TRASH_DAYS} 天內可以還原，之後會永久刪除。`, () => { void run() })
  }
}

const openTrip = (id: string) => {
  if (id === tripList.activeTripId) return
  tripList.setActiveTrip(id)
  tripStore.loadData(id)
}

const status = computed(() => {
  if (!activeIsCloud.value) return { label: '只存在這台裝置', dot: 'bg-gray-400' }
  switch (syncState.status) {
    case 'loading': return { label: '正在從雲端讀取…', dot: 'bg-jp-mustard' }
    case 'syncing': return { label: '同步中…', dot: 'bg-jp-mustard' }
    case 'offline': return { label: '離線中，連上網路後自動上傳', dot: 'bg-gray-400' }
    case 'error': return { label: '同步發生問題', dot: 'bg-jp-red' }
    case 'synced': return { label: '已同步', dot: 'bg-[#8FA177]' }
    default: return { label: '雲端行程', dot: 'bg-[#8FA177]' }
  }
})

const uploadActive = async () => {
  if (!tripList.activeTrip) return
  uploading.value = true
  try {
    const id = tripList.activeTrip.id
    await withWait('正在上傳行程', () => uploadLocalTrip(id))
  } catch (e: any) {
    dialog?.openAlert('上傳失敗：' + (e?.message || e))
  } finally {
    uploading.value = false
  }
}

const handleDeleteAccount = async () => {
  const run = async () => {
    const ok = await withWait('正在刪除帳號', () => auth.deleteAccount(eraseShared.value), '雲端上的行程會一起刪除')
    if (ok) dialog?.openAlert('帳號和你建立的雲端行程都已刪除，已自動登出。這台裝置上「只在這台裝置」的行程還在。')
    else if (auth.error) dialog?.openAlert(auth.error)
  }
  const count = cloudTrips.value.filter(t => t.role === 'owner').length
  let msg = `確定要刪除帳號嗎？你建立的 ${count} 個雲端行程會一起刪除，所有裝置都會消失；你的旅行手札和印章也會刪掉，且無法復原。`
  if (sharedCount.value) msg += eraseShared.value
    ? '\n\n你在旅伴的行程裡寫的日記、照片、投票、留言和分享的頁面也會刪掉。大家共用的行程和花費會留著。'
    : '\n\n你在旅伴的行程裡寫的日記、照片、投票、留言會留給旅伴，之後你自己刪不到。'
  if (await auth.needsReauthForDelete()) {
    msg += `\n\n為了確認是你本人，按「確定」後會開啟 Google 帳號視窗，請選擇目前登入的帳號（${auth.user?.name || ''}）。這不是重新登入，選完就會開始刪除。`
  }
  if (dialog) dialog.open('刪除帳號', msg, () => { void run() })
}

const handleSignOut = () => {
  if (dialog) {
    dialog.open('登出', '確定要登出嗎？這台裝置上的雲端行程快取會被清除。', () => auth.signOut())
  } else {
    void auth.signOut()
  }
}
</script>
