<template>
  <!-- 在 LINE 傳給阿琵、還沒處理的；沒有就不出現 -->
  <section v-if="lineState.items.length" class="mt-4 rounded-2xl bg-white border border-[#EEE8D8] p-4" data-test="line-inbox">
    <h2 class="font-black">LINE 傳來的</h2>
    <p class="mt-0.5 text-[13px] text-[#6E695F]">訂單會放進「{{ store.title || '我的行程' }}」，放之前都能再看一次。</p>
    <ul class="mt-2 divide-y divide-[#EEE8D8]">
      <li v-for="i in lineState.items" :key="i.id" class="py-3" data-test="line-item">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-xl bg-[#F3ECD9] text-[#8A6A00] flex items-center justify-center shrink-0"><font-awesome-icon :icon="ICON[i.kind]" /></span>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-bold truncate">{{ i.name || (i.kind === 'link' ? i.text || i.url : '圖片') }}</div>
            <div class="text-xs text-[#6E695F] truncate">{{ dateText(i.at) }}{{ i.seen ? '・看過了' : '' }}{{ i.kind === 'link' && i.text ? `・${i.url}` : '' }}</div>
          </div>
          <button type="button" class="w-11 h-11 -mr-2 rounded-lg text-[#6E695F] shrink-0 disabled:opacity-50" :disabled="!!busy" :aria-label="`移除 ${i.name || i.text || '這一份'}`" data-test="line-remove" @click="run(i, () => removeLineItem(i.id))"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
        </div>
        <div class="mt-2 flex gap-2">
          <button v-if="i.kind !== 'link'" type="button" class="act bg-[#E6B422]" :disabled="!!busy" data-test="line-order" @click="run(i, () => asOrder(i))">{{ busy === i.id ? '讀取中…' : '匯入訂單' }}</button>
          <button v-if="i.kind === 'link' || i.kind === 'image'" type="button" class="act" :class="i.kind === 'link' ? 'bg-[#E6B422]' : 'border border-[#E4DCC6]'" :disabled="!!busy" data-test="line-other" @click="run(i, () => asShare(i))">{{ i.kind === 'link' ? '選要放哪裡' : '放別的地方' }}</button>
        </div>
      </li>
    </ul>
    <p v-if="error" class="text-sm font-bold text-[#A33D2B]" role="alert" data-test="line-inbox-error">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { openOrderImport } from '../composables/useOrderImport'
import { fetchLineFile, lineState, loadLine, markSeen, removeLineItem, type LineItem } from '../services/lineLink'
import { blobToDataUrl, type SharedContent } from '../services/shareInbox'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'

const emit = defineEmits<{ open: [content: SharedContent] }>()
const store = useTripStore()
const auth = useAuthStore()
const busy = ref('')
const error = ref('')
const ICON = { pdf: 'fa-solid fa-file-pdf', ics: 'fa-solid fa-calendar-days', image: 'fa-solid fa-image', link: 'fa-solid fa-link' }
const dateText = (t: number) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

// 從 LINE 點過來時，登入狀態可能還在讀
const load = () => { if (auth.user) void loadLine().catch(e => console.warn('[line] 讀不到傳來的東西', e)) }
onMounted(load)
watch(() => auth.user?.uid, load)

async function run(item: LineItem, job: () => Promise<void>) {
  error.value = ''
  busy.value = item.id
  try {
    await job()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '沒有成功，再試一次'
  } finally {
    busy.value = ''
  }
}
const seen = (i: LineItem) => void markSeen(i).catch(() => {})

async function asOrder(i: LineItem) {
  openOrderImport(await fetchLineFile(i))
  seen(i)
}
async function asShare(i: LineItem) {
  const image = i.kind === 'image' ? await blobToDataUrl(await fetchLineFile(i)) : ''
  seen(i)
  emit('open', { title: '', text: i.text, url: i.url, image })
}
</script>

<style scoped>
.act { flex: 1; min-height: 44px; border-radius: 12px; font-size: 14px; font-weight: 800; }
.act:disabled { opacity: .5; }
</style>
