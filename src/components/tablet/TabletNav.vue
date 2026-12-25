<template>
  <!-- 橫向／桌面：左側深色導覽列（POC 方案 A）；直向：底部浮動分頁列（POC 方案 D） -->
  <nav
    v-if="mode === 'tablet-landscape'"
    aria-label="主選單"
    data-tour="more"
    class="w-20 shrink-0 bg-[#2E2C29] flex flex-col items-center gap-1.5 py-5 pt-[max(20px,env(safe-area-inset-top))] overflow-y-auto hide-scrollbar"
  >
    <button type="button" class="w-14 h-14 rounded-2xl overflow-hidden bg-[#BFE0EC] mb-3 shrink-0" aria-label="切換行程" data-test="nav-trips" @click="isTripSwitcherOpen = true">
      <svg aria-hidden="true" viewBox="22 -24 190 190" class="block w-full h-full" v-html="avatar"></svg>
    </button>
    <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
      <button type="button" class="rail-item" :data-tour="`nav:${item.to}`" :class="isExactActive ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="navigate">
        <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
      </button>
    </RouterLink>
    <div class="flex-1 min-h-3"></div>
    <!-- 以上是這趟旅行的功能；以下跨所有旅行 -->
    <div class="w-10 border-t border-white/15 my-1 shrink-0" aria-hidden="true"></div>
    <RouterLink v-for="item in mine" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
      <button type="button" class="rail-item" :class="isExactActive ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="navigate">
        <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
      </button>
    </RouterLink>
    <button type="button" class="rail-item" aria-label="設定" @click="store.setSettingsOpen(true)"><font-awesome-icon icon="fa-solid fa-gear" class="text-lg" />設定</button>
  </nav>

  <template v-else>
    <nav aria-label="主選單" class="fixed left-5 right-5 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 flex gap-1.5 p-1.5 rounded-3xl bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
      <RouterLink v-for="item in primary" :key="item.to" :to="item.to" custom v-slot="{ navigate, isExactActive }">
        <button type="button" class="tab-item" :data-tour="`nav:${item.to}`" :class="isExactActive ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="navigate">
          <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="tab-item" data-tour="more" :class="isMoreOpen || isSecondaryActive ? 'is-active' : ''" :aria-expanded="isMoreOpen" @click="isMoreOpen = !isMoreOpen">
        <font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多
      </button>
    </nav>
    <div v-if="isMoreOpen" class="fixed inset-0 z-40" @click="isMoreOpen = false"></div>
    <div v-if="isMoreOpen" class="fixed right-5 bottom-[calc(max(16px,env(safe-area-inset-bottom))+84px)] z-50 w-64 rounded-3xl bg-white shadow-2xl p-2">
      <div class="px-4 pt-2 pb-1 text-xs font-bold text-[#6E695F] truncate">這趟旅行・{{ store.title || '我的行程' }}</div>
      <RouterLink v-for="item in secondary" :key="item.to" :to="item.to" custom v-slot="{ navigate }">
        <button type="button" class="more-item" @click="navigate(); isMoreOpen = false">
          <font-awesome-icon :icon="item.icon" class="w-5" />{{ item.label }}
        </button>
      </RouterLink>
      <div class="mx-3 my-1 border-t border-[#EDE6D3]"></div>
      <div class="px-4 pt-1 pb-1 text-xs font-bold text-[#6E695F]">我的・跨所有旅行</div>
      <RouterLink v-for="item in mine" :key="item.to" :to="item.to" custom v-slot="{ navigate }">
        <button type="button" class="more-item" @click="navigate(); isMoreOpen = false">
          <font-awesome-icon :icon="item.icon" class="w-5" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="more-item" @click="isTripSwitcherOpen = true; isMoreOpen = false"><font-awesome-icon icon="fa-solid fa-suitcase-rolling" class="w-5" />我的行程</button>
      <button type="button" class="more-item" @click="store.setSettingsOpen(true); isMoreOpen = false"><font-awesome-icon icon="fa-solid fa-gear" class="w-5" />設定</button>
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
import { AP_FOUND } from '../mascot/apei'
import { MY_NAV, PRIMARY_NAV, SECONDARY_NAV } from './navItems'

defineProps<{ mode: LayoutMode }>()

const store = useTripStore()
const route = useRoute()
const isTripSwitcherOpen = ref(false)
const isMoreOpen = ref(false)

/** 左上角的阿琵頭像，不會動 */
const avatar = AP_FOUND.replace(/ class="[^"]*"/g, '')

const primary = PRIMARY_NAV
const secondary = SECONDARY_NAV
const mine = MY_NAV
const items = [...primary, ...secondary]
const isSecondaryActive = computed(() => [...secondary, ...mine].some(i => i.to === route.path))
</script>

<style scoped>
.rail-item {
  width: 64px; min-height: 58px; flex-shrink: 0; border-radius: 14px; color: #BDB8AD;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 12px;
  transition: background .15s, color .15s;
}
.rail-item:hover { color: #fff; background: rgba(255, 255, 255, .06); }
.rail-item.is-active { background: rgba(230, 180, 34, .2); color: #F3D06B; font-weight: 700; }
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
