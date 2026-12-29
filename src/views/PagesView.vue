<template>
  <!-- 我的頁面：請 Claude 做的小網頁。清單在這裡，?make=1 是做新的、?make=<id> 是改那一頁 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="pages-view">
    <div class="mx-auto max-w-[720px] px-4 pt-1 md:pt-[max(16px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))]">
      <header class="mb-4 flex items-center gap-2" :class="making ? '' : 'max-md:hidden'">
        <RouterLink v-if="making" to="/pages" class="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label="回我的頁面" data-test="pages-back"><font-awesome-icon icon="fa-solid fa-chevron-left" /></RouterLink>
        <h1 class="min-w-0 flex-1 text-2xl font-black">{{ !making ? '我的頁面' : editing ? `改「${editing.name}」` : '做一頁新的' }}</h1>
        <ScopeMark kind="me" class="max-md:hidden" />
        <span v-if="!making && myPages.length" class="shrink-0 text-sm tabular-nums text-[#6E695F]">{{ myPages.length }} / {{ PAGE_LIMITS.pages }}</span>
      </header>

      <PageMake v-if="making" :key="editing?.id" :page="editing" />
      <template v-else>
        <p class="mb-4 text-sm leading-relaxed text-[#6E695F]">用一句話請 Claude 做一頁自己要的工具，例如踩點集章、藥妝比價。你看過、同意它能看什麼，才會出現在選單。只有你自己看得到，也可以分享給旅伴和朋友。</p>
        <RouterLink :to="{ path: '/pages', query: { make: '1' } }" class="mb-4 flex h-12 items-center justify-center rounded-xl bg-[#E6B422] font-bold text-[#2E2C29]" :class="full ? 'pointer-events-none opacity-50' : ''" :aria-disabled="full" data-test="pages-new"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1.5" />做一頁新的</RouterLink>
        <p v-if="full" class="-mt-2 mb-4 text-xs text-[#6E695F]">最多 {{ PAGE_LIMITS.pages }} 頁，先刪掉不用的。</p>
        <p v-if="pagesState.error" class="mb-4 rounded-xl bg-[#F8E3DE] p-3 text-sm" role="alert">{{ pagesState.error }}</p>
        <p v-else-if="pagesState.backup === 'wait'" class="mb-4 text-xs text-[#6E695F]">還沒同步到你的帳號，先存在這台裝置，連上網路後會再試。</p>
        <SharedPages @ask="dialog.open" />
        <div class="space-y-3"><PageCard v-for="p in myPages" :key="p.id" :page="p" @ask="dialog.open" /></div>
        <section class="mt-8" data-test="pages-examples">
          <h2 class="font-bold">範例</h2>
          <p class="mb-3 text-sm text-[#6E695F]">按「拿來用」會變成你自己的一頁，用在每一趟，也能請 Claude 改。</p>
          <div v-for="p in EXAMPLE_PAGES" :key="p.id" class="mb-3 flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-[#EDE6D3]">
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg" :style="{ background: p.color }"><font-awesome-icon :icon="`fa-solid fa-${p.icon}`" /></span>
            <div class="min-w-0 flex-1"><h3 class="truncate font-bold">{{ p.name }}</h3><p class="text-xs text-[#6E695F]">{{ p.desc }}</p></div>
            <RouterLink v-if="examplePages.length" :to="`/pages/${p.id}`" class="flex h-11 shrink-0 items-center px-1 text-sm font-bold text-[#8A6A00]" :data-test="`example-open-${p.id}`">打開</RouterLink>
            <button type="button" class="h-11 shrink-0 rounded-xl bg-[#F3ECDA] px-3 text-sm font-bold disabled:opacity-50" :disabled="full" :data-test="`example-take-${p.id}`" @click="take(p)">拿來用</button>
          </div>
        </section>
      </template>
    </div>
    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" type="danger" @confirm="dialog.confirm" @close="dialog.close" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useOwnHeader } from '../composables/usePhone'
import ConfirmModal from '../components/ConfirmModal.vue'
import PageCard from '../components/pages/PageCard.vue'
import SharedPages from '../components/pages/SharedPages.vue'
import PageMake from '../components/pages/PageMake.vue'
import { useConfirmModal } from '../composables/useConfirmModal'
import { EXAMPLE_PAGES, type ExamplePage } from '../data/examplePages'
import { examplePages } from '../services/examplePages'
import { loadLinks } from '../services/pageLinks'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { addDraft, myPages, pageOf, pagesState, syncPages } from '../services/myPages'
import { PAGE_LIMITS } from '../../shared/pageSpec'

const route = useRoute(), router = useRouter(), notify = useNotificationStore()
const dialog = useConfirmModal()
const making = computed(() => !!route.query.make)
// 做頁面時要留返回鍵，用自己的標題
useOwnHeader(making)
const editing = computed(() => pageOf(String(route.query.make || '')))
const full = computed(() => myPages.value.length >= PAGE_LIMITS.pages)
void syncPages()
const auth = useAuthStore()
// 知道哪一頁有連結，刪頁面時才會一起收回
watch(() => auth.user?.uid, uid => { if (uid) void loadLinks() }, { immediate: true })

/** 拿範例來用：跟貼上的一樣，先看過、同意資料才啟用 */
async function take(p: ExamplePage) {
  try { void router.push(`/pages/${await addDraft(await p.code())}/draft`) } catch (e) { notify.add((e as Error).message, 'error', 4000) }
}
</script>
