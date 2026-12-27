<template>
  <!-- 請 Claude 加一頁：連接過的直接在聊天說；沒連接的複製說明、貼回來 -->
  <section class="lg:col-span-2" data-test="book-ask">
    <h2 class="text-lg font-black">{{ page ? `改「${page.cur!.page.name}」` : '請 Claude 做一頁' }}</h2>
    <p class="text-sm text-[#6E695F]">{{ page ? '說想改哪裡。改好先給你看，按了才會換掉。' : '迷宮、猜謎、尋寶、四格漫畫、點餐小抄都可以。做好先給你看，你按了才會放進書裡。' }}</p>
    <button v-if="!open" type="button" class="tool mt-3" data-test="book-ask-open" @click="open = true">{{ page ? '開始改' : '做一頁新的' }}</button>
    <div v-else class="mt-3 max-w-[680px] grid gap-5">
      <div>
        <textarea v-model="wish" rows="3" class="w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-base outline-none focus:border-[#E6B422]" :placeholder="page ? '例如：題目簡單一點，字大一點' : '例如：第二天在門司港的尋寶，給小孩玩'" aria-label="想要什麼頁" data-test="book-wish"></textarea>
        <div v-if="!page" class="mt-2 flex flex-wrap gap-2"><button v-for="i in IDEAS" :key="i.name" type="button" class="tool" @click="wish = i.wish">{{ i.name }}</button></div>
      </div>
      <div>
        <h3 class="font-bold">連接過 Claude</h3>
        <p class="text-sm text-[#6E695F]">不用複製。在聊天裡說「幫我在 Easy Trip 的口袋書{{ page ? `改「${page.cur!.page.name}」那頁` : '加一頁' }}…」，草稿會自己出現在這裡。<button type="button" class="min-h-9 font-bold text-[#8A6A00]" data-test="book-connect" @click="trip.setSettingsOpen(true, 'services')">去連接</button></p>
      </div>
      <div>
        <h3 class="font-bold">沒有連接</h3>
        <p class="text-sm text-[#6E695F]">複製說明貼到 Claude 或別的聊天 App。會附上這趟每天的站名和時間，不含花費、確認碼和備註。</p>
        <div class="mt-2 flex gap-2">
          <button type="button" class="h-12 flex-1 rounded-xl bg-[#E6B422] font-bold disabled:opacity-50" :disabled="!wish.trim()" data-test="book-copy" @click="copy"><font-awesome-icon icon="fa-solid fa-copy" class="mr-1.5" />複製說明</button>
          <a href="https://claude.ai/new" target="_blank" rel="noopener" class="flex h-12 items-center rounded-xl border border-[#E6DDC8] bg-white px-4 font-bold">打開 Claude</a>
        </div>
        <textarea v-if="manual" :value="manual" readonly rows="4" class="mt-2 w-full rounded-xl border border-[#E6DDC8] bg-white p-3 text-xs" aria-label="要貼給 Claude 的說明" @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
        <textarea v-model="code" rows="4" spellcheck="false" autocapitalize="off" placeholder="把它給的整段程式碼貼在這裡" class="mt-3 w-full rounded-xl border border-[#E6DDC8] bg-white p-3 font-mono text-[16px] outline-none focus:border-[#E6B422]" aria-label="做好的那一頁" data-test="book-code"></textarea>
        <p v-if="error" class="mt-2 text-sm text-[#C2363B]" role="alert" data-test="book-problem">{{ error }} <button type="button" class="min-h-9 font-bold underline underline-offset-2" @click="copyText(`這一頁還不能用，請改好再給我整份 JSON：${error}`)">複製這句給 Claude</button></p>
        <button type="button" class="mt-2 h-12 w-full rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-50" :disabled="!code.trim() || busy" data-test="book-preview" @click="preview">看看這一頁</button>
      </div>
      <button type="button" class="tool justify-self-start" @click="close">先不做了</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { bookPagePrompt } from '../../../shared/bookPage'
import { addBookDraft, type BookPage } from '../../services/bookPages'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { tripBrief } from '../../utils/booklet'

/** page：要改哪一頁；沒給就是做新的 */
const props = defineProps<{ page?: BookPage }>()
const emit = defineEmits<{ added: [id: string]; close: [] }>()
const trip = useTripStore(), notify = useNotificationStore()
const IDEAS = [
  { name: '尋寶', wish: '照每天會去的地方，出 12 個看得到、找得到的東西，做成打勾的尋寶頁。' },
  { name: '迷宮', wish: '畫一個迷宮，從機場走到這趟的飯店，路上經過三個這趟會去的地方。' },
  { name: '猜謎', wish: '出 6 題跟這趟景點有關的猜謎，搭車時可以互相考。' },
  { name: '四格漫畫', wish: '畫四格漫畫的框，前兩格先畫好阿琵出發的樣子，後兩格留給我們自己畫。' },
  { name: '點餐小抄', wish: '照這趟會去的店，做一頁點餐時用得到的當地話，附唸法。' },
]
const open = ref(!!props.page), wish = ref(''), code = ref(''), error = ref(''), manual = ref(''), busy = ref(false)
watch(() => props.page?.id, id => { open.value = !!id; wish.value = code.value = error.value = manual.value = '' })
watch(code, () => { error.value = '' })
const close = () => { open.value = false; emit('close') }

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    manual.value = ''
    notify.add('複製好了，貼到聊天送出就可以', 'success', 3500)
  } catch {
    manual.value = text
    notify.add('不能自動複製，請點下面那格全選後複製', 'info', 5000)
  }
}
const copy = () => copyText(bookPagePrompt(wish.value, tripBrief(trip.title, trip.settings.destination, trip.days), props.page?.cur?.page))
async function preview() {
  busy.value = true
  try {
    const id = await addBookDraft(code.value, trip.id, props.page?.id)
    code.value = wish.value = ''
    emit('added', id)
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
</script>

<style scoped>
.tool { min-height: 44px; padding: 0 16px; border-radius: 22px; background: #F3ECDA; font-size: 15px; font-weight: 700; }
</style>
