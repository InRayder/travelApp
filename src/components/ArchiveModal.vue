<template>
  <!-- 封存／解除封存：先說清楚會怎樣，再列出還沒處理完的帳 -->
  <div v-if="meta" class="fixed inset-0 flex items-end sm:items-center justify-center sm:px-4" :style="{ zIndex }" data-test="archive-modal">
    <div class="absolute inset-0 bg-black/30" @click="close"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="archive-title" class="relative w-full sm:max-w-md max-h-[88dvh] overflow-y-auto bg-[#FDFCF6] text-[#2E2C29] rounded-t-[22px] sm:rounded-[22px] px-5 pt-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
      <h3 id="archive-title" class="text-xl font-black leading-snug break-words">{{ archived ? '解除封存' : '封存' }}「{{ meta.title }}」？</h3>

      <p v-if="archived" class="mt-2 text-[15px] leading-relaxed text-[#55504A]">解除後，{{ shared ? '有權限的人' : '' }}又可以改行程和記帳。改完可以再封存。</p>
      <template v-else>
        <p class="mt-2 text-[15px] leading-relaxed text-[#55504A]">{{ shared ? '你和旅伴都只能看，' : '這趟會變成只能看，' }}不會不小心改到。隨時可以解除。</p>

        <div v-if="check?.unsettled" class="mt-4 rounded-2xl bg-[#FBE9E4] px-4 py-3" data-test="archive-unsettled">
          <p class="text-[15px] font-bold text-[#A33D2B]">還有 {{ check.unsettled }} 筆要轉的錢還沒結算</p>
          <p class="mt-0.5 text-[13px] leading-relaxed">封存後不能按結算，建議先結算再封存。</p>
          <button type="button" class="mt-2 h-11 px-4 rounded-xl bg-white border border-[#E3B9AE] text-sm font-bold" data-test="archive-go-settle" @click="goSettle">先去結算</button>
        </div>
        <div v-if="check?.unpaid.length" class="mt-4 rounded-2xl bg-[#F3E7CA] px-4 py-3" data-test="archive-unpaid">
          <p class="text-[15px] font-bold">還有 {{ check.unpaid.length }} 筆沒標記已轉帳</p>
          <ul class="mt-1 text-sm tabular-nums">
            <li v-for="(t, i) in check.unpaid.slice(0, 5)" :key="i" class="flex gap-2"><span class="flex-1 min-w-0 truncate">{{ check.nameOf(t.from) }} → {{ check.nameOf(t.to) }}</span><span>{{ check.symbol }}{{ Math.round(t.amount).toLocaleString() }}</span></li>
          </ul>
          <p class="mt-1 text-[13px] text-[#55504A]">封存後還是可以標記。</p>
        </div>

        <dl class="mt-4 text-sm leading-relaxed">
          <dt class="font-bold">不能改</dt>
          <dd class="text-[#55504A]">行程、交通、票券、記帳、攻略、投票、留言、清單，也不能邀請新旅伴。從 LINE、Claude 也改不了。</dd>
          <dt class="mt-2 font-bold">照樣能用</dt>
          <dd class="text-[#55504A]">匯出、旅程回顧、手札、印章、日記、補記「到了」、退稅進度、標記已轉帳。</dd>
        </dl>
        <p v-if="shared" class="mt-3 text-[13px] leading-relaxed text-[#6E695F]" data-test="archive-shared">旅伴沒網路時改的東西如果還沒上傳，請他們先連上網路打開 App 一次。沒傳到的會留在他們的手機，解除封存後才會上傳。</p>
      </template>

      <div class="mt-5 flex gap-2.5">
        <button type="button" class="flex-1 h-12 rounded-xl bg-white border border-[#E5DFCE] font-bold" @click="close">取消</button>
        <button type="button" class="flex-1 h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-50" :disabled="busy" data-test="archive-confirm" @click="confirm">{{ archived ? '解除封存' : '封存' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { archiveDialog, canArchive, checkBeforeArchive, setTripArchived } from '../services/archive'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'

const list = useTripListStore()
const store = useTripStore()
const notify = useNotificationStore()
const router = useRouter()

const meta = computed(() => {
  const m = list.trips.find(t => t.id === archiveDialog.tripId)
  return canArchive(m) ? m : undefined
})
const isOpen = computed(() => !!meta.value)
const { zIndex } = useDynamicZIndex(isOpen)
const archived = computed(() => !!meta.value?.archivedAt)
const shared = computed(() => (meta.value?.memberCount || 1) > 1)
const check = computed(() => meta.value && !archived.value ? checkBeforeArchive(meta.value.id) : null)
const busy = ref(false)

const close = () => { archiveDialog.tripId = '' }

function goSettle() {
  const id = meta.value!.id
  if (id !== store.id) {
    list.setActiveTrip(id)
    store.loadData(id)
  }
  close()
  void router.push('/accounting')
}

async function confirm() {
  const { id, title, cloud } = meta.value!, next = !archived.value
  busy.value = true
  try {
    const run = () => setTripArchived(id, next)
    await (cloud ? withWait(next ? '正在封存' : '正在解除封存', run) : run())
    close()
    notify.add(next ? `已封存「${title}」` : `已解除封存「${title}」，可以再改了`, 'success')
  } catch (e: any) {
    console.warn('封存失敗', e)
    notify.add((next ? '封存失敗：' : '解除封存失敗：') + (e?.message || e), 'error')
  } finally {
    busy.value = false
  }
}
</script>
