<template>
  <div v-if="isOpen" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }">
    <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="close"></div>
    <div
      role="dialog"
      aria-labelledby="cloud-migration-title"
      class="relative z-10 w-full max-w-sm md:max-w-md bg-[#FDFCF6] rounded-3xl shadow-xl overflow-hidden max-h-[85vh] flex flex-col"
    >
      <div class="p-6 pb-3">
        <h3 id="cloud-migration-title" class="text-xl font-black text-jp-dark">這台裝置上有 {{ trips.length }} 個本機行程</h3>
        <p v-if="auth.hasCloudTrips" class="mt-2 text-sm leading-relaxed text-gray-500">你的雲端行程已經下載到這台裝置，可在「我的行程」切換。下面是只存在這台裝置的行程，需要的話勾選上傳；不需要就按「稍後再說」。</p>
        <p v-else class="mt-2 text-sm leading-relaxed text-gray-500">勾選要上傳到雲端的行程。上傳後在其他裝置登入就看得到；沒勾的行程會繼續只留在這台裝置。</p>
      </div>

      <div class="flex-1 overflow-y-auto px-6 space-y-2">
        <button
          v-for="t in trips"
          :key="t.id"
          type="button"
          class="w-full flex items-center gap-3 p-3 rounded-2xl bg-white border-2 text-left transition-colors"
          :class="picked[t.id] ? 'border-[#E6B422]' : 'border-gray-100'"
          :aria-pressed="!!picked[t.id]"
          @click="picked[t.id] = !picked[t.id]"
        >
          <span
            aria-hidden="true"
            class="w-6 h-6 shrink-0 rounded-lg flex items-center justify-center font-black"
            :class="picked[t.id] ? 'bg-jp-mustard text-jp-dark' : 'border-2 border-gray-300'"
          >
            <font-awesome-icon v-if="picked[t.id]" icon="fa-solid fa-check" class="text-xs" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-bold text-jp-dark truncate">{{ t.title }}</span>
            <span class="block text-xs text-gray-400 mt-0.5">最後更新 {{ formatDate(t.updatedAt) }}</span>
          </span>
          <span v-if="results[t.id]" class="text-xs font-bold" :class="results[t.id] === '完成' ? 'text-[#56723C]' : 'text-[#C2363B]'">{{ results[t.id] }}</span>
        </button>
        <div class="rounded-xl bg-[#F3E7CA] px-4 py-3 text-xs leading-relaxed text-jp-dark">上傳前會先在這台裝置留一份備份。AI 金鑰不會上傳；沒改過的範例行程不會列出。</div>
      </div>

      <div class="p-6 pt-4 space-y-2">
        <button
          type="button"
          class="w-full h-12 rounded-2xl bg-jp-mustard text-jp-dark font-black disabled:opacity-50"
          :disabled="busy || pickedCount === 0"
          @click="upload"
        >
          {{ busy ? '上傳中…' : `上傳 ${pickedCount} 個行程` }}
        </button>
        <button type="button" class="w-full h-11 text-sm text-gray-500" :disabled="busy" @click="close">稍後再說</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { localOnlyTrips, uploadLocalTrip } from '../services/cloudSync'
import { useNotificationStore } from '../stores/notification'

const auth = useAuthStore()
const tripList = useTripListStore()
const notify = useNotificationStore()
const isOpen = toRef(auth, 'isMigrationOpen')
const { zIndex } = useDynamicZIndex(isOpen)

// 沒改過的範例行程不列出：每台裝置都有一份，上傳只會在雲端變出好幾份一樣的範例
const trips = computed(() => {
  // 範例判斷存在 localStorage（不是響應式）：讀一下各行程的更新時間，讓內容改過後重新計算
  void tripList.trips.map(t => t.updatedAt)
  return localOnlyTrips()
})
const picked = reactive<Record<string, boolean>>({})
const results = reactive<Record<string, string>>({})
const busy = ref(false)
const pickedCount = computed(() => trips.value.filter(t => picked[t.id]).length)

watch(isOpen, (open) => {
  if (!open) return
  Object.keys(results).forEach(k => delete results[k])
  // 雲端上已經有行程時（例如在別台裝置上傳過），本機行程預設不勾，避免重複上傳
  trips.value.forEach(t => { picked[t.id] = !auth.hasCloudTrips })
}, { immediate: true })

const formatDate = (iso: string) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const close = () => { if (!busy.value) auth.isMigrationOpen = false }

const upload = async () => {
  busy.value = true
  const ids = trips.value.filter(t => picked[t.id]).map(t => t.id)
  let ok = 0
  await withWait(ids.length > 1 ? `正在上傳 ${ids.length} 個行程` : '正在上傳行程', async () => {
    for (const id of ids) {
      try {
        await uploadLocalTrip(id)
        ok++
      } catch (e: any) {
        console.error('上傳失敗', e)
        results[id] = '失敗'
      }
    }
  })
  busy.value = false
  if (ok === ids.length) {
    auth.isMigrationOpen = false
    notify.add(`已上傳 ${ok} 個行程`, 'success')
  }
}
</script>
