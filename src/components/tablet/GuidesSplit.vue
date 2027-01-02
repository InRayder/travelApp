<template>
  <!-- iPad／桌面：攻略列表＋詳細內容（POC「攻略 平板版」） -->
  <div class="flex h-full min-h-0 bg-[#FDFCF6] text-[#33312D]">
    <section class="w-[340px] lg:w-[400px] xl:w-[440px] shrink-0 flex flex-col min-h-0 border-r border-[#ECE6D6]" aria-label="攻略列表">
      <header class="px-6 pt-[max(24px,env(safe-area-inset-top))] pb-3">
        <div class="flex items-center gap-2.5">
          <div class="flex-1 flex flex-wrap items-center gap-x-2.5 gap-y-1"><h1 class="text-[28px] font-black">攻略</h1><ScopeMark kind="all" /></div>
          <button type="button" class="h-10 px-3.5 rounded-xl border border-[#DCD4BF] bg-white text-sm flex items-center gap-1.5 hover:border-[#E6B422]" @click="emit('open-import')">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#8A6A06]" />AI 智能匯入
          </button>
          <button v-if="hasPassport" type="button" class="w-10 h-10 rounded-xl border border-[#DCD4BF] bg-white text-[#6E695F] hover:border-[#E6B422]" aria-label="從過去的行程帶入" title="從過去的行程帶入" data-test="open-past-wishes" @click="emit('open-past')">
            <font-awesome-icon icon="fa-solid fa-clock-rotate-left" />
          </button>
          <button type="button" class="w-10 h-10 rounded-xl bg-[#2E2C29] text-white" aria-label="新增攻略" title="新增攻略" @click="store.canEditTrip || !ideaPool.cloud ? emit('add-new') : emit('suggest')">
            <font-awesome-icon icon="fa-solid fa-plus" />
          </button>
        </div>
        <div class="mt-3"><VoteFlow /></div>
        <button v-if="todo.length && ai && store.canEditTrip" type="button" class="mt-3 w-full h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center justify-center gap-2" data-test="open-pool-plan" @click="emit('plan-pool', todo.map(g => g.key))">
          <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#F3D06B]" />{{ poolVisible ? '依票數排進行程' : '把想去的排進行程' }}（還沒排 {{ todo.length }}）
        </button>
        <label class="flex items-center gap-2 h-11 mt-3.5 px-3.5 rounded-xl border border-[#E5DFCE] bg-white text-[#6E695F]">
          <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-sm" />
          <input v-model="query" aria-label="搜尋攻略" placeholder="搜尋景點、地點、標籤" class="flex-1 min-w-0 bg-transparent outline-none text-base text-[#33312D]" />
        </label>
        <div class="flex gap-1.5 mt-3 overflow-x-auto hide-scrollbar" role="group" aria-label="排好了沒">
          <button
            v-for="f in filters" :key="f.key" type="button"
            class="shrink-0 h-9 px-3 rounded-full text-sm"
            :class="filter === f.key ? 'bg-[#2E2C29] text-white' : 'bg-white border border-[#E5DFCE]'"
            :aria-pressed="filter === f.key"
            :data-test="`guides-${f.key}`"
            @click="filter = f.key"
          >{{ f.label }} {{ f.count }}</button>
        </div>
      </header>

      <div class="flex-1 overflow-y-auto px-6 pb-28 flex flex-col gap-2.5">
        <button
          v-for="g in list" :key="g.key" type="button"
          class="flex gap-3.5 items-center w-full p-3 rounded-[18px] bg-white border-2 text-left transition-all"
          :class="g.key === selectedKey ? 'border-[#E6B422] shadow-[0_8px_20px_rgba(120,90,0,0.12)]' : 'border-[#F0EBDD] hover:border-[#E6D9A8]'"
          @click="selectedKey = g.key"
        >
          <span class="relative shrink-0 w-16 h-16 rounded-[14px] overflow-hidden bg-gradient-to-br text-white flex items-center justify-center" :class="g.guide.color">
            <span v-if="g.guide.thumbnail_url" class="absolute inset-0 bg-cover bg-center" :style="{ backgroundImage: `url('${g.guide.thumbnail_url}')` }"></span>
            <font-awesome-icon v-else :icon="g.guide.icon || 'fa-solid fa-location-dot'" class="text-2xl" />
          </span>
          <span class="flex-1 min-w-0 flex flex-col gap-1">
            <span class="text-base font-bold truncate">{{ g.key }}</span>
            <span class="text-[13px] text-[#6E695F] truncate">{{ g.guide.location?.name || '未設定地點' }}<template v-if="g.guide.tags?.length">・{{ g.guide.tags.slice(0, 2).join('、') }}</template></span>
            <span class="flex items-center gap-2 text-xs">
              <span class="font-bold px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums" :class="stateOf(g).chip">{{ stateOf(g).label }}</span>
              <template v-for="t in (poolVisible ? [tallyOf(poolIdOf(g.key, g.guide))] : [])" :key="'t'">
                <VoterFaces :poolId="poolIdOf(g.key, g.guide)" />
                <span v-if="t.no.length" class="text-[#5A4B82] whitespace-nowrap">{{ t.no.length }} 人不想去</span>
                <span v-if="t.comments" class="text-[#8A8478]"><font-awesome-icon icon="fa-regular fa-comment" /> {{ t.comments }}</span>
              </template>
            </span>
          </span>
        </button>
        <div v-if="!list.length" class="py-12 text-center text-[#6E695F]">
          <font-awesome-icon icon="fa-solid fa-book-open" class="text-4xl text-[#C9BF9F] mb-3" />
          <p class="font-bold">{{ total ? '沒有符合的攻略' : '還沒有攻略' }}</p>
          <button v-if="!total" type="button" class="mt-3 h-11 px-6 rounded-full bg-[#2E2C29] text-white font-bold" @click="emit('add-new')">新增第一篇</button>
        </div>
      </div>
    </section>

    <main class="flex-1 min-w-0 overflow-y-auto pb-28">
      <template v-if="current">
        <div class="relative h-[220px] flex items-end text-white bg-gradient-to-br overflow-hidden" :class="current.guide.color">
          <div v-if="current.guide.thumbnail_url" class="absolute inset-0 bg-cover bg-center" :style="{ backgroundImage: `url('${current.guide.thumbnail_url}')` }"></div>
          <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"></div>
          <a v-if="current.guide.thumbnail_url && current.guide.thumbnail_credit" :href="webUrl(current.guide.thumbnail_page) || undefined" target="_blank" rel="noopener"
            class="absolute top-2 right-3 z-10 text-[11px] text-white/80 bg-black/30 rounded px-1.5 py-0.5 max-w-[60%] truncate">{{ current.guide.thumbnail_credit }}</a>
          <div class="relative w-full max-w-[760px] mx-auto px-8 pb-7">
            <div class="text-sm opacity-90 flex items-center gap-1.5">
              <font-awesome-icon icon="fa-solid fa-location-dot" />{{ current.guide.location?.name || '未設定地點' }}
            </div>
            <h2 class="mt-1.5 text-[36px] leading-tight font-black drop-shadow">{{ current.key }}</h2>
          </div>
        </div>

        <div class="max-w-[760px] mx-auto px-8 py-7 flex flex-col gap-5">
          <div class="flex flex-wrap gap-2.5 items-center">
            <button v-if="current.stops.length" type="button" class="h-11 px-3.5 rounded-xl bg-[#E6EEF7] text-[#2F5277] text-sm font-bold tabular-nums flex items-center gap-2" data-test="guide-stop" @click="openStop(current.stops[0])">
              <font-awesome-icon icon="fa-solid fa-calendar-check" />{{ stopText(current.stops[0]) }}<span v-if="current.stops.length > 1" class="font-normal">等 {{ current.stops.length }} 次</span>
            </button>
            <span v-else class="h-11 px-3.5 rounded-xl bg-[#FFF4D6] text-[#7A5B00] text-sm font-bold flex items-center">行程裡還沒排</span>
            <button v-if="store.canEditTrip" type="button" class="h-11 px-3.5 rounded-xl text-sm font-bold" :class="current.guide.status === 'visited' ? 'bg-[#DDEBD8] text-[#2F6B33]' : 'bg-[#EFEADC]'" :aria-pressed="current.guide.status === 'visited'" data-test="guide-visited" @click="toggleVisited(current)"><font-awesome-icon icon="fa-solid fa-check" class="mr-1.5" />{{ current.guide.status === 'visited' ? '去過了' : '標成去過了' }}</button>
            <div class="ml-auto flex gap-2 items-center">
            <a v-if="current.guide.location?.name" :href="mapUrl(current.guide)" target="_blank" rel="noopener" class="h-11 w-11 rounded-xl border border-[#E5DFCE] bg-white flex items-center justify-center" aria-label="導航" title="導航">
              <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />
            </a>
            <a v-if="webUrl(current.guide.original_url)" :href="webUrl(current.guide.original_url)" target="_blank" rel="noopener" class="h-11 px-4 rounded-xl border border-[#E5DFCE] bg-white flex items-center gap-2 text-[15px]">
              <font-awesome-icon v-if="current.guide.media_type === 'instagram'" :icon="['fab', 'instagram']" class="text-pink-600" />
              <font-awesome-icon v-else-if="current.guide.media_type === 'youtube'" :icon="['fab', 'youtube']" class="text-red-600" />
              <font-awesome-icon v-else icon="fa-solid fa-globe" class="text-blue-500" />原始連結
            </a>
            <button v-if="store.canEditTrip" type="button" class="h-11 w-11 rounded-xl border border-[#E5DFCE] bg-white flex items-center justify-center" aria-label="刪除攻略" title="刪除攻略" data-test="guide-delete" @click="removeGuide(current.key)">
              <font-awesome-icon icon="fa-solid fa-trash" class="text-sm" />
            </button>
            <button type="button" class="h-11 w-11 rounded-xl border border-[#E5DFCE] bg-white flex items-center justify-center" aria-label="編輯攻略" title="編輯攻略" @click="emit('edit', current.key)">
              <font-awesome-icon icon="fa-solid fa-pen" class="text-sm" />
            </button>
            <button type="button" class="h-11 px-[18px] rounded-xl bg-[#2E2C29] text-white text-[15px] font-bold flex items-center gap-2" @click="emit('add-to-itinerary', current.key, current.guide)">
              <font-awesome-icon icon="fa-solid fa-calendar-plus" />加入行程
            </button>
            </div>
          </div>

          <GuideVotes v-if="poolVisible" :pool-id="poolIdOf(current.key, current.guide)" />

          <p v-if="current.guide.desc" class="text-[17px] leading-relaxed whitespace-pre-line">{{ current.guide.desc }}</p>

          <div v-if="current.guide.highlights?.length || current.guide.tips" class="grid gap-4" :class="current.guide.highlights?.length && current.guide.tips ? 'lg:grid-cols-2' : ''">
            <section v-if="current.guide.highlights?.length" class="bg-white border border-[#EEE8D8] rounded-[18px] px-5 py-4">
              <h3 class="font-bold mb-2.5">必看重點</h3>
              <div v-for="(h, i) in current.guide.highlights" :key="i" class="flex gap-2.5 py-1.5 text-[15px] leading-normal">
                <span class="text-[#8A6A06] font-black">✓</span><span>{{ h }}</span>
              </div>
            </section>
            <section v-if="current.guide.tips" class="bg-[#FBF6E6] border border-[#F0E3B8] rounded-[18px] px-5 py-4">
              <h3 class="font-bold mb-2.5">參觀小撇步</h3>
              <p class="text-[15px] leading-relaxed whitespace-pre-line">{{ current.guide.tips }}</p>
            </section>
          </div>

          <section>
            <h3 class="font-bold mb-2">筆記</h3>
            <textarea
              :value="current.guide.user_notes || ''"
              aria-label="筆記"
              placeholder="點一下寫下筆記…"
              rows="3"
              class="w-full min-h-[88px] rounded-2xl border border-dashed border-[#D8CFB4] bg-white px-4 py-3.5 text-[15px] text-[#55504A] outline-none focus:border-[#E6B422] resize-y"
              @change="emit('save-notes', current.key, ($event.target as HTMLTextAreaElement).value)"
            ></textarea>
          </section>

          <div v-if="current.guide.tags?.length" class="flex gap-2 flex-wrap">
            <span v-for="t in current.guide.tags" :key="t" class="text-[13px] px-2.5 py-1 rounded-full bg-[#F1EDE2] text-[#55504A]">#{{ t }}</span>
          </div>

          <GuideComments v-if="poolVisible" :pool-id="poolIdOf(current.key, current.guide)" />
        </div>
      </template>
      <div v-else class="h-full flex flex-col items-center justify-center gap-3 text-[#6E695F]">
        <font-awesome-icon icon="fa-solid fa-book-open" class="text-5xl text-[#C9BF9F]" />
        <p>從左邊選一篇攻略</p>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { webUrl } from '../../utils/discounts'
import { computed, ref, watch } from 'vue'
import type { Guide } from '../../stores/types'
import GuideVotes from '../pool/GuideVotes.vue'
import VoteFlow from '../pool/VoteFlow.vue'
import VoterFaces from '../phone/guides/VoterFaces.vue'
import GuideComments from '../pool/GuideComments.vue'
import { ideaPool, poolIdOf, poolVisible, rankPool, tallyOf } from '../../services/ideaPool'
import { hasPassport } from '../../services/experience'
import { displayPrefs } from '../../services/displayPrefs'
import { useGuidePlan, type GuideItem } from '../../composables/useGuidePlan'
import { useRemoveGuide } from '../../composables/useRemoveGuide'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useTripStore } from '../../stores/trip'
import { dateText } from '../../utils/dayLabel'
import type { GuideStop } from '../../utils/guidePlan'
import { formatTime } from '../../utils/time'

const removeGuide = useRemoveGuide()
const store = useTripStore(), ai = useAiAvailable()

const props = defineProps<{ guides: Record<string, Guide> }>()
const emit = defineEmits<{
  (e: 'open-import'): void
  (e: 'add-new'): void
  (e: 'suggest'): void
  (e: 'edit', key: string): void
  (e: 'add-to-itinerary', key: string, guide: Guide): void
  (e: 'set-status', key: string, status: Guide['status']): void
  (e: 'save-notes', key: string, notes: string): void
  (e: 'plan-pool', keys: string[]): void
  (e: 'open-past'): void
}>()

// 排好了沒直接看行程，跟手機的「還沒排」「排好的」同一套算法，不用自己改狀態
const { items, todo, placed, itemOf, openStop } = useGuidePlan()
type Filter = 'all' | 'todo' | 'done'

const query = ref('')
const filter = ref<Filter>('all')
const selectedKey = ref<string | null>(null)

const total = computed(() => items.value.length)
const filters = computed(() => [
  { key: 'all' as const, label: '全部', count: total.value },
  { key: 'todo' as const, label: '還沒排', count: todo.value.length },
  { key: 'done' as const, label: '排好的', count: placed.value.length },
])

const stopText = (s: GuideStop) => `${dateText(store.days[s.day].dateStr)} ${formatTime(s.event.time, displayPrefs.timeFormat)}`
/** 排在哪天、去過了，還是還沒排 */
const stateOf = (g: GuideItem) => g.guide.status === 'visited' ? { label: '去過了', chip: 'bg-[#EAF1E1] text-[#3E5A28]' }
  : g.stops.length ? { label: stopText(g.stops[0]), chip: 'bg-[#E6EEF7] text-[#2F5277]' }
  : { label: '還沒排', chip: 'bg-[#FFF4D6] text-[#7A5B00]' }

// 「全部」和「還沒排」依票數排（想去的人多的在前面），「排好的」照行程的順序
const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  const from = filter.value === 'todo' ? todo.value : filter.value === 'done' ? placed.value : rankPool(items.value)
  return !q ? from : from.filter(({ key, guide }) => [key, guide.location?.name, ...(guide.tags || [])].some((s) => s?.toLowerCase().includes(q)))
})

const current = computed(() => (selectedKey.value && itemOf(selectedKey.value)) || list.value[0] || null)
const toggleVisited = (g: GuideItem) => emit('set-status', g.key, g.guide.status !== 'visited' ? 'visited' : g.stops.length ? 'planned' : 'want_to_go')

// 重新命名或刪除後，選取改回列表第一篇
watch(() => Object.keys(props.guides || {}).join('|'), () => {
  if (selectedKey.value && !props.guides?.[selectedKey.value]) selectedKey.value = null
})

const select = (key: string) => { selectedKey.value = key }
defineExpose({ select })

const mapUrl = (g: Guide) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.location.name)}`
</script>
