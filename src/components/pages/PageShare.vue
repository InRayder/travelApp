<template>
  <!-- 把這一頁分享給目前這趟的旅伴 -->
  <section v-if="share || canShare" data-test="page-share">
    <h4 class="mb-1 text-sm font-bold text-jp-dark">分享給旅伴</h4>
    <template v-if="!share">
      <div class="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#F3ECDA] p-1" role="group" aria-label="怎麼記">
        <button v-for="w in WAYS" :key="w.name" type="button" class="h-11 rounded-lg text-sm font-bold" :class="together === w.together ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="together === w.together" :data-test="w.together ? 'page-share-together' : 'page-share-own'" @click="together = w.together">{{ w.name }}</button>
      </div>
      <template v-if="together && !able">
        <p class="mb-2 text-xs leading-relaxed text-[#6E695F]">這一頁還不能一起記：清單裡要有編號，App 才分得出誰改了哪一筆。複製這段話貼給 Claude 改，再把新版貼回來。</p>
        <button type="button" class="h-11 w-full rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold" data-test="page-share-fix" @click="copyFix">複製，貼給 Claude 改</button>
        <textarea v-if="manual" :value="manual" readonly rows="4" class="mt-2 w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-xs" aria-label="要貼給 Claude 的說明" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
      </template>
    </template>
    <p v-if="share || !together || able" class="mb-2 text-xs leading-relaxed text-[#6E695F]">{{ text }}</p>
    <label v-if="!share && together && able && hasOwn" class="mb-2 flex min-h-12 items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-[#EDE6D3]">
      <input v-model="carry" type="checkbox" class="h-5 w-5 shrink-0 accent-[#2E2C29]" data-test="page-share-carry" />
      <span class="text-sm"><b class="text-jp-dark">把我記過的也放進去</b><span class="block text-xs text-[#6E695F]">會放進這一頁全部的紀錄，包括在別趟記的。</span></span>
    </label>
    <div class="flex gap-2">
      <button v-if="share ? newer : !together || able" type="button" class="h-11 flex-1 rounded-xl bg-[#2E2C29] text-sm font-bold text-white disabled:opacity-50" :disabled="busy || !canShare" data-test="page-share-send" @click="run(() => sharePage(page, { together, carry }), share ? '旅伴會看到有新版' : `分享給「${trip.title}」的旅伴了`)">{{ share ? '更新給旅伴' : '分享給這趟的旅伴' }}</button>
      <button v-if="share" type="button" class="h-11 flex-1 rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold disabled:opacity-50" :disabled="busy" data-test="page-share-stop" @click="run(() => withdrawShare(share!), share.room ? '收回了，每個人留著目前的紀錄' : '收回了，已經啟用的人留著自己那份')">{{ share.room ? '收回，停止一起記' : '收回' }}</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { canShare, sharePage, shareOfMine, withdrawShare } from '../../services/pageShares'
import { pageCode, pageStored, type MyPage } from '../../services/myPages'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { editPagePrompt, TOGETHER_FIX } from '../../../shared/pageSpec'

const WAYS = [{ name: '各記各的', together: false }, { name: '一起記', together: true }]
const props = defineProps<{ page: MyPage }>()
const notify = useNotificationStore(), trip = useTripStore()
const busy = ref(false), together = ref(false), carry = ref(false), manual = ref('')
const able = computed(() => !!props.page.cur?.together)
const hasOwn = computed(() => pageStored(props.page.id) != null)
const share = computed(() => shareOfMine(props.page.id))
const newer = computed(() => !!share.value && share.value.hash !== props.page.cur?.hash)
const text = computed(() => newer.value ? `「${trip.title}」的旅伴拿到的還是之前那版。`
  : share.value ? `已經分享給「${trip.title}」的旅伴。${share.value.room ? '大家記在同一份。' : '每人一份，各記各的。'}`
  : together.value ? `「${trip.title}」的旅伴記在同一份，誰記了大家都看得到，也都能改。`
  : `「${trip.title}」的旅伴可以拿來用。每人一份，各記各的，你記的東西不會給出去。`)
async function run(fn: () => Promise<unknown>, done: string) {
  busy.value = true
  try { await fn(); notify.add(done, 'success', 3500) } catch (e) { notify.add((e as Error).message, 'error', 4500) } finally { busy.value = false }
}
async function copyFix() {
  const prompt = editPagePrompt(TOGETHER_FIX, await pageCode(props.page.id, props.page.cur!.hash))
  try { await navigator.clipboard.writeText(prompt); manual.value = ''; notify.add('複製好了，貼到 Claude 送出就可以', 'success', 3500) } catch { manual.value = prompt; notify.add('不能自動複製，請點下面那格全選後複製', 'info', 5000) }
}
</script>
