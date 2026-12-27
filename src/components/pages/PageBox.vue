<template>
  <!-- 頁面在隔離框裡跑；它要什麼都來這裡問，給不給由這裡決定 -->
  <div class="relative overflow-hidden bg-[#FAF7EF]">
    <div ref="host" class="page-host absolute inset-0" data-test="page-host"></div>
    <Teleport to="body">
      <div v-if="asking" class="fixed inset-0 flex items-center justify-center px-4" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="打開外部網站" data-test="page-link">
        <div class="absolute inset-0 bg-black/40" @click="refuse"></div>
        <div class="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
          <h3 class="text-lg font-bold text-jp-dark">這一頁想打開外部網站</h3>
          <p class="mt-2 max-h-40 overflow-y-auto rounded-xl bg-[#F6F1E4] p-3 text-sm break-all text-jp-dark" data-test="page-link-url">{{ asking }}</p>
          <p class="mt-2 text-xs text-[#6E695F]">網址裡可能帶著你的資料。看不懂或不認得就不要開。</p>
          <div class="mt-4 flex gap-2">
            <button type="button" class="flex-1 h-11 rounded-xl border border-[#E6DDC8] font-bold text-jp-dark" @click="refuse">不要開</button>
            <button type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] font-bold text-white" data-test="page-link-go" @click="go">打開</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { mountPage } from '../../services/pageFrame'
import type { TogetherPage } from '../../services/pageTogether'
import { compilePage } from '../../utils/pageCode'
import { byteLength, PAGE_DATA, PAGE_LIMITS, type PageDataId } from '../../../shared/pageSpec'

/** 換頁面、換行程、改了同意的資料時，用 key 整個重開 */
const props = defineProps<{ html: string; answer: (key: PageDataId) => unknown; stored: unknown; /** 一起記：用旅伴共用的那一份 */ live?: TogetherPage }>()
const emit = defineEmits<{ save: [body: string]; error: [text: string] }>()

const host = ref<HTMLElement>()
const asking = ref('')
const { zIndex } = useDynamicZIndex(computed(() => !!asking.value))
let box: ReturnType<typeof mountPage> | undefined
let mine = props.stored ?? null
/** 關掉後馬上又跳、一直跳的，就不再理它，免得人被困在這一頁 */
const ASK_GAP_MS = 2000, MAX_REFUSED = 3
let closedAt = -ASK_GAP_MS, refused = 0

async function reply(op: unknown, arg: unknown, seen: unknown): Promise<unknown> {
  if (op === 'get') return PAGE_DATA.some(d => d.id === arg) ? await props.answer(arg as PageDataId) : null
  if (op === 'load') return mine
  if (op === 'save') {
    let body: string | undefined
    try { body = JSON.stringify(arg) } catch { /* 轉不成文字就當沒存 */ }
    if (body === undefined || byteLength(body) > PAGE_LIMITS.data) return false
    if (props.live) return props.live.save(body, Number(seen) || 0)
    mine = JSON.parse(body)
    emit('save', body)
    return true
  }
  if (op === 'open') {
    try {
      const url = new URL(String(arg))
      if (url.protocol !== 'https:' || url.href.length > 2000 || asking.value || refused >= MAX_REFUSED || performance.now() - closedAt < ASK_GAP_MS) return false
      asking.value = url.href
      return true
    } catch { return false }
  }
  return null
}
async function onMessage(data: unknown) {
  const m = data as { t?: unknown; id?: unknown; op?: unknown; arg?: unknown; seen?: unknown; text?: unknown } | null
  if (!m || typeof m !== 'object') return
  if (m.t === 'page-error') return emit('error', String(m.text).slice(0, 300))
  if (m.t !== 'page-ask' || typeof m.id !== 'number') return
  if (props.live && m.op === 'load') return box?.send({ t: 'page-answer', id: m.id, ...JSON.parse(JSON.stringify(props.live.load())) })
  const value = await Promise.resolve(reply(m.op, m.arg, m.seen)).catch(e => { console.warn('[page] 資料沒拿到', e); return null })
  // 一定要能複製過去；資料是響應式物件時先轉成普通的
  box?.send({ t: 'page-answer', id: m.id, value: JSON.parse(JSON.stringify(value ?? null)) })
}
function close() { asking.value = ''; closedAt = performance.now() }
function refuse() { refused++; close() }
function go() {
  window.open(asking.value, '_blank', 'noopener,noreferrer')
  refused = 0
  close()
}
onMounted(() => {
  props.live?.listen((value, ver) => box?.send({ t: 'page-data', value: JSON.parse(JSON.stringify(value)), ver }))
  if (host.value) box = mountPage(host.value, compilePage(props.html), d => void onMessage(d))
})
onBeforeUnmount(() => box?.destroy())
</script>

<style scoped>
.page-host :deep(iframe) { display: block; width: 100%; height: 100%; border: 0; }
</style>
