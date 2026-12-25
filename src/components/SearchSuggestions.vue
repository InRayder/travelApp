<template>
  <!-- Google 條款：用到 Google 搜尋的 AI 結果，要一起顯示 Google 給的搜尋建議（原樣，不改內容） -->
  <div v-if="items.length" class="flex flex-col gap-1.5" data-test="search-suggestions">
    <div v-if="showSources && sources.length" class="flex flex-wrap gap-1.5">
      <span class="w-full text-[11px] text-[#9A9385]">AI 這次參考的網頁：</span>
      <a v-for="s in sources" :key="s.url" :href="s.url" target="_blank" rel="noopener noreferrer"
        class="h-7 px-2.5 rounded-full bg-[#F4F0E4] text-[11px] font-bold flex items-center max-w-full" data-test="search-source">
        <span class="truncate">{{ s.title || '來源網頁' }}</span>
      </a>
    </div>
    <!-- 沙箱裡不能跑程式，只能點連結開新分頁 -->
    <iframe v-for="g in withHtml" :key="g.suggestions" :srcdoc="wrap(g.suggestions)" title="Google 搜尋建議" class="w-full h-[62px] border-0"
      sandbox="allow-popups allow-popups-to-escape-sandbox" data-test="search-suggestion-frame"></iframe>
  </div>
</template>

<script setup lang="ts">
import { webUrl } from '../utils/discounts'
import { computed } from 'vue'
import type { Grounding } from '../../shared/grounding'
import { groundings } from '../services/grounding'

const props = defineProps<{
  /** 對應呼叫 AI 時的 feature；一次結果來自好幾次呼叫時給陣列 */
  feature?: string | string[]
  /** 直接給一次的結果（AI 助理每則回覆各自一份） */
  grounding?: Grounding
  showSources?: boolean
}>()

const items = computed(() => (props.grounding ? [props.grounding] : [props.feature || []].flat().map(f => groundings[f]).filter(Boolean)))
const withHtml = computed(() => items.value.filter(g => g.suggestions))
const sources = computed(() => items.value.flatMap(g => g.sources).filter(s => webUrl(s.url)))
const wrap = (html: string) => `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0}</style></head><body>${html}</body></html>`
</script>
