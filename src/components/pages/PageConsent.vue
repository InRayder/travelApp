<template>
  <!-- 這一頁可以看什麼：只列它要的；不給的寫在下面 -->
  <div data-test="page-consent">
    <p v-if="!needs.length" class="rounded-xl bg-white p-3 text-sm text-jp-dark ring-1 ring-[#EDE6D3]">這一頁沒有要看任何資料。</p>
    <label v-for="d in asked" :key="d.id" class="mb-1.5 flex min-h-12 items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-[#EDE6D3]">
      <input v-model="allow" type="checkbox" :value="d.id" class="h-5 w-5 shrink-0 accent-[#2E2C29]" :data-test="`page-allow-${d.id}`" />
      <span class="min-w-0 flex-1"><b class="text-sm text-jp-dark">{{ d.name }}</b><span v-if="fresh?.includes(d.id)" class="ml-1.5 rounded-full bg-[#C2363B] px-1.5 text-[10px] font-bold text-white">新的要求</span><span class="block text-xs text-[#6E695F]">{{ d.desc }}</span></span>
    </label>
    <p class="mt-2 text-xs leading-relaxed text-[#6E695F]">不管勾什麼，都看不到收款帳號、信用卡、訂位代號、票券照片、備註、日記、Email 和目前位置。它不能連網，也不能改你的行程。</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { PAGE_DATA, type PageDataId } from '../../../shared/pageSpec'

const props = defineProps<{ needs: PageDataId[]; /** 這一版才開始要的 */ fresh?: PageDataId[] }>()
const allow = defineModel<PageDataId[]>({ required: true })
const asked = computed(() => PAGE_DATA.filter(d => props.needs.includes(d.id)))
</script>
