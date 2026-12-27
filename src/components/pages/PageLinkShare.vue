<template>
  <!-- 用連結把這一頁給不在同一趟的朋友 -->
  <section v-if="auth.user && page.cur" data-test="page-link">
    <h4 class="mb-1 text-sm font-bold text-jp-dark">用連結給朋友</h4>
    <p class="mb-2 text-xs leading-relaxed text-[#6E695F]">{{ text }}</p>
    <div v-if="hits.length" class="mb-2 rounded-xl bg-[#FFF4D2] p-3 text-sm" role="alert" data-test="page-link-private">
      <p class="font-bold">裡面好像有個人資料</p>
      <ul class="mt-1 space-y-1"><li v-for="g in groups" :key="g.kind"><span class="text-[#6E695F]">{{ g.kind }}：</span>{{ g.texts.join('、') }}</li></ul>
      <button type="button" class="mt-2 h-11 w-full rounded-xl bg-white font-bold" data-test="page-link-fix" @click="copyFix">複製，貼給 Claude 拿掉</button>
      <textarea v-if="manual" :value="manual" readonly rows="4" class="mt-2 w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-xs" aria-label="要貼給 Claude 的說明" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
      <label class="mt-2 flex min-h-11 items-center gap-3"><input v-model="sure" type="checkbox" class="h-5 w-5 shrink-0 accent-[#2E2C29]" data-test="page-link-sure" />我看過了，給朋友看到沒關係</label>
    </div>
    <div class="flex gap-2">
      <button v-if="link && !newer" type="button" class="h-11 flex-1 rounded-xl bg-[#2E2C29] text-sm font-bold text-white" data-test="page-link-send" @click="send(link)">{{ canSend ? '傳給朋友' : '複製連結' }}</button>
      <button v-else type="button" class="h-11 flex-1 rounded-xl bg-[#2E2C29] text-sm font-bold text-white disabled:opacity-50" :disabled="busy || (!!hits.length && !sure)" data-test="page-link-make" @click="make">{{ newer ? '用新版做新的連結' : '做一個連結' }}</button>
      <button v-if="link" type="button" class="h-11 flex-1 rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold disabled:opacity-50" :disabled="busy" data-test="page-link-stop" @click="run(() => stopLink(link!), '連結失效了，已經拿到的朋友留著自己那份')">讓連結失效</button>
    </div>
    <input v-if="link && !newer" :value="linkUrl(link.code)" readonly class="mt-2 h-11 w-full rounded-xl border border-[#E6DDC8] bg-white px-3 text-xs" aria-label="給朋友的連結" data-test="page-link-url" @focus="($event.target as HTMLInputElement).select()" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { checkPage, createLink, hoursLeft, LINK_HOURS, linkOf, linkUrl, stopLink, type PageLink } from '../../services/pageLinks'
import { pageCode, type MyPage } from '../../services/myPages'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { removePrivateWish, type PrivateHit } from '../../utils/pagePrivacy'
import { editPagePrompt } from '../../../shared/pageSpec'

const props = defineProps<{ page: MyPage }>()
const auth = useAuthStore(), notify = useNotificationStore()
const busy = ref(false), sure = ref(false), manual = ref(''), hits = ref<PrivateHit[]>([])
const canSend = typeof navigator.share === 'function'
const link = computed(() => linkOf(props.page.id))
const newer = computed(() => !!link.value && link.value.hash !== props.page.cur?.hash)
const groups = computed(() => [...new Set(hits.value.map(h => h.kind))].map(kind => ({ kind, texts: hits.value.filter(h => h.kind === kind).map(h => h.text) })))
const text = computed(() => newer.value ? '朋友拿到的還是之前那版。做新的連結後，舊的就不能用了。'
  : link.value ? `連結還有 ${hoursLeft(link.value)} 小時。拿到連結的人登入後就能拿一份，不要貼在公開的地方。`
  : `不在同一趟的朋友也能用。連結 ${LINK_HOURS} 小時失效，每人一份，你記的東西不會給出去。朋友會看到是「${auth.user?.name || ''}」分享的。`)
// 換了版本就要重新檢查
watch(() => props.page.cur?.hash, () => { hits.value = []; sure.value = false; manual.value = '' })

async function run(fn: () => Promise<unknown>, done = '') {
  busy.value = true
  try { await fn(); if (done) notify.add(done, 'success', 3500) } catch (e) { notify.add((e as Error).message, 'error', 4500) } finally { busy.value = false }
}
const make = () => run(async () => {
  if (!sure.value) {
    hits.value = await checkPage(props.page)
    if (hits.value.length) return
  }
  await createLink(props.page)
  hits.value = []
  sure.value = false
  notify.add(`連結做好了，${LINK_HOURS} 小時內有效`, 'success', 3500)
})
async function copy(value: string, done: string) {
  try { await navigator.clipboard.writeText(value); notify.add(done, 'success', 3500); return true } catch { return false }
}
async function send(l: PageLink) {
  const url = linkUrl(l.code)
  if (canSend) {
    try { await navigator.share({ title: l.name, text: `給你用我在 Easy Trip 的頁面「${l.name}」，${hoursLeft(l)} 小時內有效`, url }); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
  }
  if (!await copy(url, '連結複製好了')) notify.add('不能自動複製，請點下面的連結全選後複製', 'info', 5000)
}
async function copyFix() {
  const prompt = editPagePrompt(removePrivateWish(hits.value), await pageCode(props.page.id, props.page.cur!.hash))
  manual.value = await copy(prompt, '複製好了，貼到 Claude 送出就可以') ? '' : prompt
}
</script>
