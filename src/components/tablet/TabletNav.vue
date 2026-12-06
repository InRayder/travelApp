<template>
  <!-- 橫向（方案 C）：行程頁的功能切換在行程側欄裡；其他頁面顯示頂部列 -->
  <header
    v-if="mode === 'tablet-landscape' && route.path !== '/'"
    class="shrink-0 flex items-center gap-4 px-6 pt-[max(14px,env(safe-area-inset-top))] pb-3 bg-[#F4F0E4] border-b border-[#E6DFCB]"
  >
    <button type="button" class="flex-1 min-w-0 text-left" aria-label="切換行程" @click="isTripSwitcherOpen = true">
      <span class="block text-[13px] text-[#6E695F]">{{ currentLabel }}</span>
      <span class="block text-lg font-black truncate">{{ store.title || '我的旅程' }} <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs text-[#8C877D]" /></span>
    </button>
    <TabletSectionSwitch class="w-[320px]" />
  </header>

  <template v-else-if="mode === 'tablet-portrait'">
    <nav aria-label="主選單" class="fixed left-5 right-5 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 flex gap-1.5 p-1.5 rounded-3xl bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
      <RouterLink v-for="item in primary" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
        <button type="button" class="tab-item" :class="isExactActive ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="navigate">
          <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="tab-item" :class="isMoreOpen || isSecondaryActive ? 'is-active' : ''" :aria-expanded="isMoreOpen" @click="isMoreOpen = !isMoreOpen">
        <font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多
      </button>
    </nav>
    <div v-if="isMoreOpen" class="fixed inset-0 z-40" @click="isMoreOpen = false"></div>
    <div v-if="isMoreOpen" class="fixed right-5 bottom-[calc(max(16px,env(safe-area-inset-bottom))+84px)] z-50 w-64 rounded-3xl bg-white shadow-2xl p-2">
      <RouterLink v-for="item in secondary" :key="item.to" :to="item.to" custom v-slot="{ navigate }">
        <button type="button" class="more-item" @click="navigate(); isMoreOpen = false">
          <font-awesome-icon :icon="item.icon" class="w-5" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="more-item" @click="store.setSettingsOpen(true); isMoreOpen = false"><font-awesome-icon icon="fa-solid fa-gear" class="w-5" />設定</button>
      <button type="button" class="more-item" @click="isTripSwitcherOpen = true; isMoreOpen = false"><font-awesome-icon icon="fa-solid fa-suitcase-rolling" class="w-5" />切換行程</button>
    </div>
  </template>

  <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useTripStore } from '../../stores/trip.ts'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import type { LayoutMode } from '../../composables/useLayoutMode'
import TabletSectionSwitch from './TabletSectionSwitch.vue'
import { PRIMARY_NAV, SECONDARY_NAV } from './navItems'

defineProps<{ mode: LayoutMode }>()

const store = useTripStore()
const route = useRoute()
const isTripSwitcherOpen = ref(false)
const isMoreOpen = ref(false)

const primary = PRIMARY_NAV
const secondary = SECONDARY_NAV
const currentLabel = computed(() => [...primary, ...secondary].find(i => i.to === route.path)?.label || '')
const isSecondaryActive = computed(() => secondary.some(i => i.to === route.path))
</script>

<style scoped>
.tab-item {
  flex: 1; height: 56px; border-radius: 18px; color: #D7D2C6;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 12px;
}
.tab-item.is-active { background: #E6B422; color: #2E2C29; font-weight: 700; }
.more-item {
  width: 100%; height: 48px; border-radius: 14px; display: flex; align-items: center; gap: 12px; padding: 0 14px;
  font-size: 15px; color: #33312D; text-align: left;
}
.more-item:hover { background: #F6F3EA; }
</style>
