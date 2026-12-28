<template>
  <!-- Claude 做好、還沒放進書裡的頁 -->
  <section v-if="drafts.length || finding" class="max-w-[1240px] mx-auto px-4 md:px-8 mb-6" data-test="book-drafts">
    <h2 class="text-lg font-black">還沒放進書裡的</h2>
    <p v-if="finding" class="mt-1 text-sm text-[#6E695F]" role="status" data-test="book-finding">{{ finding }}</p>
    <div class="mt-3 grid gap-4 md:grid-cols-2">
      <article v-for="p in drafts" :key="p.id" class="rounded-[20px] bg-[#F6EFDF] p-3 flex flex-wrap sm:flex-nowrap gap-4" :data-test="`book-draft-${p.id}`">
        <FitBox :w="PAGE_W" :h="PAGE_H" :scale="0.76" class="mx-auto sm:mx-0 rounded-md ring-1 ring-[#E6DDC8]"><div class="sheet"><MadePage :page="p.draft!.page" /></div></FitBox>
        <div class="w-full sm:w-auto sm:flex-1 min-w-0 flex flex-col">
          <h3 class="text-lg font-black">{{ p.draft!.page.name }}</h3>
          <p class="text-sm text-[#6E695F]">{{ note(p) }}</p>
          <button type="button" class="mt-3 h-12 rounded-2xl bg-[#E6B422] font-black" :data-test="`book-take-${p.id}`" @click="emit('take', p)">{{ p.cur ? '換成這一版' : '放進書裡' }}</button>
          <button type="button" class="mt-2 h-11 rounded-2xl font-bold text-[#6E695F]" :data-test="`book-drop-${p.id}`" @click="emit('drop', p)">不要這頁</button>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { pagesState } from '../../services/myPages'
import type { BookPage } from '../../services/bookPages'
import { PAGE_H, PAGE_W } from '../../utils/booklet'
import FitBox from './FitBox.vue'
import MadePage from './MadePage.vue'

/** out：新的一頁放進去時會換掉哪一頁的名字；inBook：哪幾頁已經在書裡 */
const props = defineProps<{ pages: BookPage[]; out: string; inBook: string[] }>()
const emit = defineEmits<{ take: [p: BookPage]; drop: [p: BookPage] }>()
const route = useRoute(), auth = useAuthStore()

/** 從聊天給的連結打開的（?draft=）排最前面 */
const wanted = computed(() => (typeof route.query.draft === 'string' ? route.query.draft : ''))
const drafts = computed(() => props.pages.filter(p => p.draft).sort((a, b) => Number(b.id === wanted.value) - Number(a.id === wanted.value)))
const finding = computed(() => {
  if (!wanted.value || props.pages.some(p => p.id === wanted.value)) return ''
  if (!pagesState.loaded || !auth.ready || pagesState.backup === 'busy') return '正在找 Claude 做好的那一頁…'
  if (!auth.isSignedIn) return '登入後才看得到 Claude 放進來的頁。用連接 Claude 的那個帳號登入。'
  return pagesState.backup === 'wait' ? '現在連不上你的帳號，等一下再打開看看。' : '找不到連結上的那一頁，可能已經刪掉了，或是別趟行程的。'
})
const note = (p: BookPage) => (p.cur && props.inBook.includes(p.id) ? '新的一版。沒換之前，書裡用的還是舊的。' : p.cur ? '新的一版。舊的還留著。' : `會換掉「${props.out}」。之後可以再換回來。`)
</script>

<style scoped>
.sheet { width: 297px; height: 420px; padding: 22px 22px 16px; background: #FFFEFA; color: #2E2C29; font-weight: 500; }
</style>
