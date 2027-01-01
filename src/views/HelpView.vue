<template>
  <div ref="scroller" class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="help-view">
    <div class="max-w-[1080px] mx-auto px-5 md:px-8 pt-1 md:pt-[max(28px,env(safe-area-inset-top))] pb-36 md:flex md:gap-8">
      <!-- iPad／電腦：左側目錄 -->
      <aside class="hidden md:block w-56 shrink-0">
        <nav class="sticky top-6 flex flex-col gap-1" aria-label="說明目錄">
          <button
            v-for="s in visibleSections"
            :key="s.id"
            type="button"
            class="h-10 px-3 rounded-xl text-left text-sm font-bold flex items-center gap-2.5 transition-colors"
            :class="activeSection === s.id ? 'bg-[#2E2C29] text-white' : 'text-[#5A5348] hover:bg-[#F3ECD9]'"
            :data-test="`help-toc-${s.id}`"
            @click="goSection(s.id)"
          >
            <font-awesome-icon :icon="s.icon" class="w-4" :class="activeSection === s.id ? 'text-[#E6B422]' : 'text-[#B5A77F]'" />
            <span class="flex-1 truncate">{{ s.title }}</span>
            <span class="text-[11px] opacity-60">{{ s.features.length }}</span>
          </button>
          <button
            v-if="aiRows.length"
            type="button"
            class="h-10 px-3 rounded-xl text-left text-sm font-bold flex items-center gap-2.5 text-[#5B3F7A] hover:bg-[#F1EAF7]"
            @click="goSection('ai-table')"
          >
            <font-awesome-icon icon="fa-solid fa-table-list" class="w-4" />AI 次數一覽
          </button>
        </nav>
      </aside>

      <main class="flex-1 min-w-0">
        <header>
          <div class="text-sm text-[#6E695F]">每個功能在哪裡、怎麼用、要注意什麼</div>
          <h1 class="hidden md:block mt-0.5 text-[30px] font-black">使用說明</h1>
          <VersionTag :name="appName" class="mt-1 text-xs text-[#8A8375]" />
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="h-11 px-4 rounded-full bg-[#2E2C29] text-white text-sm font-bold inline-flex items-center gap-2" data-test="help-tour" @click="store.startTour()">
              <font-awesome-icon icon="fa-solid fa-flag" class="text-[#E6B422]" />帶我走一圈
            </button>
            <button type="button" class="h-11 px-4 rounded-full bg-white border border-[#DCD4BF] text-sm font-bold inline-flex items-center gap-2" data-test="help-intro" @click="store.openOnboarding()">
              <font-awesome-icon icon="fa-solid fa-circle-play" class="text-[#B8860B]" />看 {{ INTRO_SECONDS }} 秒開場影片
            </button>
            <router-link to="/recommend" class="h-11 px-4 rounded-full bg-white border border-[#DCD4BF] text-sm font-bold inline-flex items-center gap-2" data-test="help-recommend">
              <font-awesome-icon icon="fa-solid fa-gift" class="text-[#B8860B]" />推薦給朋友
            </router-link>
          </div>
        </header>

        <!-- 搜尋＋篩選 -->
        <div class="sticky top-0 z-10 -mx-5 md:mx-0 px-5 md:px-0 pt-3 pb-3 bg-[#FDFCF6]/95 backdrop-blur">
          <label class="relative block">
            <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#B5A77F]" />
            <input
              v-model="query"
              type="search"
              placeholder="搜尋功能，例如：結算、誰帶、離線"
              class="w-full h-11 pl-10 pr-3 rounded-xl bg-white border border-[#EEE8D8] text-[15px] outline-none focus:border-[#E6B422]"
              data-test="help-search"
            />
          </label>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button
              v-for="t in filterTags"
              :key="t"
              type="button"
              class="h-8 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-colors"
              :class="tagFilter === t ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white text-[#5A5348] border-[#EEE8D8]'"
              :aria-pressed="tagFilter === t"
              :data-test="`help-filter-${t}`"
              @click="tagFilter = tagFilter === t ? null : t"
            >
              <font-awesome-icon :icon="HELP_TAGS[t].icon" class="text-[10px]" />{{ HELP_TAGS[t].label }}
            </button>
          </div>
          <!-- 手機：章節膠囊 -->
          <ScrollRow class="md:hidden mt-2 -mx-5" row-class="flex gap-1.5 px-5" :active-key="activeSection">
            <button
              v-for="s in visibleSections"
              :key="s.id"
              type="button"
              class="shrink-0 h-8 px-3 rounded-full text-xs font-bold flex items-center gap-1.5"
              :class="activeSection === s.id ? 'bg-[#E6B422] text-[#2E2C29]' : 'bg-[#F3ECD9] text-[#5A5348]'"
              :aria-selected="activeSection === s.id"
              @click="goSection(s.id)"
            >
              <font-awesome-icon :icon="s.icon" class="text-[10px]" />{{ s.title }}
            </button>
          </ScrollRow>
        </div>

        <p v-if="!visibleSections.length" class="mt-10 text-center text-sm text-[#8A8375]" data-test="help-empty">
          找不到「{{ query }}」相關的說明，換個關鍵字試試。
        </p>

        <section
          v-for="s in visibleSections"
          :id="`help-${s.id}`"
          :key="s.id"
          class="mt-6 scroll-mt-40 md:scroll-mt-32"
          :data-help-section="s.id"
        >
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-[#2E2C29] text-[#E6B422] flex items-center justify-center shrink-0">
              <font-awesome-icon :icon="s.icon" />
            </span>
            <h2 class="text-lg md:text-xl font-black flex-1">{{ s.title }}</h2>
            <RouterLink v-if="s.route" :to="s.route" class="text-xs font-bold text-[#8A6A00] hover:underline whitespace-nowrap">
              前往<font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-1 text-[10px]" />
            </RouterLink>
          </div>
          <p class="mt-1.5 text-sm text-[#6E695F] leading-relaxed">{{ s.intro }}</p>

          <div class="mt-3 flex flex-col gap-2">
            <article
              v-for="f in s.features"
              :id="`help-f-${f.id}`"
              :key="f.id"
              class="rounded-2xl bg-white border scroll-mt-40 md:scroll-mt-32 transition-colors"
              :class="highlight === f.id ? 'border-[#E6B422] ring-2 ring-[#E6B422]/30' : 'border-[#EEE8D8]'"
              :data-help-feature="f.id"
            >
              <button
                type="button"
                class="w-full px-4 py-3 flex items-start gap-3 text-left"
                :aria-expanded="isOpen(f.id)"
                :data-test="`help-toggle-${f.id}`"
                @click="toggle(f.id)"
              >
                <span class="flex-1 min-w-0">
                  <span class="block font-bold text-[15px] leading-snug">{{ f.title }}</span>
                  <span v-if="f.tags?.length || f.ai" class="mt-1.5 flex flex-wrap gap-1">
                    <span
                      v-for="t in f.tags || []"
                      :key="t"
                      class="h-5 px-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1"
                      :class="HELP_TAGS[t].cls"
                      :title="HELP_TAGS[t].desc"
                    >
                      <font-awesome-icon :icon="HELP_TAGS[t].icon" class="text-[9px]" />{{ HELP_TAGS[t].label }}
                    </span>
                    <span
                      v-if="f.ai && !f.tags?.includes('ai')"
                      class="h-5 px-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1 bg-[#F4EFF8] text-[#5B3F7A]"
                      title="部分按鈕會用到 AI"
                    >
                      <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[9px]" />部分用到 AI
                    </span>
                  </span>
                </span>
                <font-awesome-icon icon="fa-solid fa-chevron-down" class="mt-1 text-xs text-[#B5A77F] transition-transform" :class="isOpen(f.id) ? 'rotate-180' : ''" />
              </button>
              <div v-if="isOpen(f.id)" class="px-4 pb-4 -mt-1 text-sm leading-relaxed" :data-test="`help-body-${f.id}`">
                <p>{{ f.what }}</p>
                <dl class="mt-3 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1.5 text-[13px]">
                  <dt class="font-bold text-[#8A6A00] whitespace-nowrap"><font-awesome-icon icon="fa-solid fa-location-arrow" class="mr-1 text-[10px]" />入口</dt>
                  <dd class="text-[#5A5348]">{{ f.where }}</dd>
                  <template v-if="f.ai">
                    <dt class="font-bold text-[#5B3F7A] whitespace-nowrap"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-1 text-[10px]" />AI 次數</dt>
                    <dd class="text-[#5A5348]">{{ f.ai }}</dd>
                  </template>
                </dl>
                <HelpShots v-if="HELP_SHOTS[f.id]" :guide="HELP_SHOTS[f.id]" />
                <template v-if="f.steps?.length">
                  <div class="mt-3 text-xs font-bold text-[#8A8375]">{{ HELP_SHOTS[f.id] ? '詳細說明' : '怎麼用' }}</div>
                  <ol class="mt-1 flex flex-col gap-1">
                    <li v-for="(step, i) in f.steps" :key="i" class="flex gap-2">
                      <span class="w-5 h-5 rounded-full bg-[#F3E7CA] text-[#8A6A00] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">{{ i + 1 }}</span>
                      <span>{{ step }}</span>
                    </li>
                  </ol>
                </template>
                <template v-if="f.notes?.length">
                  <div class="mt-3 text-xs font-bold text-[#8A8375]">注意事項</div>
                  <ul class="mt-1 flex flex-col gap-1">
                    <li v-for="(n, i) in f.notes" :key="i" class="flex gap-2">
                      <span class="w-1.5 h-1.5 rounded-full bg-[#E6B422] shrink-0 mt-2"></span>
                      <span>{{ n }}</span>
                    </li>
                  </ul>
                </template>
              </div>
            </article>
          </div>
        </section>

        <!-- AI 次數一覽（從上面每一項的 ai 欄位自動產生） -->
        <section v-if="aiRows.length" id="help-ai-table" class="mt-8 scroll-mt-40 md:scroll-mt-32" data-help-section="ai-table" data-test="help-ai-table">
          <h2 class="text-lg md:text-xl font-black flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-[#5B3F7A] text-white flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-table-list" /></span>
            AI 次數一覽
          </h2>
          <p class="mt-1.5 text-sm text-[#6E695F]">用 App 提供的 AI 時，每人每天有次數上限（預設 50 次）；呼叫失敗不扣次數。用自己的金鑰則看 Google 的額度。</p>
          <div class="mt-3 rounded-2xl bg-white border border-[#EEE8D8] overflow-hidden">
            <button
              v-for="r in aiRows"
              :key="r.id"
              type="button"
              class="w-full px-4 py-2.5 flex items-start gap-3 text-left text-sm border-b border-[#F3EEE1] last:border-b-0 hover:bg-[#FFFBEF]"
              @click="openFeature(r.id)"
            >
              <span class="flex-1 min-w-0">
                <span class="font-bold">{{ r.title }}</span>
                <span class="block text-[11px] text-[#8A8375]">{{ r.sectionTitle }}</span>
              </span>
              <span class="text-right text-[13px] text-[#5B3F7A] font-bold max-w-[50%]">{{ r.ai }}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import HelpShots from '../components/HelpShots.vue'
import ScrollRow from '../components/ScrollRow.vue'
import VersionTag from '../components/fools/VersionTag.vue'
import { useTripStore } from '../stores/trip'
import { fools } from '../composables/useFools'
import { INTRO_SECONDS, HELP_SECTIONS, HELP_TAGS, allHelpFeatures, matchesHelp, type HelpTag } from '../data/helpContent'
import { HELP_SHOTS } from '../data/helpShots'

const appName = '阿琵出發'

const store = useTripStore()
const route = useRoute()
const scroller = ref<HTMLElement | null>(null)
const query = ref('')
const tagFilter = ref<HelpTag | null>(null)
const filterTags: HelpTag[] = ['ai', 'companions', 'login']
const opened = ref(new Set<string>())
const highlight = ref<string | null>(null)
const activeSection = ref(HELP_SECTIONS[0].id)

const filtering = computed(() => !!query.value.trim() || !!tagFilter.value)

const visibleSections = computed(() =>
  HELP_SECTIONS.map(s => ({
    ...s,
    features: s.features.filter(f =>
      (!f.secret || fools.found) &&
      matchesHelp(f, query.value) &&
      (!tagFilter.value || f.tags?.includes(tagFilter.value) || (tagFilter.value === 'ai' && !!f.ai))
    )
  })).filter(s => s.features.length)
)

const aiRows = computed(() => (filtering.value ? [] : allHelpFeatures().filter(f => f.ai)))

const isOpen = (id: string) => opened.value.has(id)
function toggle(id: string) {
  const next = new Set(opened.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  opened.value = next
}
// 搜尋時把符合的都展開
watch(query, q => {
  if (!q.trim()) return
  opened.value = new Set(visibleSections.value.flatMap(s => s.features.map(f => f.id)))
})

function scrollToEl(id: string) {
  nextTick(() => {
    const el = document.getElementById(id)
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  })
}

function goSection(id: string) {
  activeSection.value = id
  scrollToEl(`help-${id}`)
}

function openFeature(id: string) {
  query.value = ''
  tagFilter.value = null
  opened.value = new Set([...opened.value, id])
  highlight.value = id
  const sec = HELP_SECTIONS.find(s => s.features.some(f => f.id === id))
  if (sec) activeSection.value = sec.id
  scrollToEl(`help-f-${id}`)
}

// /help?f=<功能 id> 直接打開那一項（之後各頁的「？」可以連過來）
function openFromQuery() {
  const f = route.query.f
  if (typeof f === 'string' && allHelpFeatures().some(x => x.id === f && (!x.secret || fools.found))) openFeature(f)
}
onMounted(openFromQuery)
watch(() => route.query.f, openFromQuery)

// 捲動時更新目前章節
function onScroll() {
  const root = scroller.value
  if (!root) return
  const top = root.getBoundingClientRect().top + 160
  let current: string | undefined = visibleSections.value[0]?.id
  root.querySelectorAll<HTMLElement>('[data-help-section]').forEach(el => {
    if (el.getBoundingClientRect().top <= top) current = el.dataset.helpSection
  })
  if (current) activeSection.value = current
}
onMounted(() => scroller.value?.addEventListener('scroll', onScroll, { passive: true }))
</script>
