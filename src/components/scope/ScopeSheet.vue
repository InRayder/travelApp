<template>
  <!-- 點「大家的／我的」跳出的說明 -->
  <TodaySheet :isOpen="!!scopeSheet" title="改了會不會動到別人？" data-test="scope-sheet" @close="scopeSheet = ''">
    <p class="text-[15px] text-[#55504A]">實心是大家的，空心是你自己的。這趟還有{{ companionText }}。</p>
    <ul class="mt-4 space-y-2.5">
      <li v-for="(s, k) in SCOPES" :key="k" class="rounded-2xl p-3.5" :class="k === scopeSheet ? 'bg-[#FFF1C9]' : 'bg-white border border-[#EEE7D6]'">
        <ScopeChip :kind="k" />
        <span v-if="k === scopeSheet" class="ml-2 text-[13px] font-bold text-[#5E4500]">現在這個</span>
        <p class="mt-2 text-[15px] font-bold">{{ s.what }}</p><p class="text-[13px] text-[#6E695F]">{{ s.eg }}</p>
      </li>
    </ul>
    <button type="button" class="mt-4 w-full h-12 rounded-xl bg-[#2E2C29] text-white font-bold" @click="scopeSheet = ''">知道了</button>
    <button type="button" class="mt-1 w-full h-11 text-[15px] font-bold text-[#55504A]" data-test="scope-more" @click="more">看完整的「誰看得到」</button>
  </TodaySheet>
</template>

<script setup lang="ts">
import ScopeChip from './ScopeChip.vue'
import TodaySheet from '../today/TodaySheet.vue'
import { companionText, SCOPES, scopeSheet } from '../../composables/useScope'
import { useTripStore } from '../../stores/trip'

const store = useTripStore()
const more = () => { scopeSheet.value = ''; store.setSettingsOpen(true, 'who') }
</script>
