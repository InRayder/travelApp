<template>
  <div class="flex h-full flex-col bg-[#FAF7EF]" data-test="page-view">
    <!-- 這一條是 App 畫的，頁面蓋不到：看得出這是自己或旅伴做的頁面，不是 Easy Trip 的畫面 -->
    <header class="flex shrink-0 items-center gap-2 border-b border-[#E6DDC8] bg-white px-3 pt-[env(safe-area-inset-top)]">
      <span v-if="page" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm text-[#2E2C29]" :style="{ background: page.color }"><font-awesome-icon :icon="`fa-solid fa-${page.icon}`" /></span>
      <div class="flex h-12 min-w-0 flex-1 items-center gap-2"><h1 class="truncate font-bold text-jp-dark">{{ page?.name || '我的頁面' }}</h1><span class="shrink-0 rounded-full bg-[#F3ECDA] px-2 py-0.5 text-[11px] text-[#6E695F]">{{ sample ? '範例頁面' : joined ? '和旅伴一起記' : shared ? `${own?.from?.trip === LINK_TRIP ? '朋友' : '旅伴'}做的頁面` : '自己做的頁面' }}</span></div>
      <RouterLink to="/pages" class="flex h-11 shrink-0 items-center px-2 text-sm font-bold text-[#8A6A00]" data-test="page-to-list">管理</RouterLink>
    </header>

    <p v-if="page?.draft && ready" class="shrink-0 bg-[#FFF4D2] px-4 py-1.5 text-sm text-jp-dark">有新版本。<RouterLink :to="`/pages/${page.id}/draft`" class="inline-flex min-h-9 items-center font-bold underline">看看新版</RouterLink></p>
    <p v-else-if="update && ready" class="shrink-0 bg-[#FFF4D2] px-4 py-1.5 text-sm text-jp-dark" data-test="page-share-news">{{ sharerName(update) }} 出了新版。<RouterLink to="/pages" class="inline-flex min-h-9 items-center font-bold underline">去看看</RouterLink></p>
    <p v-if="live?.state.wait && offline && ready" class="shrink-0 bg-[#E9F0F5] px-4 py-1.5 text-sm text-jp-dark" data-test="page-wait">沒有網路，先記在這台裝置，連上後會和旅伴的合在一起。</p>
    <PageBox v-if="ready && page" :key="boxKey" class="my-page-frame min-h-0 flex-1" :html="html" :stored="stored" :live="live" :answer="k => answerPage(k, allowed)" @save="keep" @error="onError" />
    <div v-else-if="message" class="flex flex-1 flex-col items-center justify-center px-8 pb-28 text-center" data-test="page-message">
      <p class="font-bold text-jp-dark">{{ message.title }}</p>
      <p class="mt-1 text-sm text-[#6E695F]">{{ message.text }}</p>
      <div class="mt-4 flex gap-2">
        <button v-if="state === 'stuck'" type="button" class="h-11 rounded-xl border border-[#E6DDC8] bg-white px-4 text-sm font-bold" data-test="page-stop" @click="stop">{{ sample ? '先不要' : '先停用' }}</button>
        <button v-if="state === 'stuck'" type="button" class="h-11 rounded-xl bg-[#2E2C29] px-4 text-sm font-bold text-white" data-test="page-retry" @click="start(true)">再打開一次</button>
        <RouterLink v-else to="/pages" class="flex h-11 items-center rounded-xl bg-[#2E2C29] px-4 text-sm font-bold text-white">回我的頁面</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageBox from '../components/pages/PageBox.vue'
import { answerPage } from '../services/pageAnswers'
import { LINK_TRIP, changePage, markClosed, markOpen, pageCode, pageOf, pagesState, pageStored, storePageData, syncPages, wasStuck } from '../services/myPages'
import { examplePages, exampleStored, storeExample } from '../services/examplePages'
import { sharerName, shareUpdate } from '../services/pageShares'
import { openTogether, type TogetherPage } from '../services/pageTogether'
import { useAuthStore } from '../stores/auth'
import { TOGETHER_HIDDEN } from '../../shared/pageSpec'
import { EXAMPLE_PAGES } from '../data/examplePages'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'

const EXAMPLE_IDS = EXAMPLE_PAGES.map(p => p.id)
const SAVE_MS = 4000, SYNC_WAIT_MS = 1500
const route = useRoute(), router = useRouter(), store = useTripStore(), auth = useAuthStore(), notify = useNotificationStore()
const id = computed(() => String(route.params.id || ''))
const sample = computed(() => examplePages.value.find(p => p.id === id.value))
/** 範例頁和自己做的頁面，畫面用得到的部分長得一樣 */
const page = computed(() => sample.value ? { ...sample.value, on: true, draft: null, cur: { hash: 'example' } } : pageOf(id.value))
const own = computed(() => sample.value ? undefined : pageOf(id.value))
const shared = computed(() => own.value?.cur?.source === 'share')
const update = computed(() => own.value && shareUpdate(own.value))
/** 打開的是加入一起記的那一趟：用共用的紀錄，也不給只有本人看得到的資料 */
const joined = computed(() => own.value?.cur?.together && own.value.joined?.trip === store.id ? own.value.joined : undefined)
const allowed = computed(() => (page.value?.allow || []).filter(k => !joined.value || !TOGETHER_HIDDEN.includes(k)))
const live = shallowRef<TogetherPage>()
const offline = ref(!navigator.onLine)
const net = () => { offline.value = !navigator.onLine }
const loaded = computed(() => pagesState.loaded || !!sample.value)
const storedOf = (id: string) => EXAMPLE_IDS.includes(id) ? exampleStored(id) : pageStored(id)
const state = ref<'wait' | 'ready' | 'stuck' | 'broken'>('wait')
const html = ref(''), stored = ref<unknown>(null)
const ready = computed(() => state.value === 'ready' && !!page.value?.on && !!html.value)
/** 換行程、換版本、改了同意的資料就重開 */
const boxKey = computed(() => [id.value, page.value?.cur?.hash, page.value?.allow.join(), store.id, turn.value].join('|'))
const turn = ref(0)
const message = computed(() => state.value === 'stuck' ? { title: '上次這一頁沒有正常關閉', text: '可能是頁面卡住了。可以再試一次，或先停用，再請 Claude 改。' }
  : !loaded.value || (state.value === 'wait' && page.value?.on) ? null
  : !page.value && EXAMPLE_IDS.includes(id.value) ? { title: '這是範例行程的頁面', text: '到「我的頁面」按「拿來用」，自己的行程也能用。' }
  : !page.value ? { title: '找不到這一頁', text: '可能已經刪掉了，或存在別的帳號、別台裝置。' }
  : !page.value.on ? { title: '這一頁還沒啟用', text: '到「我的頁面」啟用後就能打開。' }
  : state.value === 'broken' ? { title: '這一頁的內容不完整', text: '請到「我的頁面」換回以前的版本，或重新貼上。' } : null)

let run = 0
async function start(force = false) {
  const me = id.value, now = ++run
  flush()
  void live.value?.close()
  live.value = undefined
  state.value = 'wait'
  if (!loaded.value) return
  if (!page.value?.on || !page.value.cur) return
  if (!force && wasStuck(me)) { state.value = 'stuck'; return }
  // 別台裝置剛存的先拿回來，免得蓋掉；網路慢就不等
  const example = sample.value
  if (navigator.onLine && !example) await Promise.race([syncPages(), new Promise(r => setTimeout(r, SYNC_WAIT_MS))])
  const cur = page.value?.cur
  if (id.value !== me || !cur) return
  const code = example ? await example.code() : await pageCode(me, cur.hash)
  if (now !== run) return
  const uid = auth.user?.uid
  if (joined.value && !uid) return
  const box = joined.value && await openTogether(uid!, { ...joined.value }, { locked: () => store.isArchived, onProblem: t => notify.add(t, 'info', 4000) })
  if (now !== run) return void box?.close()
  live.value = box
  html.value = code
  stored.value = latest ?? storedOf(me)
  turn.value++
  state.value = code ? 'ready' : 'broken'
}
// ---- 頁面自己存的東西：連續存只寫最後一次 ----
let latest: unknown, pending: { id: string; body: string } | null = null, timer: ReturnType<typeof setTimeout> | undefined
function keep(body: string) {
  if (body === (pending?.body ?? JSON.stringify(latest ?? storedOf(id.value)))) return
  latest = JSON.parse(body)
  pending = { id: id.value, body }
  // 不重新倒數：一直存的頁面也會固定寫一次，又不會每次都寫到雲端
  timer ??= setTimeout(flush, SAVE_MS)
}
function flush() {
  clearTimeout(timer)
  timer = undefined
  const p = pending
  pending = null
  if (p && EXAMPLE_IDS.includes(p.id)) storeExample(p.id, p.body)
  else if (p && pageOf(p.id)) storePageData(p.id, p.body).catch(e => notify.add(`這一頁的紀錄${(e as Error).message}`, 'error', 4000))
}
watch(id, () => { latest = undefined }, { flush: 'sync' })

watch([id, loaded, () => page.value?.cur?.hash, () => page.value?.on, () => joined.value?.room, () => joined.value && auth.user?.uid], () => void start(), { immediate: true })
// 換行程會重開頁面，存的東西也要用最新的
watch(() => [store.id, page.value?.allow.join()], () => { flush(); stored.value = latest ?? storedOf(id.value) })

let told = false
const onError = () => { if (!told) { told = true; notify.add('這一頁有地方出錯了，可以請 Claude 改', 'info', 4000) } }
async function stop() {
  markClosed()
  if (!sample.value) await changePage(id.value, { on: false })
  void router.replace('/pages')
}

// ---- 卡住的記號：畫面開著時留著，離開、切到背景就消掉 ----
const mark = () => { if (ready.value && !document.hidden) markOpen(id.value); else if (state.value !== 'stuck') markClosed() }
const away = () => { flush(); void live.value?.send(); if (state.value !== 'stuck') markClosed() }
const onVisible = () => { if (document.hidden) away(); else mark() }
watch([ready, id], mark, { flush: 'sync' })
onMounted(() => { window.addEventListener('online', net); window.addEventListener('offline', net); document.addEventListener('visibilitychange', onVisible); window.addEventListener('pagehide', away) })
onBeforeUnmount(() => {
  run++
  void live.value?.close()
  window.removeEventListener('online', net)
  window.removeEventListener('offline', net)
  document.removeEventListener('visibilitychange', onVisible)
  window.removeEventListener('pagehide', away)
  away()
})
</script>

<style>
/* 手機和 iPad 直放的選單浮在最下面，不要蓋到頁面 */
.my-page-frame { margin-bottom: calc(76px + env(safe-area-inset-bottom)); }
.layout-tablet-portrait .my-page-frame { margin-bottom: calc(88px + env(safe-area-inset-bottom)); }
.layout-tablet-landscape .my-page-frame { margin-bottom: 0; }
</style>
