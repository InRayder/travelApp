<template>
  <!-- 複製行程：選哪一趟、新的出發日，先看日期變成怎樣再建立 -->
  <div v-if="copyDialog.open" class="fixed inset-0 flex items-end justify-center sm:items-center sm:px-4" :style="{ zIndex }" data-test="copy-modal">
    <div class="absolute inset-0 bg-black/30" @click="close"></div>
    <div role="dialog" aria-modal="true" aria-labelledby="copy-title" class="relative flex max-h-[92dvh] w-full flex-col rounded-t-[22px] bg-[#FDFCF6] text-[#2E2C29] sm:max-w-md sm:rounded-[22px]">
      <header class="flex shrink-0 items-center px-5 pt-4">
        <h3 id="copy-title" class="flex-1 text-xl font-black">複製行程</h3>
        <button type="button" class="-mr-2 h-11 w-11" aria-label="關閉" @click="close"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
      </header>
      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-4 pt-1">
        <p v-if="!trips.length && !friend" class="py-8 text-center text-sm text-[#6E695F]" data-test="copy-none">還沒有可以複製的行程。</p>
        <template v-else>
          <p v-if="friend" class="text-sm text-[#6E695F]" data-test="copy-from">「{{ src?.title }}」，{{ friend.by }} 分享的</p>
          <label v-else class="block text-sm font-bold">要複製哪一趟
            <select v-model="tripId" class="field" data-test="copy-trip"><option v-for="t in trips" :key="t.id" :value="t.id">{{ t.title }}</option></select>
          </label>
          <p v-if="missing && !friend" class="-mt-2 text-xs leading-relaxed text-[#6E695F]">有 {{ missing }} 趟在這台裝置還沒打開過，先打開一次才能複製。</p>
          <label class="block text-sm font-bold">新的出發日
            <input v-model="start" type="date" class="field" data-test="copy-start" />
          </label>
          <label class="block text-sm font-bold">名稱
            <input v-model="title" maxlength="60" class="field" data-test="copy-name" />
          </label>
          <section v-if="start" data-test="copy-days">
            <h4 class="mb-1 text-sm font-bold">日期會變成</h4>
            <ol class="divide-y divide-[#EDE6D3] rounded-2xl bg-white px-3 ring-1 ring-[#EDE6D3]">
              <li v-for="(r, i) in rows" :key="i" class="flex min-h-11 gap-3 py-1.5 text-sm" :class="{ 'items-center': !friend }">
                <b class="w-[92px] shrink-0 tabular-nums">{{ r.now }}</b>
                <span class="min-w-0 flex-1 text-[#55504A]" :class="{ truncate: !friend }">{{ r.stops || '還沒排' }}</span>
                <span v-if="r.was" class="shrink-0 text-xs tabular-nums text-[#6E695F]">原本 {{ r.was }}</span>
              </li>
            </ol>
            <p v-if="moved" class="mt-1.5 text-xs leading-relaxed text-[#6E695F]" data-test="copy-weekday">星期和{{ friend ? '朋友那趟' : '上次' }}不一樣，公休日和營業時間要重新看過。</p>
          </section>
          <section>
            <h4 class="mb-1 text-sm font-bold">要帶走什麼</h4>
            <div class="divide-y divide-[#EDE6D3] rounded-2xl bg-white px-3 ring-1 ring-[#EDE6D3]">
              <p class="py-2.5 text-sm"><b>每天的站、交通、備案、票券方案</b><span class="block text-xs text-[#6E695F]">一定會帶走。有班次的會標「要重查時刻」{{ friend ? '。' : '，' }}{{ friend ? '' : '訂過的會變成待訂。備註會照搬。' }}</span></p>
              <label v-if="has.guides" class="flex min-h-12 items-center gap-3 text-sm"><input v-model="guides" type="checkbox" class="box" data-test="copy-guides" /><b>攻略</b></label>
              <label v-if="has.lists" class="flex min-h-12 items-center gap-3 text-sm"><input v-model="lists" type="checkbox" class="box" data-test="copy-lists" /><span><b>清單</b><span class="block text-xs text-[#6E695F]">打過的勾會清空</span></span></label>
            </div>
            <p v-if="friend" class="mt-1.5 text-xs leading-relaxed text-[#6E695F]">內容是朋友排的，時間、票價和營業時間出發前自己再確認一次。</p>
            <p v-else class="mt-1.5 text-xs leading-relaxed text-[#6E695F]">旅伴、花費、日記、「到了」紀錄、確認碼和票券照片都不會帶走。原本那趟不會動。</p>
          </section>
          <label v-if="auth.isSignedIn" class="flex min-h-11 items-center gap-3 text-sm"><input v-model="sync" type="checkbox" class="box" data-test="copy-sync" /><span><b>同步到雲端</b><span class="block text-xs text-[#6E695F]">{{ sync ? '登入同一帳號的其他裝置也看得到' : '只存在這台裝置，之後可以在清單上傳' }}</span></span></label>
        </template>
      </div>
      <footer v-if="trips.length || friend" class="shrink-0 border-t border-[#EDE6D3] px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
        <button type="button" class="h-12 w-full rounded-xl bg-[#E6B422] font-bold disabled:opacity-50" :disabled="!src || !start || !title.trim() || busy" data-test="copy-go" @click="create">建立新行程</button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { withWait } from '../composables/useWait'
import { useDynamicZIndex } from '../composables/useZIndex'
import { uploadLocalTrip } from '../services/cloudSync'
import { canCopy, copyDialog, createCopy, readTrip } from '../services/copyTrip'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useTripListStore } from '../stores/tripList'
import type { TripMeta } from '../stores/types'
import { nextStart, sameWeekday, type CopySource } from '../utils/copyTrip'
import { dayIsoDate, localIsoDate } from '../utils/today'

const list = useTripListStore(), auth = useAuthStore(), notify = useNotificationStore(), router = useRouter()
const { zIndex } = useDynamicZIndex(computed(() => copyDialog.open))
const trips = ref<TripMeta[]>([]), missing = ref(0), tripId = ref(''), src = shallowRef<CopySource | null>(null)
const friend = shallowRef<typeof copyDialog.from>(null), start = ref(''), title = ref(''), guides = ref(true), lists = ref(true), sync = ref(true), busy = ref(false)

watch(() => copyDialog.open, open => {
  if (!open) return
  friend.value = copyDialog.from
  trips.value = list.trips.filter(canCopy)
  missing.value = list.trips.filter(t => t.cloud && !trips.value.includes(t)).length
  guides.value = lists.value = sync.value = true
  tripId.value = ''
  if (friend.value) return fill(friend.value.src)
  tripId.value = [copyDialog.tripId, list.activeTripId, trips.value[0]?.id].find(id => trips.value.some(t => t.id === id)) || ''
}, { immediate: true })
watch(tripId, id => fill(id ? readTrip(id) : null), { flush: 'sync' })
function fill(from: CopySource | null) {
  src.value = from
  if (!src.value) return
  start.value = (friend.value ? sameWeekday : nextStart)(src.value.startDate, localIsoDate(new Date()))
  const example = !friend.value && list.trips.find(t => t.id === tripId.value)?.example
  title.value = friend.value ? src.value.title : (example ? (src.value.title.startsWith('我') ? src.value.title : `我的${src.value.title}`) : `${src.value.title} 再訪`).slice(0, 60)
}
const has = computed(() => ({ guides: !friend.value || !!Object.keys(src.value?.guides || {}).length, lists: !friend.value || !!src.value?.checklists.length }))

const label = (iso: string) => { const d = new Date(`${iso}T00:00:00`); return `${d.getMonth() + 1}/${d.getDate()}（${'日一二三四五六'[d.getDay()]}）` }
const dated = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(src.value?.startDate || ''))
const rows = computed(() => (src.value?.days || []).map((d, i) => ({
  now: label(dayIsoDate(start.value, i)), was: dated.value && !friend.value ? label(dayIsoDate(src.value!.startDate, i)) : '', stops: d.events.map(e => e.title).join('、'),
})))
const moved = computed(() => dated.value && new Date(`${start.value}T00:00:00`).getDay() !== new Date(`${src.value!.startDate}T00:00:00`).getDay())

const close = () => { copyDialog.open = false }
async function create() {
  if (busy.value || !src.value) return
  busy.value = true
  try {
    const name = title.value.trim(), id = createCopy(src.value, { title: name, startDate: start.value, guides: guides.value, lists: lists.value })
    if (auth.isSignedIn && sync.value) {
      try { await withWait('正在建立行程', () => uploadLocalTrip(id), '同步到雲端，好了就能用') } catch (e) {
        console.error(e)
        notify.add('新行程暫時只存在這台裝置，稍後可在行程清單上傳', 'warning')
      }
    }
    close()
    notify.add(friend.value ? `「${name}」建好了，現在是你自己的一趟` : `「${name}」建好了，原本那趟沒有動`, 'success', 3500)
    void router.push('/')
  } catch (e) {
    console.error(e)
    notify.add('沒有複製成功，請再試一次', 'error')
  } finally { busy.value = false }
}
</script>

<style scoped>
.field { display: block; margin-top: 4px; height: 48px; width: 100%; border-radius: 12px; border: 1px solid #E6DDC8; background: #fff; padding: 0 12px; font-size: 16px; font-weight: 400; }
.box { height: 20px; width: 20px; flex-shrink: 0; accent-color: #2E2C29; }
</style>
