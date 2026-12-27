<template>
  <MenuLinkForm v-if="form" :key="form.link?.id" :link="form.link" :pushed="pushedBy()" @save="saveLink" @remove="removeLink" @done="form = null" />
  <div v-else class="space-y-4" data-test="settings-menu">
    <template v-if="isPhone">
      <section class="rounded-2xl bg-white p-2.5 pb-3 text-[#2E2C29]" aria-label="阿琵和底部選單">
        <p class="px-1 pb-2 text-sm text-[#6A645A]">先點一格，再點下面要放的。上排是點阿琵會打開的，下排是底部選單。</p>
        <KeysEditor />
      </section>
      <section class="rounded-2xl bg-white p-3.5 text-[#2E2C29]" aria-label="行程頁的習慣"><HabitPicks /></section>
    </template>
    <p class="text-xs leading-relaxed text-[#6E695F]">{{ isPhone ? '「更多」裡的順序：' : '' }}按住 <font-awesome-icon icon="fa-solid fa-grip-vertical" /> 拖動，或點一項用按鈕搬。排好馬上生效，只影響你自己{{ auth.user ? '，換手機也一樣' : '' }}。</p>

    <!-- 手機本來就看得到自己的選單列；電腦和 iPad 給手機、iPad 直向的預覽 -->
    <div class="hidden md:grid grid-cols-2 gap-3" aria-hidden="true">
      <div v-for="p in previews" :key="p.name">
        <div class="mb-1 text-xs text-[#6E695F]">{{ p.name }}</div>
        <div class="flex rounded-xl bg-[#2E2C29] p-1 text-[#D7D2C6]">
          <span v-for="i in [...p.items, MORE]" :key="i.id" class="flex-1 min-w-0 py-1.5 flex flex-col items-center gap-1 text-[10px]"><font-awesome-icon :icon="i.icon" class="text-sm" /><span class="max-w-full truncate">{{ i.label }}</span></span>
        </div>
      </div>
    </div>

    <div class="grid gap-3 lg:grid-cols-3">
      <section v-for="s in shown" :key="s.id" class="relative flex flex-col rounded-2xl bg-[#F3ECDA] p-2 lg:p-1.5" :aria-label="s.name">
        <div class="px-1.5 pt-1 pb-2"><span class="text-sm font-bold text-jp-dark">{{ s.name }}</span><span class="ml-2 lg:ml-0 lg:block text-xs text-[#6E695F]">{{ note(s.id) }}</span></div>
        <ul :ref="el => { lists[s.id] = el as HTMLElement | null }" class="flex-1 space-y-1.5 min-h-12" :data-place="s.id" :data-test="`menu-${s.id}`">
          <li v-for="(item, i) in rows[s.id]" :key="item.id" class="rounded-xl bg-white" :class="s.id === 'off' ? 'opacity-70' : ''" :data-id="item.id" :data-test="`menu-row-${item.id}`">
            <div class="flex items-center">
              <span class="grip w-9 lg:w-7 h-12 shrink-0 flex items-center justify-center text-[#B5AD99] cursor-grab touch-none" aria-hidden="true"><font-awesome-icon icon="fa-solid fa-grip-vertical" /></span>
              <button type="button" class="flex-1 min-w-0 min-h-12 pr-3 lg:pr-2 flex items-center gap-2 lg:gap-1.5 text-left" :aria-expanded="opened === item.id" @click="opened = opened === item.id ? '' : item.id">
                <span class="w-7 h-7 lg:w-6 lg:h-6 rounded-lg shrink-0 flex items-center justify-center text-xs text-[#2E2C29]" :style="{ background: item.color || '#F3ECDA' }"><font-awesome-icon :icon="item.icon" /></span>
                <span class="flex-1 min-w-0">
                  <span class="block text-sm font-bold text-jp-dark truncate">{{ item.label }}<span v-if="item.isNew" class="ml-1.5 px-1.5 rounded-full bg-[#C2363B] text-white text-[10px]">新</span></span>
                  <span v-if="hint(item)" class="block text-[11px] text-[#6E695F] truncate">{{ hint(item) }}</span>
                </span>
                <font-awesome-icon :icon="opened === item.id ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-[10px] text-[#B5AD99]" />
              </button>
            </div>
            <div v-if="opened === item.id" class="px-2 pb-2 grid grid-cols-2 gap-1.5">
              <button type="button" class="act" :disabled="!i" data-test="menu-up" @click="step(item, s.id, i - 1)">上移</button>
              <button type="button" class="act" :disabled="i === rows[s.id].length - 1" data-test="menu-down" @click="step(item, s.id, i + 1)">下移</button>
              <button v-for="to in shown.filter(x => x.id !== s.id && !(x.id === 'off' && item.id === 'settings'))" :key="to.id" type="button" class="act" :data-test="`menu-to-${to.id}`" @click="put(item, to.id)">{{ to.act }}</button>
              <button v-if="item.link" type="button" class="act" data-test="menu-edit-link" @click="form = { link: item.link }">修改連結</button>
            </div>
          </li>
        </ul>
        <p v-if="!rows[s.id].length" class="absolute inset-x-0 top-14 text-center text-xs text-[#6E695F] pointer-events-none">拖到這裡</p>
      </section>
    </div>

    <div class="space-y-2" data-setting="menu-links">
      <button type="button" class="w-full h-12 rounded-xl border border-dashed border-[#CFC5AB] bg-white text-sm font-bold text-jp-dark disabled:opacity-50" :disabled="menuPrefs.links.length >= MAX_LINKS" data-test="menu-add-link" @click="form = {}"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1.5" />加自訂連結</button>
      <p class="text-xs text-[#6E695F]">{{ menuPrefs.links.length >= MAX_LINKS ? `最多 ${MAX_LINKS} 個，先刪掉不用的。` : '把常用網站放進選單，例如租車訂單、共用相簿。' }}</p>
      <button type="button" class="w-full h-12 rounded-xl border border-dashed border-[#CFC5AB] bg-white text-sm font-bold text-jp-dark" data-setting="menu-pages" data-test="menu-pages" @click="toPages"><font-awesome-icon icon="fa-solid fa-puzzle-piece" class="mr-1.5" />我的頁面</button>
      <p class="text-xs text-[#6E695F]">請 Claude 做一頁自己要的工具，放進選單。</p>
    </div>
    <button type="button" class="w-full h-11 rounded-xl text-sm font-bold text-[#6E695F] hover:bg-black/5" data-setting="menu-reset" data-test="menu-reset" @click="reset"><font-awesome-icon icon="fa-solid fa-rotate-left" class="mr-1.5" />恢復預設</button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
// @ts-ignore
import Sortable from 'sortablejs'
import { useRouter } from 'vue-router'
import HabitPicks from '../phone/HabitPicks.vue'
import KeysEditor from '../phone/KeysEditor.vue'
import MenuLinkForm from './MenuLinkForm.vue'
import { useSettingsDialog } from './dialog'
import { BAR_SIZE, type MenuItem, type MenuLink } from '../../data/menuItems'
import { menuPrefs, saveMenu } from '../../services/menu'
import { saveQuick } from '../../services/quick'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { barSlot, MAX_LINKS, menuEntries, menuLayout, moveTo, PLACES, reorder, type Place } from '../../utils/menuPrefs'

const auth = useAuthStore()
const store = useTripStore()
const tripList = useTripListStore()
const notify = useNotificationStore()
const dialog = useSettingsDialog()
const ai = useAiAvailable()
const { isPhone } = useLayoutMode()

const SECTIONS: { id: Place; name: string; act: string }[] = [
  { id: 'bar', name: '選單列', act: '放選單列' },
  { id: 'more', name: '更多', act: '放更多' },
  { id: 'off', name: '收起來', act: '收起來' },
]
const MORE = { id: '_more', label: '更多', icon: 'fa-solid fa-ellipsis' }

const entries = computed(() => menuEntries(menuPrefs.value))
/** 手機：底部那 3 格在上面排，這裡只列「更多」和「收起來」；選單列放不下的手機上就在「更多」最前面 */
const shown = computed(() => isPhone.value ? SECTIONS.filter(s => s.id !== 'bar') : SECTIONS)
const top = computed(() => isPhone.value ? barOf(BAR_SIZE.phone).map(i => i.id) : [])
const over = computed(() => isPhone.value ? entries.value.bar.filter(i => !top.value.includes(i.id)) : [])
const rows = computed<Record<Place, MenuItem[]>>(() => isPhone.value
  ? { bar: entries.value.bar.filter(i => top.value.includes(i.id)), more: [...over.value, ...entries.value.more], off: entries.value.off } : entries.value)
/** 照畫面上的順序存。手機的「更多」前幾個要放回選單列，iPad 直向才會一樣放滿 */
function commit(next: Record<Place, string[]>) {
  const n = next.more.filter(id => over.value.some(i => i.id === id)).length
  saveMenu(reorder(menuPrefs.value, isPhone.value ? { bar: [...top.value, ...next.more.slice(0, n)], more: next.more.slice(n), off: next.off } : next))
}
const barOf = (size: number) => menuLayout(menuPrefs.value, { ai: ai.value, tripId: store.id, size }).bar
const previews = computed(() => [{ name: `手機：前 ${BAR_SIZE.phone} 個`, items: barOf(BAR_SIZE.phone) }, { name: `iPad 直向：前 ${BAR_SIZE.tablet} 個`, items: barOf(BAR_SIZE.tablet) }])
const note = (id: Place) => id === 'more' && isPhone.value ? '越前面越上面' : id === 'bar' ? `手機放前 ${BAR_SIZE.phone} 個` : id === 'off' ? '資料都在，隨時放回來' : '選單列放不下的也在這'
const hint = (i: MenuItem) => i.id === 'settings' ? '不能收起來'
  : i.ai && !ai.value ? '開通 AI 才會出現'
  : i.link?.trip ? `只在「${tripList.trips.find(t => t.id === i.link!.trip)?.title || '已刪除的行程'}」` : ''

const router = useRouter()
const toPages = () => { store.setSettingsOpen(false); void router.push('/pages') }

const opened = ref('')
/** 放進選單列時，手機上會被擠到「更多」的那一個 */
const pushedBy = (id = '') => {
  const bar = barOf(99).filter(i => i.id !== id)
  return bar[BAR_SIZE.phone - 1]?.label || ''
}

const step = (item: MenuItem, place: Place, at: number) => {
  const ids = rows.value[place].map(i => i.id).filter(id => id !== item.id)
  ids.splice(at, 0, item.id)
  commit({ ...idsNow(), [place]: ids })
}
const idsNow = () => Object.fromEntries(PLACES.map(k => [k, rows.value[k].map(i => i.id)])) as Record<Place, string[]>

function put(item: MenuItem, place: Place) {
  const pushed = place === 'bar' ? pushedBy(item.id) : ''
  saveMenu(moveTo(menuPrefs.value, item.id, place, place === 'bar' ? barSlot(entries.value.bar, BAR_SIZE.phone) : undefined))
  opened.value = ''
  notify.add(place === 'off' ? `「${item.label}」收起來了，資料都還在` : place === 'more' ? `「${item.label}」放進「更多」了`
    : pushed ? `「${item.label}」放進選單列了。手機上「${pushed}」改從「更多」打開` : `「${item.label}」放進選單列了`, 'success', 3500)
}

// ---- 連結 ----
const form = ref<{ link?: MenuLink } | null>(null)
function saveLink(link: MenuLink, place: Place) {
  const now = menuPrefs.value, old = now.links.some(l => l.id === link.id)
  const next = { ...now, links: old ? now.links.map(l => l.id === link.id ? link : l) : [...now.links, link] }
  saveMenu(old ? next : moveTo(next, link.id, place, place === 'bar' ? barSlot(entries.value.bar, BAR_SIZE.phone) : undefined))
  form.value = null
  notify.add(old ? '連結改好了' : `「${link.name}」放進${place === 'bar' ? '選單列' : '「更多」'}了`, 'success', 3000)
}
function removeLink(id: string) {
  const link = menuPrefs.value.links.find(l => l.id === id)
  dialog.open('刪除連結', `確定要刪除「${link?.name}」嗎？`, () => {
    const now = menuPrefs.value
    saveMenu({ ...now, links: now.links.filter(l => l.id !== id) })
    form.value = null
  })
}
const reset = () => dialog.open('恢復預設', `${isPhone.value ? '阿琵的快速動作和' : ''}選單會回到一開始的樣子，收起來的也會放回來。你加的連結會留著，放在「更多」。`, () => {
  saveMenu({ bar: [], more: [], off: [], links: menuPrefs.value.links })
  if (isPhone.value) saveQuick({ slots: [] })
  opened.value = ''
})

// ---- 拖動 ----
const lists: Record<Place, HTMLElement | null> = { bar: null, more: null, off: null }
let sortables: Sortable[] = []
const destroy = () => { sortables.forEach(s => s.destroy()); sortables = [] }
const setup = async () => {
  destroy()
  await nextTick()
  if (form.value) return
  sortables = PLACES.filter(k => lists[k]).map(k => new Sortable(lists[k]!, { group: 'menu', handle: '.grip', draggable: 'li', animation: 150, onEnd: drop }))
}
/** 先把 DOM 放回原位，再照新的順序存，讓 Vue 自己重畫 */
function drop({ item, from, to, oldDraggableIndex }: { item: HTMLElement; from: HTMLElement; to: HTMLElement; oldDraggableIndex?: number }): void {
  const next = Object.fromEntries(PLACES.map(k => [k, !lists[k] ? top.value : [...lists[k]!.querySelectorAll<HTMLElement>(':scope > li')].map(e => e.dataset.id!)])) as Record<Place, string[]>
  item.remove()
  from.insertBefore(item, from.querySelectorAll(':scope > li')[oldDraggableIndex ?? 0] || null)
  if (to.dataset.place === 'off' && item.dataset.id === 'settings') { notify.add('「設定」不能收起來，不然會找不到回來的路', 'info', 3500); return }
  commit(next)
}
onMounted(setup)
watch(form, setup)
onBeforeUnmount(destroy)
</script>

<style scoped>
.act { min-height: 44px; border-radius: 10px; background: #F6F1E4; font-size: 13px; font-weight: 700; color: #2E2C29; }
.act:disabled { opacity: .35; }
</style>
