<template>
  <!-- 不用登入就能看的公開頁：隱私權政策、使用條款、資料來源 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="legal-view">
    <main class="mx-auto max-w-[720px] px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(48px,env(safe-area-inset-bottom))]">
      <RouterLink to="/" class="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-[#6E695F]" data-test="legal-home">
        <font-awesome-icon icon="fa-solid fa-chevron-left" />打開 Easy Trip
      </RouterLink>
      <nav class="mt-1 grid grid-cols-3 gap-1 rounded-2xl bg-[#F3ECD9] p-1" aria-label="隱私與條款">
        <RouterLink
          v-for="p in LEGAL_PAGES"
          :key="p.id"
          :to="`/legal/${p.id}`"
          replace
          class="flex h-11 items-center justify-center rounded-xl text-sm font-bold"
          :class="p.id === page ? 'bg-white text-[#2E2C29] shadow-sm' : 'text-[#5A5348]'"
          :aria-current="p.id === page ? 'page' : undefined"
          :data-test="`legal-tab-${p.id}`"
        >{{ p.label }}</RouterLink>
      </nav>

      <h1 class="mt-6 text-[26px] font-black md:text-[30px]">Easy Trip {{ doc.title }}</h1>
      <p class="mt-1 text-sm text-[#6E695F]">最後更新：{{ LEGAL_UPDATED }}</p>
      <p class="mt-3 leading-relaxed">{{ doc.lead }}</p>

      <section v-for="s in doc.sections" :key="s.title" class="mt-7">
        <h2 class="text-lg font-black">{{ s.title }}</h2>
        <p v-for="t in s.text" :key="t" class="mt-2 leading-relaxed text-[#45413A]">{{ t }}</p>
        <ul v-if="s.list" class="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-[#45413A] marker:text-[#C9A93C]">
          <li v-for="t in s.list" :key="t">{{ t }}</li>
        </ul>
        <ul v-if="s.links" class="mt-2 divide-y divide-[#F1EBDD] rounded-2xl border border-[#EEE8D8] bg-white">
          <li v-for="l in s.links" :key="l.url">
            <a :href="l.url" target="_blank" rel="noopener" class="flex min-h-14 items-center gap-3 px-4 py-2.5">
              <span class="min-w-0 flex-1"><b class="block text-[15px]">{{ l.name }}</b><span class="block text-sm text-[#6E695F]">{{ l.note }}</span></span>
              <font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-xs text-[#8A8478]" />
            </a>
          </li>
        </ul>
      </section>

      <section v-if="page !== 'sources'" class="mt-7">
        <h2 class="text-lg font-black">聯絡 {{ OPERATOR }}</h2>
        <a v-if="CONTACT_EMAIL" :href="`mailto:${CONTACT_EMAIL}`" class="mt-1 inline-flex h-11 items-center font-bold text-[#7A5B00] underline underline-offset-4" data-test="legal-contact">{{ CONTACT_EMAIL }}</a>
        <template v-else>
          <p class="mt-2 leading-relaxed text-[#45413A]">留言每個人都看得到，請不要寫個人資料。</p>
          <a :href="CONTACT_URL" target="_blank" rel="noopener" class="inline-flex h-11 items-center font-bold text-[#7A5B00] underline underline-offset-4" data-test="legal-contact">到 GitHub 留言</a>
        </template>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { CONTACT_EMAIL, CONTACT_URL, LEGAL, LEGAL_PAGES, LEGAL_UPDATED, OPERATOR, type LegalPage } from '../data/legal'

const route = useRoute()
const page = computed<LegalPage>(() => LEGAL_PAGES.find(p => p.id === route.params.page)?.id || 'privacy')
const doc = computed(() => LEGAL[page.value])
</script>
