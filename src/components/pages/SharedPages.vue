<template>
  <!-- 這趟的旅伴分享給我的頁面。拿了先變草稿，看過才啟用 -->
  <section v-if="rows.length" class="mb-5" data-test="shared-pages">
    <h2 class="font-bold">旅伴分享的</h2>
    <p class="mb-3 text-sm text-[#6E695F]">「{{ trip.title }}」的旅伴做的。拿來用會變成你自己的一份，記的東西只有你看得到。</p>
    <div v-for="s in rows" :key="`${s.uid}/${s.id}`" class="mb-3 rounded-2xl bg-white p-3 ring-1 ring-[#EDE6D3]" :data-test="`share-${s.id}`">
      <div class="flex items-center gap-3">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg text-[#2E2C29]" :style="{ background: s.color }"><font-awesome-icon :icon="`fa-solid fa-${s.icon}`" /></span>
        <div class="min-w-0 flex-1">
          <h3 class="truncate font-bold text-jp-dark">{{ s.name }}</h3>
          <p class="line-clamp-2 text-xs text-[#6E695F]">{{ s.note }}</p>
        </div>
        <button v-if="s.act" type="button" class="h-11 shrink-0 rounded-xl px-4 text-sm font-bold disabled:opacity-50" :class="s.act === '打開' ? 'bg-[#F3ECDA] text-[#2E2C29]' : 'bg-[#E6B422] text-[#2E2C29]'" :disabled="!!busy || (!s.mine && full)" data-test="share-take" @click="open(s)">{{ s.act }}</button>
      </div>
      <button v-if="canWithdraw(s)" type="button" class="-mb-1 mt-1 min-h-11 text-sm font-bold text-[#C2363B]" data-test="share-remove" @click="emit('ask', '收回分享', `旅伴就看不到「${s.name}」了。已經啟用的人，會留著自己那一份。`, () => remove(s))">收回，不再分享給這趟</button>
    </div>
    <p v-if="full" class="text-xs text-[#6E695F]">你已經有 {{ PAGE_LIMITS.pages }} 頁了，先刪掉不用的才能再拿。</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { canWithdraw, listedShares, sharerName, takenFrom, takeShare, withdrawShare, type PageShare } from '../../services/pageShares'
import { myPages } from '../../services/myPages'
import { getCloudUser } from '../../services/cloudSync'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { PAGE_LIMITS } from '../../../shared/pageSpec'

const emit = defineEmits<{ ask: [title: string, text: string, yes: () => void] }>()
const router = useRouter(), notify = useNotificationStore(), trip = useTripStore()
const busy = ref('')
const full = computed(() => myPages.value.length >= PAGE_LIMITS.pages)
/** 已經拿了、也沒有新版的，下面自己的頁面就有，不用再列；擁有者要收回，所以都列 */
const rows = computed(() => listedShares.value.map(s => {
  const mine = takenFrom(s), gone = s.uid === getCloudUser()?.uid
  const news = !!mine && mine.from!.hash !== s.hash
  return {
    ...s, mine,
    act: gone ? '' : !mine ? '看看' : news ? '看新版' : mine.draft ? '看草稿' : mine.on ? '打開' : '',
    show: !mine || news || canWithdraw(s),
    note: gone ? '你分享的，原本那一頁已經刪掉了' : news ? `${sharerName(s)} 出了新版` : mine ? `${sharerName(s)} 分享的，你已經拿了` : `${sharerName(s)} 分享的${s.desc ? `。${s.desc}` : ''}`,
  }
}).filter(s => s.show))

async function open(s: PageShare & { act: string }) {
  const mine = takenFrom(s)
  if (mine && s.act !== '看新版') return void router.push(`/pages/${mine.id}${mine.draft ? '/draft' : ''}`)
  busy.value = s.id
  try {
    const id = await takeShare(s), page = myPages.value.find(p => p.id === id)
    void router.push(`/pages/${id}${page?.draft ? '/draft' : ''}`)
  } catch (e) { notify.add((e as Error).message, 'error', 4000) } finally { busy.value = '' }
}
async function remove(s: PageShare) {
  try { await withdrawShare(s); notify.add('收回了', 'success', 3000) } catch (e) { notify.add((e as Error).message, 'error', 4000) }
}
</script>
