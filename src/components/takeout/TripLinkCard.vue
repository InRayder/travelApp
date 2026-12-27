<template>
  <!-- 用連結把這趟給朋友，讓他複製成自己的一趟 -->
  <section class="rounded-[20px] border border-[#EEE8D8] bg-white p-4" data-test="trip-link">
    <h2 class="flex items-center gap-2.5 text-lg font-black"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#F6DDD6] text-base text-[#8E3A24]"><font-awesome-icon icon="fa-solid fa-share-nodes" /></span>給朋友照著走</h2>
    <p class="hint">朋友打開連結、登入，選自己的出發日，就變成他的一趟。他改了不會動到你的。想一起編輯同一趟，請用「邀請旅伴」。</p>
    <p v-if="!mine" class="hint" data-test="trip-link-guest">這趟是別人分享給你的，只有擁有者能做連結。</p>
    <template v-else-if="!auth.user">
      <button type="button" class="btn btn-plain" @click="store.setSettingsOpen(true, 'account')">登入後就能做連結</button>
    </template>
    <template v-else-if="link">
      <p class="mt-3 rounded-xl bg-[#FBF8EF] p-3 text-sm" data-test="trip-link-left">連結還有 {{ hoursLeft(link) }} 小時。之後改了行程，朋友拿到的還是做連結那時的內容。</p>
      <button type="button" class="btn btn-main" data-test="trip-link-send" @click="send(link)"><font-awesome-icon icon="fa-solid fa-paper-plane" />{{ canSend ? '傳給朋友' : '複製連結' }}</button>
      <button type="button" class="btn btn-plain" :disabled="busy" data-test="trip-link-stop" @click="stop(link)">讓連結失效</button>
      <input :value="tripLinkUrl(link.code)" readonly class="mt-2 h-11 w-full rounded-xl border border-[#E4DCC6] bg-white px-3 text-xs" aria-label="給朋友的連結" data-test="trip-link-url" @focus="($event.target as HTMLInputElement).select()" />
    </template>
    <template v-else>
      <label v-for="o in OPTIONS" :key="o.id" class="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input v-model="want[o.id]" type="checkbox" class="h-5 w-5 shrink-0 accent-[#E6B422]" :data-test="`trip-link-${o.id}`" /><span><strong>{{ o.name }}</strong><span v-if="o.note" class="block text-xs text-[#6E695F]">{{ o.note }}</span></span></label>
      <details class="mt-2 rounded-xl bg-[#FBF8EF] px-3 text-sm" data-test="trip-link-preview">
        <summary class="flex min-h-11 cursor-pointer items-center font-bold">看會給出去哪些站</summary>
        <ol class="space-y-2 pb-3"><li v-for="(d, i) in content?.days" :key="i"><b>第 {{ i + 1 }} 天</b>　{{ names(d.events) || '沒有站' }}</li><li v-if="content?.backups.length"><b>備案</b>　{{ names(content.backups) }}</li></ol>
      </details>
      <p class="hint">日期、備註、旅伴、花費、確認碼、訂房和票券連結都不會給。站名和地址會給，像自己家這種站，先從行程拿掉。朋友會看到是「{{ auth.user.name }}」分享的。</p>
      <div v-if="hits.length" class="mt-3 rounded-xl bg-[#FFF4D2] p-3 text-sm" role="alert" data-test="trip-link-private">
        <p class="font-bold">裡面好像有個人資料</p>
        <ul class="mt-1 space-y-1"><li v-for="h in hits" :key="h.text"><span class="text-[#6E695F]">{{ h.kind }}：</span>{{ h.text }}</li></ul>
        <p class="mt-1 text-[#6E695F]">可能在站名、攻略或清單裡，改掉再做比較好。</p>
        <label class="mt-1 flex min-h-11 items-center gap-3"><input v-model="sure" type="checkbox" class="h-5 w-5 shrink-0 accent-[#2E2C29]" data-test="trip-link-sure" />我看過了，給朋友看到沒關係</label>
      </div>
      <button type="button" class="btn btn-main" :disabled="busy || !stops || (!!hits.length && !sure)" data-test="trip-link-make" @click="make"><font-awesome-icon icon="fa-solid fa-link" />做一個連結</button>
      <p class="hint">{{ stops ? `${LINK_HOURS} 小時失效，也可以提早收回。拿到連結的人都能用，不要貼在公開的地方。` : '這趟還沒有排任何一站。' }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { hoursLeft, LINK_HOURS } from '../../services/linkShare'
import { checkTrip, createTripLink, loadTripLinks, shareContent, stopTripLink, tripLinkOf, tripLinkUrl, type TripLink } from '../../services/tripLinks'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import type { Event } from '../../stores/types'
import type { PrivateHit } from '../../utils/pagePrivacy'

const OPTIONS = [
  { id: 'guides', name: '攻略', note: '你寫的筆記不會給' },
  { id: 'stays', name: '住宿', note: '朋友會知道你住哪' },
  { id: 'lists', name: '清單', note: '' },
] as const
const store = useTripStore(), list = useTripListStore(), auth = useAuthStore(), notify = useNotificationStore()
const canSend = typeof navigator.share === 'function'
const want = reactive({ guides: true, stays: false, lists: false }), busy = ref(false), sure = ref(false), hits = ref<PrivateHit[]>([])
const mine = computed(() => { const t = list.trips.find(x => x.id === store.id); return !t?.cloud || t.role === 'owner' })
const link = computed(() => tripLinkOf(store.id))
/** 讀手機裡存好的那份，行程改了要跟著變 */
const content = computed(() => { void store.days; void store.title; try { return shareContent(store.id, { ...want }) } catch { return null } })
const stops = computed(() => (content.value?.days || []).reduce((n, d) => n + d.events.length, 0))
const names = (events: Event[]) => events.map(e => e.title).join('、')
watch([() => store.id, want], () => { hits.value = []; sure.value = false })
watch(() => auth.user?.uid, uid => { if (uid) void loadTripLinks() }, { immediate: true })

async function run(fn: () => Promise<unknown>) {
  busy.value = true
  try { await fn() } catch (e) { notify.add((e as Error).message, 'error', 4500) } finally { busy.value = false }
}
const make = () => run(async () => {
  const now = shareContent(store.id, { ...want })
  if (!now) return
  // 勾過「我看過了」之後又改了行程，多出來的要再看一次
  const found = checkTrip(store.id, now), fresh = found.some(h => !hits.value.some(x => x.text === h.text))
  hits.value = found
  if (fresh) sure.value = false
  if (found.length && !sure.value) return
  await createTripLink(store.id, now)
  hits.value = []
  sure.value = false
  notify.add(`連結做好了，${LINK_HOURS} 小時內有效`, 'success', 3500)
})
const stop = (l: TripLink) => run(async () => { await stopTripLink(l); notify.add('連結失效了，已經複製的朋友留著自己那份', 'success', 3500) })
async function send(l: TripLink) {
  const url = tripLinkUrl(l.code)
  if (canSend) {
    try { await navigator.share({ title: l.name, text: `給你參考我在 Easy Trip 的行程「${l.name}」，${hoursLeft(l)} 小時內可以複製成你的`, url }); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
  }
  try { await navigator.clipboard.writeText(url); notify.add('連結複製好了', 'success', 3500) } catch { notify.add('不能自動複製，請點下面的連結全選後複製', 'info', 5000) }
}
</script>

<style scoped>
.hint { margin-top: 8px; font-size: 14px; line-height: 1.6; color: #6E695F; }
.btn { margin-top: 10px; display: flex; min-height: 48px; width: 100%; align-items: center; justify-content: center; gap: 8px; border-radius: 14px; font-size: 15px; font-weight: 800; }
.btn:disabled { opacity: .5; }
.btn-main { background: #E6B422; color: #2E2C29; }
.btn-plain { border: 1px solid #E4DCC6; background: #fff; }
</style>
