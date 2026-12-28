<template>
  <div class="space-y-6" data-test="page-make">
    <section>
      <h2 class="step"><i>1</i>{{ page ? '想改什麼' : '想要什麼頁面' }}</h2>
      <textarea v-model="wish" rows="3" :placeholder="page ? '例如：字再大一點，加一個全部清除的按鈕' : '例如：藥妝比價表，可以記每一家的價格，換算成台幣'" class="w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-base outline-none focus:border-[#E6B422]" aria-label="想要什麼頁面" data-test="page-wish"></textarea>
      <div v-if="!page" class="mt-2 flex flex-wrap gap-2">
        <button v-for="i in IDEAS" :key="i.name" type="button" class="h-10 rounded-full bg-[#F3ECDA] px-3.5 text-sm font-bold text-[#2E2C29]" @click="wish = i.wish">{{ i.name }}</button>
      </div>
    </section>

    <section>
      <h2 class="step"><i>2</i>複製說明，貼給 Claude</h2>
      <p class="mb-2 text-sm text-[#6E695F]">{{ page ? '說明後面會附上這一頁現在的程式碼。在原本那個對話裡直接說也可以，就不用複製。' : '說明後面會附上頁面規格和一份範例行程，不含你的真實資料。' }}</p>
      <p class="mb-2 text-sm text-[#6E695F]" data-test="page-link"><template v-if="link === 'ready'"><b class="text-[#2E2C29]">你已經連接 Claude</b>，直接在聊天裡說想要什麼就好，草稿會自己出現在「我的頁面」，不用做下面的步驟。</template><template v-else>{{ link === 'old' ? '你的 Claude 是以前連的，還不能做頁面。先中斷，再重新連接一次就可以。' : '連接 Claude 之後，在聊天裡說想要什麼就好，不用貼來貼去。' }}<button type="button" class="min-h-9 font-bold text-[#8A6A00]" data-test="page-connect" @click="trip.setSettingsOpen(true, 'services')">{{ link === 'old' ? '去重新連接' : '去連接' }}</button></template></p>
      <div v-if="!page" class="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-[#F3ECDA] p-1" role="group" aria-label="風格">
        <button v-for="s in STYLES" :key="s.name" type="button" class="h-11 rounded-lg text-sm font-bold" :class="free === s.free ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="free === s.free" :data-test="s.free ? 'page-style-free' : 'page-style-app'" @click="free = s.free">{{ s.name }}</button>
      </div>
      <div class="flex gap-2">
        <button type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] font-bold text-[#2E2C29] disabled:opacity-50" :disabled="!wish.trim()" data-test="page-copy" @click="copy"><font-awesome-icon icon="fa-solid fa-copy" class="mr-1.5" />複製說明</button>
        <a href="https://claude.ai/new" target="_blank" rel="noopener" class="flex h-12 items-center rounded-xl border border-[#E6DDC8] bg-white px-4 font-bold text-jp-dark">打開 Claude</a>
      </div>
      <textarea v-if="manual" :value="manual" readonly rows="4" class="mt-2 w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-xs" aria-label="要貼給 Claude 的說明" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
    </section>

    <section>
      <h2 class="step"><i>3</i>把做好的頁面貼回來</h2>
      <p class="mb-2 text-sm text-[#6E695F]">{{ page ? '整段貼上，會先給你預覽。已經請 Claude 改好的，直接從這一步開始。' : '在 Claude 按程式碼右上角的複製，整段貼上就好。' }}</p>
      <textarea v-model="code" rows="5" spellcheck="false" autocapitalize="off" placeholder="<!doctype html>…" class="w-full rounded-xl border border-[#E6DDC8] bg-white p-3 font-mono text-[16px] outline-none focus:border-[#E6B422]" aria-label="做好的頁面" data-test="page-code"></textarea>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" class="h-10 rounded-full bg-[#F3ECDA] px-3.5 text-sm font-bold text-[#2E2C29]" @click="paste"><font-awesome-icon icon="fa-solid fa-paste" class="mr-1.5" />貼上</button>
        <label class="flex h-10 cursor-pointer items-center rounded-full bg-[#F3ECDA] px-3.5 text-sm font-bold text-[#2E2C29] focus-within:ring-2 focus-within:ring-[#E6B422]"><font-awesome-icon icon="fa-solid fa-file-code" class="mr-1.5" />選 HTML 檔<input type="file" accept=".html,.htm,text/html" class="sr-only" @change="pickFile" /></label>
      </div>
      <p v-if="error" class="mt-2 text-sm text-[#C2363B]" role="alert" data-test="page-problem">{{ error }}</p>
      <button type="button" class="mt-3 h-12 w-full rounded-xl bg-[#2E2C29] font-bold text-white disabled:opacity-50" :disabled="!code.trim() || busy" data-test="page-preview" @click="preview">預覽</button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { addDraft, pageCode, type MyPage } from '../../services/myPages'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { useClaudeLink } from '../connector/useClaudeLink'
import { editPagePrompt, newPagePrompt, PAGE_LIMITS } from '../../../shared/pageSpec'

/** page：要修改的那一頁；沒給就是做新的 */
const props = defineProps<{ page?: MyPage }>()
const router = useRouter()
const trip = useTripStore()
const notify = useNotificationStore()
const link = useClaudeLink()

const IDEAS = [
  { name: '踩點集章', wish: '踩點集章卡：把這趟每一站變成一格，去過就蓋章，章的圖案依地點類型不同，集滿有小獎勵。' },
  { name: '每天穿什麼', wish: '每天穿什麼：看每天的天氣，建議穿著和要帶的東西，帶了可以打勾。' },
  { name: '旅費小管家', wish: '旅費小管家：看現在花了多少、還剩多少預算，分類畫成圖，可以切換台幣。' },
  { name: '藥妝比價', wish: '藥妝比價表：可以記每樣東西在哪家店多少錢，自動換算成台幣，標出最便宜的。' },
  { name: '小孩任務卡', wish: '小孩的旅行任務卡：依照每天的行程出 3 個簡單的觀察任務，完成就貼星星。' },
]
const STYLES = [{ name: '和 App 同風格', free: false }, { name: '自由發揮', free: true }]
const free = ref(false)
const wish = ref(''), code = ref(''), error = ref(''), manual = ref(''), busy = ref(false)
watch(code, () => { error.value = '' })

async function copy() {
  let text = newPagePrompt(wish.value, free.value)
  // 有草稿就改草稿，那是最新的
  const now = props.page?.draft || props.page?.cur
  if (props.page && now) text = editPagePrompt(wish.value, await pageCode(props.page.id, now.hash))
  try {
    await navigator.clipboard.writeText(text)
    manual.value = ''
    notify.add('複製好了，貼到 Claude 送出就可以', 'success', 3500)
  } catch {
    manual.value = text
    notify.add('不能自動複製，請點下面那格全選後複製', 'info', 5000)
  }
}
async function paste() {
  try { code.value = await navigator.clipboard.readText() } catch { notify.add('不能自動貼上，請長按上面那格再貼上', 'info', 4000) }
}
async function pickFile(e: Event) {
  const input = e.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > PAGE_LIMITS.bytes * 2) { error.value = `檔案太大了，最多 ${PAGE_LIMITS.bytes / 1024} KB`; return }
  code.value = await file.text()
}
async function preview() {
  busy.value = true
  try {
    const id = await addDraft(code.value, props.page?.id)
    void router.push(`/pages/${id}/draft`)
  } catch (e) {
    error.value = (e as Error).message
  } finally { busy.value = false }
}
</script>

<style scoped>
.step { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-weight: 700; color: #2E2C29; }
.step i { display: inline-flex; width: 24px; height: 24px; align-items: center; justify-content: center; border-radius: 999px; background: #2E2C29; color: #fff; font-size: 13px; font-style: normal; }
</style>
