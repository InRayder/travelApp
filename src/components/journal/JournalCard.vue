<template>
  <!-- 手札的入口：今天頁和旅程回顧共用。沒貼過的素材有幾樣也寫在這裡 -->
  <RouterLink to="/journal" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3 flex items-center gap-3" data-test="journal-card">
    <span class="w-10 h-10 shrink-0 rounded-full bg-[#1F5748] text-white flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-book-open-reader" /></span>
    <span class="flex-1 min-w-0">
      <span class="block font-bold">{{ has ? '旅行手札' : '做一本旅行手札' }}</span>
      <span class="block text-[13px] text-[#6E695F]" data-test="journal-card-note">{{ note }}</span>
    </span>
    <span v-if="has && fresh" class="shrink-0 min-w-6 h-6 px-2 rounded-full bg-[#C23B3B] text-white text-xs font-bold flex items-center justify-center tabular-nums" aria-hidden="true">{{ fresh }}</span>
    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#6E695F]" />
  </RouterLink>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { hasJournal, seenMaterials } from '../../services/journal'
import { useJournalMaterials } from '../../composables/useJournalMaterials'
import { useTripStore } from '../../stores/trip'

const store = useTripStore()
const { keys } = useJournalMaterials()
const has = ref(false)
const seen = ref(new Set<string>())
watch(() => store.id, async id => {
  has.value = false
  seen.value = seenMaterials(id)
  // 打不開（例如無痕視窗）就當作還沒有，點進去會說明原因
  const got = await hasJournal(id).catch(() => false)
  if (store.id === id) has.value = got
}, { immediate: true })
const fresh = computed(() => keys.value.filter(k => !seen.value.has(k)).length)
const note = computed(() => !has.value ? '貼照片、寫字、蓋章、放路線地圖，像真的手帳' : fresh.value ? `多了 ${fresh.value} 樣可以貼` : '接著貼照片、寫字、蓋章')
</script>
