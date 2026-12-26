<template>
  <!-- 橫向／桌面：左側深色導覽列（POC 方案 A）；直向：底部浮動分頁列（POC 方案 D） -->
  <nav
    v-if="mode === 'tablet-landscape'"
    aria-label="主選單"
    data-tour="more"
    class="w-20 shrink-0 bg-[#2E2C29] flex flex-col items-center gap-1.5 py-5 pt-[max(20px,env(safe-area-inset-top))] overflow-y-auto hide-scrollbar"
  >
    <button type="button" class="w-14 h-14 rounded-2xl overflow-hidden mb-3 shrink-0" aria-label="切換行程" data-test="nav-trips" @click="isTripSwitcherOpen = true">
      <NavAvatar />
    </button>
    <template v-for="item in rail" :key="item.id">
      <!-- 以上是這趟旅行的功能；以下跨所有旅行 -->
      <template v-if="item.id === firstMine">
        <div class="flex-1 min-h-3"></div>
        <div class="w-10 border-t border-white/15 my-1 shrink-0" aria-hidden="true"></div>
      </template>
      <button type="button" class="rail-item" :data-tour="item.to ? `nav:${item.to}` : undefined" :data-test="`nav-${item.id}`" :class="item.to === route.path ? 'is-active' : ''" :aria-current="item.to === route.path ? 'page' : undefined" @click="pick(item)">
        <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
      </button>
    </template>
  </nav>

  <template v-else>
    <nav aria-label="主選單" class="fixed left-5 right-5 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 flex gap-1.5 p-1.5 rounded-3xl bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
      <RouterLink v-for="item in menu.bar" :key="item.id" :to="item.to!" custom v-slot="{ navigate, isExactActive }">
        <button type="button" class="tab-item" :data-tour="`nav:${item.to}`" :class="isExactActive ? 'is-active' : ''" :aria-current="isExactActive ? 'page' : undefined" @click="navigate">
          <font-awesome-icon :icon="item.icon" class="text-lg" />{{ item.label }}
        </button>
      </RouterLink>
      <button type="button" class="tab-item" data-tour="more" :class="isMoreOpen || isSecondaryActive ? 'is-active' : ''" :aria-expanded="isMoreOpen" @click="isMoreOpen = !isMoreOpen">
        <font-awesome-icon icon="fa-solid fa-ellipsis" class="text-lg" />更多
      </button>
    </nav>
    <div v-if="isMoreOpen" class="fixed inset-0 z-40" @click="isMoreOpen = false"></div>
    <div v-if="isMoreOpen" class="fixed right-5 bottom-[calc(max(16px,env(safe-area-inset-bottom))+84px)] z-50 w-64 max-h-[70dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl p-2">
      <template v-for="g in groups" :key="g.title">
        <div v-if="g.line" class="mx-3 my-1 border-t border-[#EDE6D3]"></div>
        <div class="px-4 pt-2 pb-1 text-xs font-bold text-[#6E695F] truncate">{{ g.title }}・{{ g.note }}</div>
        <button v-for="item in g.items" :key="item.id" type="button" class="more-item" :data-test="`more-${item.id}`" @click="pick(item)">
          <font-awesome-icon :icon="item.icon" class="w-5" />{{ item.label }}
        </button>
      </template>
    </div>
  </template>

  <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../../stores/trip.ts'
import NavAvatar from './NavAvatar.vue'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import type { LayoutMode } from '../../composables/useLayoutMode'
import { openAiSnap } from '../../composables/useAiSnap'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { BAR, inMore, menuLayout, type MenuItem } from '../../data/menuItems'

defineProps<{ mode: LayoutMode }>()

const store = useTripStore()
const route = useRoute()
const router = useRouter()
const aiAvailable = useAiAvailable()
const isTripSwitcherOpen = ref(false)
const isMoreOpen = ref(false)

const menu = computed(() => menuLayout(BAR.tablet, { ai: aiAvailable.value }))
/** 左側選單放得下全部；「我的行程」是最上面的頭像 */
const rail = computed(() => [...menu.value.bar, ...menu.value.trip, ...menu.value.mine.filter(i => i.id !== 'trips')])
const firstMine = computed(() => rail.value.find(i => i.group === 'mine')?.id)
const groups = computed(() => [
  { title: '這趟旅行', note: store.title || '我的行程', items: menu.value.trip, line: false },
  { title: '我的', note: '跨所有旅行', items: menu.value.mine, line: true },
])
const isSecondaryActive = computed(() => inMore(menu.value, route.path))

const pick = (item: MenuItem) => {
  isMoreOpen.value = false
  if (item.action === 'settings') return store.setSettingsOpen(true)
  if (item.action === 'trips') { isTripSwitcherOpen.value = true; return }
  if (item.action === 'snap') return openAiSnap('menu')
  if (item.to) void router.push(item.to)
}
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
