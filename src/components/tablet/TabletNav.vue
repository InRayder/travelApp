<template>
  <!-- 橫向／桌面：左側深色導覽列（POC 方案 A）；直向：底部浮動分頁列（POC 方案 D） -->
  <nav
    v-if="mode === 'tablet-landscape'"
    aria-label="主選單"
    data-tour="more"
    class="w-20 shrink-0 bg-[#2E2C29] flex flex-col items-center gap-1.5 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] overflow-hidden"
  >
    <button type="button" class="w-14 h-14 rounded-2xl overflow-hidden mb-1 shrink-0" aria-label="切換行程" data-test="nav-trips" @click="isTripSwitcherOpen = true">
      <NavAvatar />
    </button>
    <!-- 上面是排好的選單，放不下時只捲這一段；下面的找東西、編輯和設定固定看得到 -->
    <div v-for="(items, i) in rail" :key="i" class="rail-group" :class="i ? 'shrink-0 border-t border-white/15 pt-1.5' : 'flex-1 min-h-0 overflow-y-auto hide-scrollbar'">
      <button v-for="item in items" :key="item.id" type="button" class="rail-item" :title="item.hint ? `${item.label}：${item.hint}` : undefined" :data-tour="item.to ? `nav:${item.to}` : undefined" :data-test="`nav-${item.id}`" :class="item.to === route.path ? 'is-active' : ''" :aria-current="item.to === route.path ? 'page' : undefined" @click="pick(item)">
        <font-awesome-icon :icon="item.icon" class="text-lg" /><span class="max-w-full px-0.5 truncate">{{ item.label }}</span>
      </button>
    </div>
  </nav>

  <template v-else>
    <nav aria-label="主選單" class="fixed left-5 right-5 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 flex gap-1.5 p-1.5 rounded-3xl bg-[#2E2C29]/95 backdrop-blur shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
      <button v-for="item in menu.bar" :key="item.id" type="button" class="tab-item" :data-tour="item.to ? `nav:${item.to}` : undefined" :data-test="`tab-${item.id}`" :class="item.to === route.path ? 'is-active' : ''" :aria-current="item.to === route.path ? 'page' : undefined" @click="pick(item)">
        <font-awesome-icon :icon="item.icon" class="text-lg" /><span class="max-w-full px-0.5 truncate">{{ item.label }}</span>
      </button>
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
          <font-awesome-icon :icon="item.icon" class="w-5" /><span class="truncate">{{ item.label }}</span><span v-if="item.hint" class="text-xs font-normal text-[#6E695F] whitespace-nowrap">{{ item.hint }}</span><span v-if="item.isNew" class="px-1.5 rounded-full bg-[#C2363B] text-white text-[10px] font-bold">新</span>
        </button>
      </template>
      <button type="button" class="more-item border-t border-[#EDE6D3]" data-test="more-find" @click="pick(FIND)"><font-awesome-icon :icon="FIND.icon" class="w-5" />找東西</button>
      <button type="button" class="more-item border-t border-[#EDE6D3]" data-test="more-edit" @click="editMenu"><font-awesome-icon icon="fa-solid fa-pen" class="w-5" />編輯選單</button>
    </div>
  </template>

  <FindSheet :isOpen="isFindOpen" purpose="" @close="isFindOpen = false" @stop="openStop" @pick="t => { isFindOpen = false; openFound(t) }" />
  <TripSwitcherModal :isOpen="isTripSwitcherOpen" @close="isTripSwitcherOpen = false" />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../../stores/trip.ts'
import NavAvatar from './NavAvatar.vue'
import FindSheet from '../phone/FindSheet.vue'
import type { Event } from '../../stores/types'
import TripSwitcherModal from '../TripSwitcherModal.vue'
import type { LayoutMode } from '../../composables/useLayoutMode'
import { useFindOpen } from '../../composables/useFindOpen'
import { openAiSnap } from '../../composables/useAiSnap'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { BAR_SIZE, MENU_ITEMS, type MenuItem } from '../../data/menuItems'
import { menuPrefs, openLink, seenNew } from '../../services/menu'
import { inMore, menuLayout } from '../../utils/menuPrefs'

const props = defineProps<{ mode: LayoutMode }>()

const store = useTripStore()
const route = useRoute()
const router = useRouter()
const aiAvailable = useAiAvailable()
const isTripSwitcherOpen = ref(false)
const isMoreOpen = ref(false)
const isFindOpen = ref(false)

const menu = computed(() => menuLayout(menuPrefs.value, { ai: aiAvailable.value, tripId: store.id, size: props.mode === 'tablet-landscape' ? undefined : BAR_SIZE.tablet }))
const EDIT: MenuItem = { id: 'edit-menu', label: '編輯選單', icon: 'fa-solid fa-pen', group: 'mine' }
const FIND: MenuItem = { id: 'find', label: '找東西', icon: 'fa-solid fa-magnifying-glass', group: 'mine' }
const SETTINGS = MENU_ITEMS.find(i => i.id === 'settings')!
/** 左側選單：選單列、我加的、更多。「我的行程」是最上面的頭像，「找東西」和「設定」固定在最下面 */
const rail = computed(() => {
  const { bar, added, trip, mine } = menu.value
  return [[...bar, ...added, ...trip, ...mine.filter(i => i.id !== 'trips')].filter(i => i.id !== 'settings'), [FIND, EDIT, SETTINGS]]
})
const groups = computed(() => [
  { title: '這趟旅行', note: store.title || '我的行程', items: menu.value.trip },
  { title: '我加的', note: '連結會開新分頁', items: menu.value.added },
  { title: '我的', note: '跨所有旅行', items: menu.value.mine },
].filter(g => g.items.length).map((g, i) => ({ ...g, line: i > 0 })))
const isSecondaryActive = computed(() => inMore(menu.value, route.path))

const editMenu = () => {
  isMoreOpen.value = false
  store.setSettingsOpen(true, 'menu')
}
const pick = (item: MenuItem) => {
  isMoreOpen.value = false
  seenNew(item)
  if (item.link) return openLink(item)
  if (item.id === EDIT.id) return editMenu()
  if (item.id === FIND.id) { isFindOpen.value = true; return }
  if (item.action === 'settings') return store.setSettingsOpen(true)
  if (item.action === 'trips') { isTripSwitcherOpen.value = true; return }
  if (item.action === 'snap') return openAiSnap('menu')
  if (item.to) void router.push(item.to)
}
const openFound = useFindOpen({ page: pick, trips: () => { isTripSwitcherOpen.value = true } })
const openStop = (day: number, e: Event) => {
  isFindOpen.value = false
  void router.push({ path: '/', query: { day: String(day), ...(e.id ? { stop: e.id } : {}) } })
}
</script>

<style scoped>
.rail-group { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 2px; }
/* 真的放不下時，上下緣會亮一點，看得出還可以捲；捲到底就不見 */
.rail-group:first-of-type {
  background:
    linear-gradient(#2E2C29 30%, transparent) top / 100% 28px no-repeat local,
    linear-gradient(transparent, #2E2C29 70%) bottom / 100% 28px no-repeat local,
    linear-gradient(rgba(255, 255, 255, .28), transparent) top / 100% 14px no-repeat scroll,
    linear-gradient(transparent, rgba(255, 255, 255, .28)) bottom / 100% 14px no-repeat scroll;
}
.rail-item {
  width: 64px; flex: 0 1 60px; min-height: 44px; border-radius: 14px; color: #BDB8AD;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 12px;
  transition: background .15s, color .15s;
}
/* 高度不夠時每一格自己變矮，最矮 44px，盡量一眼看到全部 */
@media (max-height: 1060px) { .rail-group:last-child .rail-item { flex-basis: 44px; } }
.rail-item:hover { color: #fff; background: rgba(255, 255, 255, .06); }
.rail-item.is-active { background: rgba(230, 180, 34, .2); color: #F3D06B; font-weight: 700; }
.tab-item {
  flex: 1; min-width: 0; height: 56px; border-radius: 18px; color: #D7D2C6;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 12px;
}
.tab-item.is-active { background: #E6B422; color: #2E2C29; font-weight: 700; }
.more-item {
  width: 100%; height: 48px; border-radius: 14px; display: flex; align-items: center; gap: 12px; padding: 0 14px;
  font-size: 15px; color: #33312D; text-align: left;
}
.more-item:hover { background: #F6F3EA; }
</style>
