<template>
  <!-- 看草稿：用範例資料預覽，勾好它能看什麼才啟用 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="page-draft">
    <div class="mx-auto max-w-[1180px] px-4 pt-[max(12px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))]">
      <header class="mb-3 flex items-center gap-2">
        <RouterLink to="/pages" class="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label="回我的頁面"><font-awesome-icon icon="fa-solid fa-chevron-left" /></RouterLink>
        <h1 class="min-w-0 flex-1 truncate text-xl font-black">{{ page?.cur ? '看看新版本' : '預覽' }}</h1>
        <div class="hidden rounded-xl bg-[#F3ECDA] p-1 lg:flex" role="group" aria-label="預覽寬度">
          <button v-for="w in WIDTHS" :key="w.id" type="button" class="h-9 rounded-lg px-3 text-sm font-bold" :class="width === w.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="width === w.id" @click="width = w.id">{{ w.name }}</button>
        </div>
      </header>

      <div v-if="!page?.draft" class="py-16 text-center text-sm text-[#6E695F]" data-test="page-no-draft">
        <p v-if="looking">正在找這份草稿…</p>
        <template v-else>
          <p>這台裝置沒有這份草稿。可能已經啟用或刪掉了。</p>
          <template v-if="!auth.user && auth.configured">
            <p class="mt-1">Claude 做的頁面放在你的帳號裡，要先登入。</p>
            <button type="button" class="mt-3 h-11 rounded-xl bg-[#2E2C29] px-4 font-bold text-white disabled:opacity-50" :disabled="auth.busy" data-test="page-login" @click="auth.signInWithGoogle()">用 Google 登入</button>
            <LoginTerms class="mt-2" />
          </template>
          <p v-else-if="pagesState.backup === 'wait'" class="mt-1">現在連不上你的帳號，等一下再打開看看。</p>
        </template>
      </div>
      <div v-else class="grid gap-5 lg:items-start" :class="width === 'wide' ? '' : 'lg:grid-cols-[430px_minmax(0,1fr)]'">
        <div>
          <div v-if="html && stuck" class="flex h-[40dvh] flex-col items-center justify-center rounded-2xl bg-[#FAF7EF] px-6 text-center ring-1 ring-[#E6DDC8]" data-test="page-draft-stuck">
            <p class="font-bold">上次預覽時沒有正常關閉</p>
            <p class="mt-1 text-sm text-[#6E695F]">可能是頁面卡住了。可以請 Claude 檢查有沒有停不下來的程式。</p>
            <button type="button" class="mt-3 h-11 rounded-xl bg-[#2E2C29] px-4 text-sm font-bold text-white" @click="stuck = false">再預覽一次</button>
          </div>
          <PageBox v-else-if="html" :key="`${page.draft.hash}|${allow.join()}`" class="h-[62dvh] rounded-2xl ring-1 ring-[#E6DDC8] lg:h-[74dvh]" :html="html" :stored="null" :answer="answer" @error="t => { if (!errors.includes(t) && errors.length < 5) errors.push(t) }" />
          <p class="mt-1.5 text-center text-xs text-[#6E695F]">預覽用的是範例行程，不是你的資料。</p>
        </div>

        <div class="space-y-5">
          <p v-if="page.draft.source === 'share'" class="rounded-2xl bg-[#E9F0F5] p-3 text-sm leading-relaxed" data-test="page-from">{{ page.from?.by || (friend ? '朋友' : '旅伴') }} 分享的，沒有人審過。{{ friend ? '不認識的人做的，不要勾旅伴名字和花費。' : '' }}{{ page.draft.together && page.from?.room ? '這一頁是一起記的：在那一趟裡，你記的東西旅伴都看得到，也改得到。它看不到你的圖鑑和「到了」紀錄。' : '啟用後是你自己的一份，記的東西只有你看得到。' }}</p>
          <p v-if="page.joined && !page.draft.together" class="rounded-2xl bg-[#FFF4D2] p-3 text-sm leading-relaxed" data-test="page-not-together">這一版不能一起記。換了以後，你會變成自己記自己的，旅伴不受影響。</p>
          <section v-if="notes.length" class="rounded-2xl bg-[#FFF4D2] p-3 text-sm" data-test="page-warnings">
            <h2 class="font-bold">有些地方可能不會動</h2>
            <ul class="mt-1 list-disc space-y-1 pl-5"><li v-for="w in notes" :key="w">{{ w }}</li></ul>
            <div class="mt-2 flex flex-wrap gap-2">
              <button type="button" class="h-11 rounded-xl bg-white px-4 font-bold" data-test="page-copy-warnings" @click="copyNotes">複製，貼給 Claude 改</button>
              <RouterLink :to="fixTo" class="flex h-11 items-center rounded-xl bg-[#2E2C29] px-4 font-bold text-white" data-test="page-paste-fixed">貼上改好的</RouterLink>
            </div>
          </section>
          <section>
            <h2 class="mb-2 font-bold">它可以看什麼</h2>
            <PageConsent v-model="allow" :needs="page.draft.needs" :fresh="page.cur ? fresh : undefined" />
          </section>
          <PageLook v-model="look" />
          <section v-if="!page.cur">
            <h2 class="mb-2 text-xs font-bold text-[#6E695F]">放在哪裡</h2>
            <div class="grid grid-cols-2 gap-2">
              <button v-for="p in PLACES" :key="p.id" type="button" class="h-11 rounded-xl border text-sm font-bold" :class="place === p.id ? 'border-[#2E2C29] bg-[#2E2C29] text-white' : 'border-[#E6DDC8] bg-white text-[#6E695F]'" :aria-pressed="place === p.id" :data-test="`page-place-${p.id}`" @click="place = p.id">{{ p.name }}</button>
            </div>
            <p v-if="place === 'bar' && pushed" class="mt-1 text-xs text-[#6E695F]">手機選單列只放 {{ BAR_SIZE.phone }} 個，「{{ pushed }}」會改從「更多」打開。</p>
          </section>
          <div class="space-y-2">
            <button type="button" class="h-12 w-full rounded-xl bg-[#E6B422] font-bold text-[#2E2C29] disabled:opacity-50" :disabled="!html || !look.name.trim() || busy" data-test="page-enable" @click="enable">{{ page.cur ? '換成新版' : '啟用' }}</button>
            <RouterLink :to="fixTo" class="flex h-11 w-full items-center justify-center rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold" data-test="page-change">修改這一頁</RouterLink>
            <button type="button" class="h-11 w-full rounded-xl text-sm font-bold text-[#6E695F]" data-test="page-drop" @click="drop">{{ page.cur ? '不要，繼續用現在的' : '不要這一頁' }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from '../components/LoginTerms.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageBox from '../components/pages/PageBox.vue'
import PageConsent from '../components/pages/PageConsent.vue'
import PageLook from '../components/pages/PageLook.vue'
import { BAR_SIZE } from '../data/menuItems'
import { menuPrefs, saveMenu } from '../services/menu'
import { dropDraft, enableDraft, LINK_TRIP, markClosed, markOpen, pageCode, pageOf, pagesState, syncPages, wasStuck } from '../services/myPages'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { barSlot, menuEntries, moveTo } from '../utils/menuPrefs'
import { PAGE_DATA, pageSample, pageWarnings, type PageDataId } from '../../shared/pageSpec'

const WIDTHS = [{ id: 'phone', name: '手機' }, { id: 'wide', name: '電腦' }] as const
const PLACES = [{ id: 'bar', name: '選單列' }, { id: 'more', name: '更多' }] as const
const route = useRoute(), router = useRouter(), notify = useNotificationStore(), auth = useAuthStore()
const id = computed(() => String(route.params.id || ''))
const page = computed(() => pageOf(id.value))
const friend = computed(() => page.value?.from?.trip === LINK_TRIP)
/** 草稿不滿意：回去寫想改什麼，或貼上改好的，會換掉這份草稿 */
const fixTo = computed(() => ({ path: '/pages', query: { make: id.value } }))
const width = ref<'phone' | 'wide'>('phone'), place = ref<'bar' | 'more'>('more')
const html = ref(''), stuck = ref(wasStuck(`${String(route.params.id || '')}:draft`)), busy = ref(false), errors = ref<string[]>([])
const allow = ref<PageDataId[]>([])
const look = ref({ name: '', icon: '', color: '' })
/** 從 Claude 給的連結打開時，草稿還在帳號裡，要先拿回來 */
const synced = ref(false)
watch(() => auth.ready && (auth.user?.uid || 'none'), async who => {
  if (!who) return
  synced.value = false
  await syncPages()
  synced.value = true
}, { immediate: true })
const looking = computed(() => !pagesState.loaded || !auth.ready || !synced.value || pagesState.backup === 'busy')
/** 這一版才開始要的資料 */
const fresh = computed(() => page.value?.draft?.needs.filter(k => !page.value!.cur?.needs.includes(k)) || [])

/** 畫面上這份草稿的指紋 */
const seen = ref('')
watch(() => page.value?.draft?.hash, async (hash, before) => {
  const p = page.value
  if (hash && before) notify.add('草稿換成新的一份了，請再看一次', 'info', 4000)
  html.value = ''
  errors.value = []
  if (!hash || !p?.draft) return
  const draft = p.draft
  // 新的一頁：一般資料先勾好，跟人和錢有關的要自己勾。更新：以前同意過的留著，新要的一律自己勾
  allow.value = p.cur ? p.allow.filter(k => draft.needs.includes(k)) : PAGE_DATA.filter(d => d.common && draft.needs.includes(d.id)).map(d => d.id)
  look.value = { name: p.name, icon: p.icon, color: p.color }
  const code = await pageCode(p.id, hash)
  if (page.value?.draft?.hash === hash) { html.value = code; seen.value = hash }
}, { immediate: true })

const sample = pageSample()
function answer(key: PageDataId) {
  if (!allow.value.includes(key)) return null
  if (key !== 'cost' || allow.value.includes('people')) return sample[key]
  return { ...sample.cost, items: sample.cost.items.map(({ payer: _p, split: _s, ...i }) => i) }
}
const notes = computed(() => html.value ? [...pageWarnings(html.value), ...errors.value.map(e => `執行時出錯：${e}`)] : [])
async function copyNotes() {
  const text = `這一頁在 Easy Trip 裡有些地方不會動，請修好後輸出完整的 HTML：\n${notes.value.map(n => `- ${n}`).join('\n')}`
  try { await navigator.clipboard.writeText(text); notify.add('複製好了，貼回原本的對話', 'success', 3000) } catch { notify.add('不能自動複製，請長按文字複製', 'info', 4000) }
}

// 預覽開著時留個記號，正常離開才消掉（見 myPages.ts「上次卡住」）
const showing = computed(() => !!html.value && !stuck.value)
const mark = () => { if (showing.value && !document.hidden) markOpen(`${id.value}:draft`); else if (!stuck.value) markClosed() }
watch(showing, mark, { flush: 'sync' })
const away = () => { if (!stuck.value) markClosed() }
onMounted(() => { document.addEventListener('visibilitychange', mark); window.addEventListener('pagehide', away) })
onBeforeUnmount(() => { document.removeEventListener('visibilitychange', mark); window.removeEventListener('pagehide', away); away() })

const pushed = computed(() => menuEntries(menuPrefs.value).bar[BAR_SIZE.phone - 1]?.label || '')
async function enable() {
  const first = !page.value?.cur, me = id.value
  busy.value = true
  try {
    await enableDraft(me, { ...look.value, allow: allow.value, hash: seen.value })
    if (first) saveMenu(moveTo(menuPrefs.value, me, place.value, place.value === 'bar' ? barSlot(menuEntries(menuPrefs.value).bar, BAR_SIZE.phone) : undefined))
    notify.add(first ? `「${look.value.name}」放進${place.value === 'bar' ? '選單列' : '「更多」'}了` : '換成新版了，舊的還留著', 'success', 3500)
    void router.replace(`/pages/${me}`)
  } catch (e) { notify.add((e as Error).message, 'error', 4000) } finally { busy.value = false }
}
async function drop() {
  try { await dropDraft(id.value); void router.replace('/pages') } catch (e) { notify.add((e as Error).message, 'error', 4000) }
}
</script>
