<template>
  <!-- 不用登入就能看的公開頁，從外面點網址進來才會到這裡；App 裡的連結用 LegalLink 滑出來 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="legal-view">
    <main class="mx-auto max-w-[720px] px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(48px,env(safe-area-inset-bottom))]">
      <RouterLink to="/" class="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-[#6E695F]" data-test="legal-home">
        <font-awesome-icon icon="fa-solid fa-chevron-left" />打開阿琵出發
      </RouterLink>
      <LegalDoc :page="page" @pick="p => router.replace(`/legal/${p}`)" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LegalDoc from '../components/LegalDoc.vue'
import { LEGAL_PAGES, type LegalPage } from '../data/legal'

const route = useRoute()
const router = useRouter()
const page = computed<LegalPage>(() => LEGAL_PAGES.find(p => p.id === route.params.page)?.id || 'privacy')
</script>
