<template>
<div class="h-full">
  <div v-if="!isPhone" class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]">
    <!-- iPad／桌面：所有清單分類並排（POC「清單 平板版」） -->
    <div class="max-w-[1240px] mx-auto px-8 pt-[max(28px,env(safe-area-inset-top))] pb-32 flex flex-col gap-5">
      <header class="flex flex-wrap items-center gap-5">
        <div class="flex-1 min-w-[260px]">
          <div class="text-sm text-[#6E695F]">做好萬全準備，享受無憂旅程</div>
          <div class="mt-0.5 flex items-center gap-3"><h1 class="text-[30px] font-black">準備清單</h1><ScopeMark v-if="!split" kind="all" /></div>
        </div>
        <div class="flex items-center gap-3.5 rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-3">
          <div class="w-[72px] h-[72px] rounded-full flex items-center justify-center" :style="{ background: `conic-gradient(#E6B422 ${overall.pct}%, #EFEADC 0)` }">
            <div class="w-[52px] h-[52px] rounded-full bg-white flex items-center justify-center font-black text-[15px]">{{ overall.pct }}%</div>
          </div>
          <div>
            <div class="text-[13px] text-[#6E695F]">完成度</div>
            <div class="text-lg font-bold">{{ overall.done }} / {{ overall.total }} 項</div>
          </div>
        </div>
        <button type="button" class="h-11 px-4 rounded-xl bg-[#E6B422] text-[#2E2C29] text-[15px] font-bold flex items-center gap-2" data-tour="checklist" data-test="open-checklist-template" @click="templateOpen = true">
          <font-awesome-icon icon="fa-solid fa-list-check" />智慧清單
        </button>
        <button type="button" class="h-11 px-4 rounded-xl bg-[#2E2C29] text-white text-[15px] font-bold flex items-center gap-2" @click="addCategory">
          <font-awesome-icon icon="fa-solid fa-plus" />新增分類
        </button>
      </header>

      <ListSwitch v-if="split" v-model="side" class="max-w-[560px]" />

      <div class="grid gap-4 items-start grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
        <section v-for="category in lists" :key="category.id" class="rounded-[20px] bg-white border border-[#EEE8D8] px-4 pt-4 pb-3">
          <div class="flex items-center gap-2 mb-2">
            <h2 class="flex-1 min-w-0 text-[17px] font-bold truncate">{{ category.name }}</h2>
            <span class="text-[13px] text-[#6E695F] tabular-nums">{{ category.items.filter(i => i.checked).length }}/{{ category.items.length }}</span>
            <button type="button" class="w-8 h-8 rounded-lg text-[#B5AE9C] hover:text-red-500 hover:bg-[#F6F3EA]" :aria-label="`刪除清單 ${category.name}`" :title="`刪除清單 ${category.name}`" @click="deleteCategory(category.id)">
              <font-awesome-icon icon="fa-solid fa-trash" class="text-sm" />
            </button>
          </div>
          <div class="h-[5px] rounded-full bg-[#EFEADC] overflow-hidden mb-2">
            <div class="h-full bg-[#E6B422] transition-all duration-500" :style="{ width: `${category.items.length ? (category.items.filter(i => i.checked).length / category.items.length) * 100 : 0}%` }"></div>
          </div>
          <div v-for="item in category.items" :key="item.id" class="group flex items-center gap-1 rounded-[10px] hover:bg-[#FBF8EF]">
            <div class="flex-1 min-w-0">
            <button type="button" role="checkbox" :aria-checked="item.checked" class="w-full flex items-center gap-3 min-h-11 px-1.5 py-1 text-left" @click="store.toggleChecklistItem(category.id, item.id)">
              <span class="shrink-0 w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center text-xs" :class="item.checked ? 'bg-[#E6B422] border-[#E6B422] text-white' : 'border-[#C9BF9F] text-transparent'">
                <font-awesome-icon icon="fa-solid fa-check" />
              </span>
              <span class="text-[15px]" :class="item.checked ? 'text-[#8C877D] line-through' : ''">{{ item.text }}</span>
            </button>
            <TodayChip v-if="hasToday(category.id) && daysUntil !== null" :item="item" :daysUntil="daysUntil" class="ml-10 -mt-1 mb-2" @open="todayId = item.id" />
            </div>
            <RouterLink v-if="taskOf(item.text)?.to && !item.checked" :to="{ path: taskOf(item.text)!.to!.path, query: taskOf(item.text)!.to!.query }" class="shrink-0 h-11 -my-2.5 px-2 flex items-center text-sm font-bold text-[#735703]" data-test="item-go">{{ taskOf(item.text)!.to!.label }}</RouterLink>
            <a v-if="webUrl(item.link)" :href="webUrl(item.link)" target="_blank" rel="noopener" class="shrink-0 w-9 h-9 rounded-lg text-[#8A6A00] hover:bg-[#F3ECD9] flex items-center justify-center" aria-label="打開連結" data-test="item-link">
              <font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-xs" />
            </a>
            <OwnerChip v-if="ownerFor(category.name, item.owner)" :owner="item.owner" :label="item.text" @set="o => store.setChecklistOwner(category.id, item.id, o)" />
            <button v-if="canMove" type="button" class="shrink-0 w-9 h-9 [@media(hover:hover)]:w-7 rounded-lg text-[#C9BF9F] hover:text-[#33312D] opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100" :aria-label="moveLabel(item.text)" :title="moveLabel(item.text)" data-test="item-move" @click="askMove(category, item)">
              <font-awesome-icon icon="fa-solid fa-arrow-right-arrow-left" class="text-sm" />
            </button>
            <button type="button" class="shrink-0 w-9 h-9 [@media(hover:hover)]:w-7 rounded-lg text-[#C9BF9F] hover:text-red-500 opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100" :aria-label="`刪除 ${item.text}`" @click="deleteItem(item.id, category.id)">
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>
          <label class="flex items-center gap-2 mt-1.5 px-1.5 h-10 border-t border-dashed border-[#EEE8D8] text-[#8C877D] text-sm">
            <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
            <input
              v-model="newItemTexts[category.id]"
              type="text"
              placeholder="新增項目…"
              :aria-label="`在 ${category.name} 新增項目`"
              class="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-[#33312D] placeholder-[#8C877D]"
              @keydown.enter="e => shouldSubmitOnEnter(e) && addItemTo(category.id)"
            >
          </label>
        </section>
      </div>
    </div>
  </div>
  <div v-else class="h-full flex flex-col bg-gray-50">
    <div v-if="split" class="shrink-0 px-4 pt-1 pb-1.5 bg-[#FDFCF6]"><ListSwitch v-model="side" /></div>
    <!-- Tabs -->
    <div class="shrink-0 flex items-center gap-2 pr-4 border-b border-gray-200 bg-[#FDFCF6]">
    <div class="flex-1 min-w-0 flex pl-2 overflow-x-auto no-scrollbar items-center">
      <button 
        v-for="category in lists" 
        :key="category.id"
        @click="activeTab = category.id"
        class="pb-3 pt-2 px-4 text-sm font-bold relative transition-colors whitespace-nowrap flex items-center gap-2 group"
        :class="activeTab === category.id ? 'text-jp-dark' : 'text-gray-400 hover:text-gray-600'"
      >
        {{ category.name }}
        <div 
          v-if="activeTab === category.id" 
          class="absolute bottom-0 left-0 right-0 h-0.5 bg-jp-mustard rounded-t-full"
        ></div>
        
        <!-- Delete Category Button (Only visible for active custom categories or if we allow deleting defaults) -->
        <span 
          v-if="activeTab === category.id"
          @click.stop="deleteCategory(category.id)"
          class="ml-1 w-4 h-4 flex items-center justify-center rounded-full bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-500 opacity-100 transition-all"
        >
          <font-awesome-icon icon="fa-solid fa-times" class="text-[10px]" />
        </span>
      </button>

      <!-- Add Category Button -->
      <button 
        type="button"
        aria-label="新增分類"
        @click="addCategory"
        class="ml-2 w-8 h-8 flex items-center justify-center rounded-full bg-gray-50 text-gray-400 hover:bg-jp-mustard hover:text-white transition-all flex-shrink-0 mb-1"
      >
        <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
      </button>
    </div>
      <button type="button" class="shrink-0 h-9 px-3 rounded-full bg-[#E6B422] text-[#2E2C29] text-[13px] font-bold flex items-center gap-1.5" data-tour="checklist" data-test="open-checklist-template" @click="templateOpen = true">
        <font-awesome-icon icon="fa-solid fa-list-check" />智慧清單
      </button>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-y-auto p-6 pb-24">
      <div v-if="activeCategory" class="space-y-4">
        <!-- Progress -->
        <div class="bg-white rounded-xl p-4 shadow-sm border border-gray-100 mb-6">
          <div class="flex justify-between items-end mb-2">
            <span class="text-xs font-bold text-gray-500">完成度</span>
            <span class="text-lg font-bold text-jp-mustard">{{ completedCount }} / {{ totalCount }}</span>
          </div>
          <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div 
              class="h-full bg-jp-mustard transition-all duration-500 ease-out"
              :style="{ width: `${progress}%` }"
            ></div>
          </div>
        </div>
        <p v-if="ownerFor(activeCategory?.name || '', '')" class="-mt-4 mb-4 text-xs text-[#8A8478]" data-test="owner-hint">
          <font-awesome-icon icon="fa-solid fa-hand" class="mr-1" />共用的東西一組帶一份：點每項右邊的「誰帶」選旅伴
        </p>

        <!-- Items -->
        <transition-group name="list" tag="div" class="space-y-3">
          <div 
            v-for="item in activeCategory.items" 
            :key="item.id"
            class="group flex items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100 transition-all hover:shadow-md"
            :class="{ 'opacity-60': item.checked }"
          >
            <button 
              type="button"
              role="checkbox"
              :aria-checked="item.checked"
              :aria-label="item.text"
              data-test="item-check"
              @click="store.toggleChecklistItem(activeCategory.id, item.id)"
              class="relative before:absolute before:-inset-3 before:content-[''] w-6 h-6 rounded-full border-2 flex items-center justify-center mr-4 transition-colors flex-shrink-0"
              :class="item.checked ? 'bg-jp-mustard border-jp-mustard text-white' : 'border-gray-300 text-transparent hover:border-jp-mustard'"
            >
              <font-awesome-icon icon="fa-solid fa-check" class="text-xs" />
            </button>
            
            <div class="flex-1 min-w-0">
              <span
                class="block text-sm font-medium transition-all cursor-pointer"
                data-test="item-text"
                @click="store.toggleChecklistItem(activeCategory.id, item.id)"
                :class="item.checked ? 'text-gray-400 line-through' : 'text-jp-dark'"
              >
                {{ item.text }}
              </span>
              <TodayChip v-if="hasToday(activeCategory.id) && daysUntil !== null" :item="item" :daysUntil="daysUntil" class="mt-1.5" @open="todayId = item.id" />
            </div>
            <RouterLink v-if="taskOf(item.text)?.to && !item.checked" :to="{ path: taskOf(item.text)!.to!.path, query: taskOf(item.text)!.to!.query }" class="shrink-0 h-11 -my-2.5 px-2 flex items-center text-sm font-bold text-[#735703]" data-test="item-go">{{ taskOf(item.text)!.to!.label }}</RouterLink>
            <a v-if="webUrl(item.link)" :href="webUrl(item.link)" target="_blank" rel="noopener" class="w-8 h-8 flex items-center justify-center text-jp-mustard" aria-label="打開連結" data-test="item-link">
              <font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-xs" />
            </a>
            <OwnerChip v-if="ownerFor(activeCategory!.name, item.owner)" :owner="item.owner" :label="item.text" @set="o => store.setChecklistOwner(activeCategory!.id, item.id, o)" />
            <button v-if="canMove" type="button" class="shrink-0 w-11 h-11 -my-2.5 flex items-center justify-center text-[#8C877D]" :aria-label="moveLabel(item.text)" data-test="item-move" @click="askMove(activeCategory!, item)">
              <font-awesome-icon icon="fa-solid fa-arrow-right-arrow-left" />
            </button>

            <button 
              type="button"
              @click="deleteItem(item.id)"
              :aria-label="`刪除 ${item.text}`"
              data-test="item-delete"
              class="shrink-0 w-11 h-11 -my-2.5 -mr-3 flex items-center justify-center text-[#8C877D] hover:text-red-500 transition-colors"
            >
              <font-awesome-icon icon="fa-solid fa-trash" />
            </button>
          </div>
        </transition-group>

        <!-- Add Item -->
        <div class="mt-4 flex items-center bg-white p-2 pr-4 rounded-xl shadow-sm border border-gray-100 focus-within:ring-2 focus-within:ring-jp-mustard/20 transition-all">
          <div class="w-10 h-10 flex items-center justify-center text-gray-400">
            <font-awesome-icon icon="fa-solid fa-plus" />
          </div>
          <input 
            v-model="newItemText"
            @keydown.enter="e => shouldSubmitOnEnter(e) && addItem()"
            type="text" 
            placeholder="新增項目..." 
            class="flex-1 bg-transparent border-none outline-none text-sm placeholder-gray-400"
          >
          <button 
            @click="addItem"
            class="text-xs font-bold text-jp-mustard px-3 py-1.5 rounded-lg hover:bg-jp-mustard/10 transition-colors"
            :disabled="!newItemText.trim()"
            :class="{ 'opacity-50 cursor-not-allowed': !newItemText.trim() }"
          >
            新增
          </button>
        </div>
      </div>
    </div>
  </div>
    <!-- Modals -->
    <ChecklistTemplateModal :isOpen="templateOpen" @close="templateOpen = false" @added="onTemplateAdded" />
    <TodaySheet :item="todayItem" @close="todayId = ''" />
    <InputModal
      :isOpen="showAddCategoryModal"
      title="新增清單分類"
      placeholder="請輸入清單名稱..."
      @close="showAddCategoryModal = false"
      @confirm="handleAddCategoryConfirm"
    />

    <ConfirmModal
      :isOpen="showDeleteCategoryModal"
      title="刪除清單"
      :message="`確定要刪除此清單及其所有項目嗎？此動作無法復原。${side === 'mine' ? '' : alsoGone()}`"
      confirmText="刪除"
      type="danger"
      @close="showDeleteCategoryModal = false"
      @confirm="handleDeleteCategoryConfirm"
    />

    <ConfirmModal
      :isOpen="showDeleteItemModal"
      title="刪除項目"
      :message="`確定要刪除「${itemToDelete}」嗎？${side === 'mine' ? '' : alsoGone()}`"
      confirmText="刪除"
      type="danger"
      @close="showDeleteItemModal = false"
      @confirm="handleDeleteItemConfirm"
    />
    <ConfirmModal
      :isOpen="!!moving"
      title="搬到我的清單"
      :message="`「${moving?.text}」會從大家的清單拿掉，${companionText || '旅伴'}那邊就看不到了。`"
      confirmText="搬過來"
      type="info"
      @close="moving = null"
      @confirm="moving && move(moving)"
    />
</div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { alsoGone, companionText, scopeVisible } from '../composables/useScope'
import ListSwitch from '../components/checklist/ListSwitch.vue'
import { SHARED_PREP } from '../utils/listSplit'
import { useNotificationStore } from '../stores/notification'
import type { ChecklistCategory, ChecklistItem } from '../stores/types'
import { webUrl } from '../utils/discounts'
import { taskOf } from '../data/countdownTasks'
import { shouldSubmitOnEnter } from '../utils/ime'
import { ref, computed, watch } from 'vue'
import { useTripStore } from '../stores/trip.ts'
import ConfirmModal from '../components/ConfirmModal.vue'
import InputModal from '../components/InputModal.vue'
import ChecklistTemplateModal from '../components/ChecklistTemplateModal.vue'
import OwnerChip from '../components/checklist/OwnerChip.vue'
import TodayChip from '../components/checklist/TodayChip.vue'
import TodaySheet from '../components/checklist/TodaySheet.vue'
import { usePreTrip } from '../composables/usePreTrip'
import { PRE_TRIP } from '../utils/preTrip'
import { useLayoutMode } from '../composables/useLayoutMode'
import { useRoute } from 'vue-router'

const { isPhone } = useLayoutMode()

const store = useTripStore()
const route = useRoute()
/** 分成兩份、而且有其他人在才切開看；旅伴都退出後變回一份 */
const split = computed(() => store.listsSplit && scopeVisible.value)
const side = ref<'mine' | 'all'>('mine')
const lists = computed(() => split.value ? store.checklists.filter(c => !!c.mine === (side.value === 'mine')) : store.checklists)
const hasToday = (id: string) => id === PRE_TRIP || id === SHARED_PREP
// /checklist?cat=<分類 id>：直接打開那個分類（例如分享進購物清單後）
const activeTab = ref(typeof route?.query?.cat === 'string' ? route.query.cat : 'pre-trip')
const newItemText = ref('')
const templateOpen = ref(false)
// 行前準備和今天頁是同一份：出發前每一項可以選什麼時候放到今天頁
const { daysUntil } = usePreTrip()
const todayId = ref('')
const todayItem = computed(() => store.checklists.filter(c => hasToday(c.id)).flatMap(c => c.items).find(i => i.id === todayId.value) || null)
// 「誰帶」：有旅伴時，共用物品清單（或已經指定過的項目）才顯示，個人用品不用
const ownerFor = (categoryName: string, owner?: string) => store.travelers.length > 1 && (!!owner || /共用/.test(categoryName))
const onTemplateAdded = () => {
  if (!activeCategory.value?.items.length) activeTab.value = lists.value.find(c => c.items.length)?.id || activeTab.value
}

// Modal states
const showAddCategoryModal = ref(false)
const showDeleteCategoryModal = ref(false)
const showDeleteItemModal = ref(false)
const itemToDeleteId = ref<string | null>(null)
const categoryToDeleteId = ref<string | null>(null)

// Ensure activeTab is valid
watch(lists, (newVal) => {
  if (newVal.length > 0 && !newVal.find(c => c.id === activeTab.value)) {
    activeTab.value = newVal[0].id
  }
}, { deep: true })
// 從別的地方指定打開大家的分類
watch(split, on => {
  const c = on && store.checklists.find(x => x.id === activeTab.value)
  if (c) side.value = c.mine ? 'mine' : 'all'
}, { immediate: true })

// 搬到另一份：搬去大家的直接搬，從大家的拿走要先問
const moving = ref<{ list: string; id: string; text: string } | null>(null)
const canMove = computed(() => split.value && store.canEditTrip)
const moveLabel = (text: string) => `把「${text}」搬到${side.value === 'mine' ? '大家的' : '我的'}`
const askMove = (c: ChecklistCategory, i: ChecklistItem) => {
  const m = { list: c.id, id: i.id, text: i.text }
  if (c.mine) move(m)
  else moving.value = m
}
const move = (m: { list: string; id: string; text: string }) => {
  moving.value = null
  const id = store.moveChecklistItem(m.list, m.id), to = store.checklists.find(c => c.id === id)
  if (to) useNotificationStore().add(to.mine ? `搬到我的「${to.name}」了` : `搬到大家的「${to.name}」了，${companionText.value}也看得到`, 'success', 4000)
}

const activeCategory = computed(() => {
  return lists.value.find(c => c.id === activeTab.value)
})

const totalCount = computed(() => activeCategory.value?.items.length || 0)
const completedCount = computed(() => activeCategory.value?.items.filter(i => i.checked).length || 0)
const progress = computed(() => {
  if (totalCount.value === 0) return 0
  return (completedCount.value / totalCount.value) * 100
})

const addItem = () => {
  if (!newItemText.value.trim() || !activeCategory.value) return
  store.addChecklistItem(activeCategory.value.id, newItemText.value.trim())
  newItemText.value = ''
}

// 平板版：每個分類各自的新增輸入框
const newItemTexts = ref<Record<string, string>>({})
const addItemTo = (categoryId: string) => {
  const text = (newItemTexts.value[categoryId] || '').trim()
  if (!text) return
  store.addChecklistItem(categoryId, text)
  newItemTexts.value[categoryId] = ''
}

const overall = computed(() => {
  const items = lists.value.flatMap(c => c.items)
  const done = items.filter(i => i.checked).length
  return { done, total: items.length, pct: items.length ? Math.round((done / items.length) * 100) : 0 }
})

const itemToDeleteCategoryId = ref<string | null>(null)
const itemToDelete = ref('')
const deleteItem = (itemId: string, categoryId?: string) => {
  itemToDeleteCategoryId.value = categoryId || activeCategory.value?.id || null
  itemToDeleteId.value = itemId
  itemToDelete.value = store.checklists.find(c => c.id === itemToDeleteCategoryId.value)?.items.find(i => i.id === itemId)?.text || ''
  showDeleteItemModal.value = true
}

const handleDeleteItemConfirm = () => {
  if (itemToDeleteCategoryId.value && itemToDeleteId.value) {
    store.deleteChecklistItem(itemToDeleteCategoryId.value, itemToDeleteId.value)
    itemToDeleteId.value = null
  }
}

const addCategory = () => {
  showAddCategoryModal.value = true
}

const handleAddCategoryConfirm = (name: string) => {
  if (name && name.trim()) {
    store.addChecklistCategory(name.trim(), split.value ? side.value === 'mine' : store.listsSplit)
    // Switch to the new category (it will be the last one)
    setTimeout(() => {
      const newCategory = store.checklists[store.checklists.length - 1]
      if (newCategory) activeTab.value = newCategory.id
    }, 100)
  }
}

const deleteCategory = (id: string) => {
  categoryToDeleteId.value = id
  showDeleteCategoryModal.value = true
}

const handleDeleteCategoryConfirm = () => {
  if (categoryToDeleteId.value) {
    store.deleteChecklistCategory(categoryToDeleteId.value)
    categoryToDeleteId.value = null
  }
}
</script>

<style scoped>
.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
}
.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
</style>
