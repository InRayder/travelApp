<template>
  <!-- iPad 橫向的功能切換（POC 方案 C：側欄頂部的分段按鈕） -->
  <div class="relative">
    <div role="group" aria-label="功能" class="flex justify-between gap-1 p-1 rounded-[14px] bg-[#E9E3D2]">
      <RouterLink v-for="item in primary" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
        <button
          type="button" class="seg" :class="isExactActive ? 'is-active' : ''"
          :aria-label="item.label" :title="item.label" :aria-current="isExactActive ? 'page' : undefined" @click="navigate"
        >
          <font-awesome-icon :icon="item.icon" />
        </button>
      </RouterLink>
      <button type="button" class="seg" :class="isMoreOpen || isSecondaryActive ? 'is-active' : ''" aria-label="更多" title="更多" :aria-expanded="isMoreOpen" @click="isMoreOpen = !isMoreOpen">
        <font-awesome-icon icon="fa-solid fa-ellipsis" />
      </button>
    </div>
    <div v-if="isMoreOpen" class="fixed inset-0 z-40" @click="isMoreOpen = false"></div>
    <div v-if="isMoreOpen" class="absolute right-0 top-[56px] z-50 w-60 rounded-3xl bg-white shadow-2xl p-2">
      <RouterLink v-for="item in secondary" :key="item.to" :to="item.to" custom v-slot="{ navigate }">
        <button type="button" class="more-item" @click="navigate(); isMoreOpen = false">
          <font-awesome-icon :icon="item.icon" class="w-5" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="more-item" @click="store.setSettingsOpen(true); isMoreOpen = false"><font-awesome-icon icon="fa-solid fa-gear" class="w-5" />設定</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useTripStore } from '../../stores/trip.ts'
import { PRIMARY_NAV, SECONDARY_NAV } from './navItems'

const store = useTripStore()
const route = useRoute()
const isMoreOpen = ref(false)
const primary = PRIMARY_NAV
const secondary = SECONDARY_NAV
const isSecondaryActive = computed(() => secondary.some(i => i.to === route.path))
</script>

<style scoped>
.seg {
  flex: 1; height: 44px; border-radius: 11px; color: #55504A;
  display: flex; align-items: center; justify-content: center; font-size: 18px;
}
.seg:hover { color: #2E2C29; }
.seg.is-active { background: #fff; color: #2E2C29; box-shadow: 0 1px 3px rgba(0, 0, 0, .08); }
.more-item {
  width: 100%; height: 48px; border-radius: 14px; display: flex; align-items: center; gap: 12px; padding: 0 14px;
  font-size: 15px; color: #33312D; text-align: left;
}
.more-item:hover { background: #F6F3EA; }
</style>
