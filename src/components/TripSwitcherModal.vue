<template>
  <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <!-- Backdrop -->
    <div class="absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity" @click="emit('close')"></div>

    <!-- Modal Content -->
    <div class="bg-white rounded-2xl shadow-xl w-full max-w-sm md:max-w-md relative z-10 overflow-hidden animate-fade-in-up max-h-[80vh] flex flex-col">
      <div class="p-5 pb-3 flex items-center justify-between border-b border-gray-100 shrink-0">
        <h3 class="text-lg font-bold text-gray-800">我的行程</h3>
        <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <!-- Trip List -->
      <div class="overflow-y-auto flex-1 p-3 space-y-2">
        <template v-for="trip in rows" :key="trip.id">
        <button
          v-if="trip.id === firstArchivedId"
          type="button"
          class="w-full h-11 px-1 flex items-center gap-2 text-sm font-bold text-gray-500"
          :aria-expanded="archivedOpen"
          data-test="archived-group"
          @click="archivedOpen = !archivedOpen"
        >
          <font-awesome-icon icon="fa-solid fa-box-archive" class="text-xs" />已封存（{{ archivedTrips.length }}）
          <font-awesome-icon :icon="archivedOpen ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-[10px]" />
        </button>
        <div
          v-if="!trip.archivedAt || archivedOpen"
          class="rounded-xl border p-3 flex items-center gap-3 transition-colors"
          :class="trip.id === tripListStore.activeTripId ? 'border-[#E6B422] bg-jp-mustard/10' : 'border-gray-100 hover:bg-gray-50'"
        >
          <button class="flex-1 text-left min-w-0" @click="handleSwitch(trip.id)">
            <div class="font-bold text-sm text-gray-800 truncate flex items-center gap-2">
              <font-awesome-icon v-if="trip.id === tripListStore.activeTripId" icon="fa-solid fa-check" class="text-jp-mustard text-xs" />
              <span class="truncate">{{ trip.title }}</span>
            </div>
            <div class="text-[11px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 [&>span]:whitespace-nowrap">
              <span
                v-if="authStore.configured"
                class="px-1.5 py-0.5 rounded-full font-bold"
                :class="trip.cloud ? 'bg-[#5B84B1]/15 text-[#2F5785]' : 'bg-gray-100 text-gray-500'"
              >{{ trip.cloud ? '雲端' : trip.offline ? '離線版' : '只在這台裝置' }}</span>
              <span
                v-if="trip.cloud && (trip.memberCount || 1) > 1"
                class="px-1.5 py-0.5 rounded-full font-bold bg-[#8FA177]/20 text-[#4F6234]"
              >{{ trip.role === 'owner' ? `共用 ${trip.memberCount} 人` : '別人分享' }}</span>
              <span
                v-if="trip.example"
                data-test="trip-example"
                class="px-1.5 py-0.5 rounded-full font-bold bg-[#F3E7CA] text-[#7A5B00]"
              >範例</span>
              <span>{{ trip.offline && !trip.cloud ? takenAt(trip) : `最後更新：${formatDate(trip.updatedAt)}` }}</span>
            </div>
          </button>
          <button
            v-if="trip.offline && !trip.cloud"
            @click="refresh(trip.id)"
            :disabled="refreshing === trip.id"
            class="text-gray-400 hover:text-[#5B84B1] w-8 h-8 flex items-center justify-center shrink-0 disabled:opacity-50"
            aria-label="拿最新的離線版"
            title="拿最新的離線版"
            data-test="offline-refresh"
          >
            <font-awesome-icon icon="fa-solid fa-arrows-rotate" :spin="refreshing === trip.id" class="text-sm" />
          </button>
          <button
            v-if="authStore.isSignedIn && !trip.cloud"
            @click="handleUpload(trip.id)"
            :disabled="uploadingId === trip.id"
            class="text-gray-400 hover:text-[#5B84B1] w-8 h-8 flex items-center justify-center shrink-0 disabled:opacity-50"
            aria-label="上傳到雲端"
            title="上傳到雲端"
          >
            <font-awesome-icon :icon="uploadingId === trip.id ? 'fa-solid fa-spinner' : 'fa-solid fa-cloud-arrow-up'" :spin="uploadingId === trip.id" class="text-sm" />
          </button>
          <button
            v-if="authStore.isSignedIn && trip.cloud && trip.role === 'owner'"
            @click="pendingUnsyncId = trip.id"
            :disabled="unsyncingId === trip.id"
            class="text-gray-400 hover:text-[#C2363B] w-8 h-8 flex items-center justify-center shrink-0 disabled:opacity-50"
            aria-label="取消同步"
            title="取消同步，改成只在這台裝置"
            data-test="unsync-trip"
          >
            <font-awesome-icon :icon="unsyncingId === trip.id ? 'fa-solid fa-spinner' : 'fa-solid fa-cloud-arrow-down'" :spin="unsyncingId === trip.id" class="text-sm" />
          </button>
          <button
            v-if="endedIds.has(trip.id)"
            @click="openRecap(trip.id)"
            class="text-gray-400 hover:text-jp-mustard w-8 h-8 flex items-center justify-center shrink-0"
            aria-label="看旅程回顧"
            title="旅程回顧"
            :data-test="`trip-recap-${trip.id}`"
          >
            <font-awesome-icon icon="fa-solid fa-images" class="text-sm" />
          </button>
          <button
            v-if="canArchive(trip) && (trip.archivedAt || endedIds.has(trip.id))"
            @click="openArchive(trip.id)"
            class="text-gray-400 hover:text-jp-mustard w-8 h-8 flex items-center justify-center shrink-0"
            :aria-label="trip.archivedAt ? '解除封存' : '封存行程'"
            :title="trip.archivedAt ? '解除封存' : '封存行程'"
            :data-test="`trip-archive-${trip.id}`"
          >
            <font-awesome-icon :icon="trip.archivedAt ? 'fa-solid fa-box-open' : 'fa-solid fa-box-archive'" class="text-sm" />
          </button>
          <button
            v-if="canDelete(trip)"
            @click="handleDelete(trip.id)"
            class="text-gray-300 hover:text-red-500 w-8 h-8 flex items-center justify-center shrink-0"
            aria-label="刪除行程"
          >
            <font-awesome-icon icon="fa-solid fa-trash-can" class="text-sm" />
          </button>
        </div>
        </template>

        <template v-if="tripListStore.trash.length">
          <button
            type="button"
            class="w-full h-11 px-1 flex items-center gap-2 text-sm font-bold text-gray-500"
            :aria-expanded="trashOpen"
            data-test="trash-group"
            @click="trashOpen = !trashOpen"
          >
            <font-awesome-icon icon="fa-solid fa-trash-can" class="text-xs" />回收桶（{{ tripListStore.trash.length }}）
            <font-awesome-icon :icon="trashOpen ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-[10px]" />
          </button>
          <template v-if="trashOpen">
            <div v-for="t in tripListStore.trash" :key="'trash-' + t.id" class="rounded-xl border border-dashed border-gray-200 p-3 flex items-center gap-2" :data-test="`trash-${t.id}`">
              <div class="flex-1 min-w-0">
                <div class="font-bold text-sm text-gray-600 truncate">{{ t.title }}</div>
                <div class="text-[11px] text-gray-500 mt-0.5">{{ trashDaysLeft(t) }} 天後永久刪除{{ t.cloud && (t.memberCount || 1) > 1 ? `・共用 ${t.memberCount} 人` : '' }}</div>
              </div>
              <button type="button" :disabled="!!trashBusy" class="h-11 px-3 rounded-xl border border-gray-200 text-sm font-bold text-gray-700 shrink-0 disabled:opacity-50" :data-test="`trash-restore-${t.id}`" @click="handleRestore(t)">還原</button>
              <button type="button" :disabled="!!trashBusy" class="w-11 h-11 flex items-center justify-center text-gray-400 hover:text-red-500 shrink-0 disabled:opacity-50" aria-label="永久刪除" title="永久刪除" :data-test="`trash-purge-${t.id}`" @click="pendingPurge = t">
                <font-awesome-icon icon="fa-solid fa-xmark" class="text-sm" />
              </button>
            </div>
          </template>
        </template>
      </div>

      <!-- New Trip -->
      <div class="p-3 border-t border-gray-100 shrink-0 flex gap-2">
        <button
          @click="openPlan"
          class="flex-1 py-3 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center justify-center gap-2"
          data-test="new-trip"
        >
          <font-awesome-icon icon="fa-solid fa-plus" class="text-[#F3D06B]" />
          新增行程
        </button>
        <button
          @click="copy"
          class="flex-1 py-3 rounded-xl border border-gray-200 text-sm font-bold flex items-center justify-center gap-2"
          data-test="copy-trip-open"
        >
          <font-awesome-icon icon="fa-solid fa-copy" />
          複製行程
        </button>
      </div>
    </div>

    <ConfirmModal
      :isOpen="isConfirmOpen"
      title="刪除行程"
      :message="deleteMessage"
      type="danger"
      confirm-text="刪除"
      @close="isConfirmOpen = false"
      @confirm="confirmDelete"
    />

    <ConfirmModal
      :isOpen="!!pendingPurge"
      title="永久刪除"
      :message="`「${pendingPurge?.title}」的行程、記帳、日記和旅行手札都會刪掉，救不回來。確定要永久刪除嗎？`"
      type="danger"
      confirm-text="永久刪除"
      @close="pendingPurge = null"
      @confirm="confirmPurge"
    />

    <ConfirmModal
      :isOpen="!!pendingUnsyncId"
      title="取消同步"
      message="這個行程會改成只存在這台裝置，並從雲端移除。其他裝置和已加入的旅伴都會看不到它，之後可以再上傳。確定要取消同步嗎？"
      confirm-text="取消同步"
      @close="pendingUnsyncId = null"
      @confirm="confirmUnsync"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, defineProps, defineEmits, toRef, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTripStore } from '../stores/trip.ts'
import { useTripListStore, getTripStorageKey } from '../stores/tripList.ts'
import { useRouter } from 'vue-router'
import { tripPhase } from '../utils/today'
import ConfirmModal from './ConfirmModal.vue'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { canArchive, openArchive } from '../services/archive'
import { openCopy } from '../services/copyTrip'
import { refreshOffline, takenAt } from '../services/offlineTrip'
import { unsyncTrip, uploadLocalTrip } from '../services/cloudSync'
import { purgeTrip, restoreTrip, trashDaysLeft, trashTrip, TRASH_DAYS } from '../services/trash'
import type { TrashedTrip } from '../stores/types'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close'])

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const store = useTripStore()
const router = useRouter()
const tripListStore = useTripListStore()
const authStore = useAuthStore()
const notify = useNotificationStore()
const uploadingId = ref<string | null>(null)

const isConfirmOpen = ref(false)
const pendingDeleteId = ref<string | null>(null)

const formatDate = (iso: string) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// 封存的收在最下面，預設折起來；現在開著的那趟如果封存了就展開
const archivedTrips = computed(() => tripListStore.trips.filter(t => t.archivedAt))
const rows = computed(() => [...tripListStore.trips.filter(t => !t.archivedAt), ...archivedTrips.value])
const firstArchivedId = computed(() => archivedTrips.value[0]?.id)
const archivedOpen = ref(false)
watch(() => props.isOpen, open => { if (open) archivedOpen.value = !!tripListStore.activeTrip?.archivedAt }, { immediate: true })

// 已經結束的行程可以直接看回顧（讀這台裝置上存的出發日與天數）
const endedIds = computed(() => {
  const now = new Date()
  const out = new Set<string>()
  for (const t of tripListStore.trips) {
    try {
      const raw = JSON.parse(localStorage.getItem(getTripStorageKey(t.id)) || 'null')
      if (raw && tripPhase(raw.startDate || '', Array.isArray(raw.days) ? raw.days.length : 0, now).phase === 'after') out.add(t.id)
    } catch { /* 讀不到就不顯示 */ }
  }
  return out
})

const openRecap = (id: string) => {
  if (id !== tripListStore.activeTripId) {
    tripListStore.setActiveTrip(id)
    store.loadData(id)
  }
  emit('close')
  router.push('/recap')
}

const handleSwitch = (id: string) => {
  if (id === tripListStore.activeTripId) {
    emit('close')
    return
  }
  tripListStore.setActiveTrip(id)
  store.loadData(id)
  emit('close')
}

/** 一步一步排、貼清單、AI 排、空白行程，都從這一頁開始 */
const openPlan = () => {
  emit('close')
  router.push('/plan')
}

const copy = () => {
  emit('close')
  openCopy()
}

const refreshing = ref('')
const refresh = async (id: string) => {
  refreshing.value = id
  try {
    const got = await refreshOffline(id)
    notify.add(got ? '換成最新的了' : '已經是最新的', 'success')
    if (got) emit('close')
  } catch (e) {
    notify.add((e as Error).message, 'error')
  } finally { refreshing.value = '' }
}

const handleUpload = async (id: string) => {
  uploadingId.value = id
  try {
    await withWait('正在上傳行程', () => uploadLocalTrip(id))
    notify.add('已上傳到雲端', 'success')
  } catch (e: any) {
    notify.add('上傳失敗：' + (e?.message || e), 'error')
  } finally {
    uploadingId.value = null
  }
}

const pendingUnsyncId = ref<string | null>(null)
const unsyncingId = ref<string | null>(null)

const confirmUnsync = async () => {
  const id = pendingUnsyncId.value
  pendingUnsyncId.value = null
  if (!id) return
  unsyncingId.value = id
  try {
    await withWait('正在取消同步', () => unsyncTrip(id))
    notify.add('已取消同步，這個行程現在只在這台裝置', 'success')
  } catch (e: any) {
    notify.add('取消同步失敗：' + (e?.message || e), 'error')
  } finally {
    unsyncingId.value = null
  }
}

const handleDelete = (id: string) => {
  pendingDeleteId.value = id
  isConfirmOpen.value = true
}

const confirmDelete = async () => {
  const id = pendingDeleteId.value
  pendingDeleteId.value = null
  if (!id) return
  try {
    await withWait('正在刪除行程', () => trashTrip(id))
    notify.add(`已移到回收桶，${TRASH_DAYS} 天內可以還原`, 'success')
  } catch (e: any) {
    notify.add('刪除失敗：' + (e?.message || e), 'error')
  }
}

const deleteMessage = computed(() => {
  const trip = tripListStore.trips.find(t => t.id === pendingDeleteId.value)
  const who = !trip?.cloud ? '' : (trip.memberCount || 1) > 1 ? '這是共用行程，所有旅伴和你的其他裝置都會看不到。' : '你的其他裝置也會看不到。'
  return `「${trip?.title || '這趟行程'}」會移到回收桶。${who}${TRASH_DAYS} 天內可以還原，之後會永久刪除。`
})

// 回收桶：每次打開清單都先折起來
const trashOpen = ref(false)
const trashBusy = ref('')
const pendingPurge = ref<TrashedTrip | null>(null)
watch(() => props.isOpen, open => { if (open) trashOpen.value = false })

const handleRestore = async (t: TrashedTrip) => {
  trashBusy.value = t.id
  try {
    await withWait('正在還原行程', () => restoreTrip(t.id))
    notify.add(`「${t.title}」還原了`, 'success')
  } catch (e: any) {
    notify.add('還原失敗：' + (e?.message || e), 'error')
  } finally {
    trashBusy.value = ''
  }
}

const confirmPurge = async () => {
  const t = pendingPurge.value
  pendingPurge.value = null
  if (!t) return
  trashBusy.value = t.id
  try {
    await withWait('正在永久刪除', () => purgeTrip(t.id))
    notify.add('已永久刪除', 'success')
  } catch (e: any) {
    notify.add('刪除失敗：' + (e?.message || e), 'error')
  } finally {
    trashBusy.value = ''
  }
}

const canDelete = (trip: { id: string; cloud?: boolean; role?: string }) => {
  if (trip.cloud) return trip.role === 'owner'
  return tripListStore.trips.length > 1
}
</script>

<style scoped>
.animate-fade-in-up {
  animation: fadeInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
