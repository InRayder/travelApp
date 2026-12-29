<template>
  <!-- 手機每一頁共用的頁首：頁名和行程名稱放同一行。跨所有旅行的頁面不放行程名稱，免得以為只看這一趟 -->
  <header class="pt-[env(safe-area-inset-top)] bg-[#FDFCF6] text-[#2E2C29]" data-test="app-header">
    <div class="h-[54px] pl-4 pr-1.5 flex items-center">
      <h1 class="shrink-0 text-[21px] font-black" data-test="app-header-title">{{ title }}</h1>
      <button v-if="trip" type="button" class="min-w-0 h-11 px-2 text-sm text-[#6A645A] flex items-center gap-1.5" :aria-label="`切換行程，現在是${store.title || '我的旅程'}`" data-tour="trip" data-test="app-header-trip" @click="isTripSwitcherOpen = true">
        <span class="truncate">{{ store.title || '我的旅程' }}</span><font-awesome-icon icon="fa-solid fa-chevron-down" class="shrink-0 text-xs" />
      </button>
      <span v-else-if="note" class="min-w-0 px-2 text-sm text-[#6A645A] truncate">{{ note }}</span>
      <span class="flex-1"></span>
      <ScopeMark v-if="scope" :kind="scope" />
      <button type="button" class="w-11 h-11 shrink-0 text-lg" aria-label="找東西" data-test="phone-find" @click="openFind()"><font-awesome-icon icon="fa-solid fa-magnifying-glass" /></button>
    </div>
  </header>

  <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
</template>

<script setup lang="ts">
import type { Scope } from '../composables/useScope'
import ScopeMark from './scope/ScopeMark.vue'
import { ref } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import { openFind } from '../composables/usePhone'
import TripSwitcherModal from './TripSwitcherModal.vue'

defineProps<{ title: string; trip?: boolean; note?: string; scope?: Scope }>()

const store = useTripStore()
const isTripSwitcherOpen = ref(false)
</script>
