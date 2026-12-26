<template>
  <!-- 我的頁面：請 Claude 做的小網頁。清單在這裡，?make=1 是做新的、?make=<id> 是改那一頁 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="pages-view">
    <div class="mx-auto max-w-[720px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))]">
      <header class="mb-4 flex items-center gap-2">
        <RouterLink v-if="making" to="/pages" class="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label="回我的頁面" data-test="pages-back"><font-awesome-icon icon="fa-solid fa-chevron-left" /></RouterLink>
        <h1 class="min-w-0 flex-1 text-2xl font-black">{{ !making ? '我的頁面' : editing ? `改「${editing.name}」` : '做一頁新的' }}</h1>
        <span v-if="!making && myPages.length" class="shrink-0 text-sm tabular-nums text-[#6E695F]">{{ myPages.length }} / {{ PAGE_LIMITS.pages }}</span>
      </header>

      <PageMake v-if="making" :key="editing?.id" :page="editing" />
      <template v-else>
        <p class="mb-4 text-sm leading-relaxed text-[#6E695F]">用一句話請 Claude 做一頁自己要的工具，例如踩點集章、藥妝比價。你看過、同意它能看什麼，才會出現在選單。只有你自己看得到。</p>
        <RouterLink :to="{ path: '/pages', query: { make: '1' } }" class="mb-4 flex h-12 items-center justify-center rounded-xl bg-[#E6B422] font-bold text-[#2E2C29]" :class="full ? 'pointer-events-none opacity-50' : ''" :aria-disabled="full" data-test="pages-new"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1.5" />做一頁新的</RouterLink>
        <p v-if="full" class="-mt-2 mb-4 text-xs text-[#6E695F]">最多 {{ PAGE_LIMITS.pages }} 頁，先刪掉不用的。</p>
        <p v-if="pagesState.error" class="mb-4 rounded-xl bg-[#F8E3DE] p-3 text-sm" role="alert">{{ pagesState.error }}</p>
        <p v-else-if="pagesState.backup === 'wait'" class="mb-4 text-xs text-[#6E695F]">還沒同步到你的帳號，先存在這台裝置，連上網路後會再試。</p>
        <div class="space-y-3"><PageCard v-for="p in myPages" :key="p.id" :page="p" @ask="dialog.open" /></div>
      </template>
    </div>
    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" type="danger" @confirm="dialog.confirm" @close="dialog.close" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ConfirmModal from '../components/ConfirmModal.vue'
import PageCard from '../components/pages/PageCard.vue'
import PageMake from '../components/pages/PageMake.vue'
import { useConfirmModal } from '../composables/useConfirmModal'
import { myPages, pageOf, pagesState, syncPages } from '../services/myPages'
import { PAGE_LIMITS } from '../../shared/pageSpec'

const route = useRoute()
const dialog = useConfirmModal()
const making = computed(() => !!route.query.make)
const editing = computed(() => pageOf(String(route.query.make || '')))
const full = computed(() => myPages.value.length >= PAGE_LIMITS.pages)
void syncPages()
</script>
