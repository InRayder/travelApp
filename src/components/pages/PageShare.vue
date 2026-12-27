<template>
  <!-- 把這一頁分享給目前這趟的旅伴 -->
  <section v-if="share || canShare" data-test="page-share">
    <h4 class="mb-1 text-sm font-bold text-jp-dark">分享給旅伴</h4>
    <p class="mb-2 text-xs leading-relaxed text-[#6E695F]">{{ text }}</p>
    <div class="flex gap-2">
      <button v-if="!share || newer" type="button" class="h-11 flex-1 rounded-xl bg-[#2E2C29] text-sm font-bold text-white disabled:opacity-50" :disabled="busy || !canShare" data-test="page-share-send" @click="run(() => sharePage(page), share ? '旅伴會看到有新版' : `分享給「${trip.title}」的旅伴了`)">{{ share ? '更新給旅伴' : '分享給這趟的旅伴' }}</button>
      <button v-if="share" type="button" class="h-11 flex-1 rounded-xl border border-[#E6DDC8] bg-white text-sm font-bold disabled:opacity-50" :disabled="busy" data-test="page-share-stop" @click="run(() => withdrawShare(share!), '收回了，已經啟用的人留著自己那份')">收回</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { canShare, sharePage, shareOfMine, withdrawShare } from '../../services/pageShares'
import type { MyPage } from '../../services/myPages'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'

const props = defineProps<{ page: MyPage }>()
const notify = useNotificationStore(), trip = useTripStore()
const busy = ref(false)
const share = computed(() => shareOfMine(props.page.id))
const newer = computed(() => !!share.value && share.value.hash !== props.page.cur?.hash)
const text = computed(() => newer.value ? `「${trip.title}」的旅伴拿到的還是之前那版。`
  : share.value ? `已經分享給「${trip.title}」的旅伴。每人一份，各記各的。`
  : `「${trip.title}」的旅伴可以拿來用。每人一份，各記各的，你記的東西不會給出去。`)
async function run(fn: () => Promise<unknown>, done: string) {
  busy.value = true
  try { await fn(); notify.add(done, 'success', 3500) } catch (e) { notify.add((e as Error).message, 'error', 4500) } finally { busy.value = false }
}
</script>
