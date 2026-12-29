<template>
  <!-- 智慧清單範本：依目的地、季節、天數、旅伴推薦 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="checklist-template">
      <div class="absolute inset-0 bg-black/40" @click="emit('close')"></div>
      <div class="relative w-full sm:max-w-lg max-h-[92dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <span class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-list-check" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">智慧清單</h3>
            <p class="text-xs text-[#8A8478]">{{ ctxLine }}</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>

        <div class="px-5 pb-3 shrink-0 flex flex-col gap-2 border-b border-[#EDE6D3]">
          <div class="flex flex-wrap gap-1.5">
            <button v-for="s in SEASONS" :key="s" type="button" class="px-3 h-8 rounded-full text-[13px] font-bold border"
              :class="ctx.season === s ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'" @click="ctx.season = s">{{ seasonLabel(s) }}</button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button v-for="f in FLAGS" :key="f.key" type="button" class="px-3 h-8 rounded-full text-[13px] font-bold border flex items-center gap-1.5"
              :class="ctx[f.key] ? 'bg-[#E6B422] text-[#2E2C29] border-[#E6B422]' : 'bg-white border-[#EDE6D3] text-[#55504A]'"
              :data-test="`tpl-flag-${f.key}`" @click="ctx[f.key] = !ctx[f.key]">
              <font-awesome-icon :icon="f.icon" class="text-xs" />{{ f.label }}
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <!-- AI 再補充：依這趟的景點補規則想不到的東西 -->
          <div v-if="aiAvailable" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 flex items-center gap-3" data-test="tpl-ai">
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[#C99A12]" />
            <div class="flex-1 min-w-0 text-sm">
              <div class="font-bold">AI 再補充</div>
              <div class="text-xs text-[#8A8478]">
                <template v-if="ai.loading">看行程裡的景點中，大約 15 秒…</template>
                <template v-else-if="ai.error"><span class="text-[#B4533A]">{{ ai.error }}</span></template>
                <template v-else-if="ai.done">補了 {{ aiItems.length }} 項，標「AI」的就是</template>
                <template v-else>依這趟的景點補上規則想不到的（用 1 次 AI）</template>
              </div>
            </div>
            <button type="button" class="h-9 px-3 rounded-full bg-[#2E2C29] text-white text-xs font-bold shrink-0 disabled:opacity-50" :disabled="ai.loading" data-test="tpl-ai-run" @click="askAi">
              <font-awesome-icon v-if="ai.loading" icon="fa-solid fa-spinner" spin />{{ ai.loading ? '' : ai.done ? '再補一次' : '補充' }}
            </button>
          </div>

          <section v-for="g in groups" :key="g.name" class="flex flex-col gap-1" :data-test="`tpl-group-${g.name}`">
            <h4 class="text-sm font-black text-[#55504A] flex items-center gap-2">
              <span class="flex-1 min-w-0">
                {{ g.name }}
                <span v-if="g.name.startsWith('共用')" class="block text-xs font-normal text-[#8A8478]">一組帶一份，加進清單後點每項右邊的「誰帶」指定</span>
              </span>
              <button v-if="g.selectable" type="button" class="shrink-0 h-7 px-2.5 rounded-full border border-[#EDE6D3] bg-white text-xs font-bold text-[#55504A]"
                :data-test="`tpl-group-toggle-${g.name}`" @click="toggleGroup(g)">{{ g.allPicked ? '取消全選' : '全選' }}</button>
            </h4>
            <label v-for="it in g.items" :key="it.text" class="flex items-start gap-3 py-1.5 cursor-pointer" :class="it.exists ? 'opacity-50' : ''">
              <input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422]" :checked="it.exists || picked.has(it.text)" :disabled="it.exists" @change="toggle(it.text)" />
              <span class="flex-1 min-w-0 text-[15px] leading-snug">
                {{ it.text }}
                <span v-if="it.ai" class="ml-1 px-1.5 rounded bg-[#2E2C29] text-[#F3D06B] text-[10px] font-bold align-middle">AI</span>
                <span v-if="it.exists" class="ml-1 text-xs text-[#8A8478]">已在清單</span>
                <span v-else-if="it.why" class="ml-1 text-xs text-[#B88A0A]">{{ it.why }}</span>
              </span>
            </label>
          </section>
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" class="w-full h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!pickedCount || !store.canEditTrip" data-test="tpl-add" @click="add">
            {{ store.canEditTrip ? `加入 ${pickedCount} 項` : '沒有編輯權限' }}
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useTripStore } from '../stores/trip'
import { useNotificationStore } from '../stores/notification'
import { taskOf } from '../data/countdownTasks'
import { CATEGORY_IDS, CATEGORY_ORDER, buildTemplate, detectCtx, norm, seasonLabel, type Season, type TemplateCtx, type TemplateItem } from '../data/checklistTemplates'
import { stopsOf, suggestChecklist } from '../services/checklistAi'
import { toAiError } from '../services/geminiClient'
import { useAiAvailable } from '../composables/useAiAvailable'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'added', n: number): void }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const notify = useNotificationStore()

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
type FlagKey = 'kids' | 'elders' | 'drive' | 'onsen' | 'beach'
const FLAGS: { key: FlagKey; label: string; icon: string }[] = [
  { key: 'kids', label: '帶小孩', icon: 'fa-solid fa-child-reaching' },
  { key: 'elders', label: '帶長輩', icon: 'fa-solid fa-person-cane' },
  { key: 'drive', label: '自駕', icon: 'fa-solid fa-car' },
  { key: 'onsen', label: '溫泉', icon: 'fa-solid fa-hot-tub-person' },
  { key: 'beach', label: '海邊', icon: 'fa-solid fa-umbrella-beach' },
]

const detect = () => detectCtx({ dest: store.destination.id, startDate: store.startDate, days: store.days, people: store.travelers.length })
const ctx = reactive<TemplateCtx>(detect())
const picked = ref(new Set<string>())

/** 行前準備裡寫法不同的同一件事也算有了 */
const tasksHad = computed(() => new Set((store.checklists.find(c => c.id === 'pre-trip')?.items || []).map(i => taskOf(i.text)).filter(Boolean)))
const has = (i: TemplateItem) => existing.value.has(norm(i.text)) || (i.category === '行前準備' && tasksHad.value.has(taskOf(i.text)))
const existing = computed(() => new Set(store.checklists.flatMap(c => c.items.map(i => norm(i.text)))))
const baseItems = computed(() => buildTemplate({ ...ctx }).map(i => ({ ...i, ai: false, exists: has(i) })))
const aiItems = ref<TemplateItem[]>([])
const items = computed(() => {
  const seen = new Set(baseItems.value.map(i => norm(i.text)))
  const extra = aiItems.value.filter(i => !seen.has(norm(i.text))).map(i => ({ ...i, ai: true, exists: has(i) }))
  return [...baseItems.value, ...extra]
})

const aiAvailable = useAiAvailable()
const ai = reactive({ loading: false, done: false, error: '' })
let aiCtl: AbortController | null = null
async function askAi() {
  aiCtl?.abort()
  aiCtl = new AbortController()
  ai.loading = true
  ai.error = ''
  try {
    const got = await suggestChecklist({
      place: store.destination.placeZh || store.destination.country,
      ctx: { ...ctx },
      stops: stopsOf(store.days),
      existing: [...store.checklists.flatMap(c => c.items.map(i => i.text)), ...items.value.map(i => i.text)],
    }, { config: store.settings.aiSettings || null, signal: aiCtl.signal })
    if (!got.length) throw new Error('AI 這次沒想到要補的，換個情境再試試')
    aiItems.value = [...aiItems.value, ...got]
    const s = new Set(picked.value)
    got.forEach(i => s.add(i.text))
    picked.value = s
    ai.done = true
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') ai.error = err.message
  } finally {
    ai.loading = false
  }
}
const groups = computed(() => CATEGORY_ORDER
  .map(name => {
    const list = items.value.filter(i => i.category === name)
    const open = list.filter(i => !i.exists)
    return { name, items: list, selectable: open.length > 0, allPicked: open.length > 0 && open.every(i => picked.value.has(i.text)), open }
  })
  .filter(g => g.items.length))
/** 群組全選／取消全選（已在清單的不動） */
const toggleGroup = (g: { allPicked: boolean; open: { text: string }[] }) => {
  const s = new Set(picked.value)
  g.open.forEach(i => (g.allPicked ? s.delete(i.text) : s.add(i.text)))
  picked.value = s
}

watch(() => props.isOpen, open => {
  if (!open) { aiCtl?.abort(); return }
  Object.assign(ctx, detect())
  aiItems.value = []
  Object.assign(ai, { loading: false, done: false, error: '' })
})
// 情境一改就重新全選（已在清單的除外；AI 補的保留勾選）
watch(baseItems, list => {
  const keepAi = aiItems.value.map(i => i.text).filter(t => picked.value.has(t))
  picked.value = new Set([...list.filter(i => !i.exists).map(i => i.text), ...keepAi])
}, { immediate: true })

const pickedCount = computed(() => items.value.filter(i => !i.exists && picked.value.has(i.text)).length)
const toggle = (t: string) => {
  const s = new Set(picked.value)
  if (s.has(t)) s.delete(t)
  else s.add(t)
  picked.value = s
}

const ctxLine = computed(() => {
  const d = store.destination
  return [d.placeZh || d.country, `${seasonLabel(ctx.season)}`, `${ctx.days} 天`, `${ctx.people} 人`].filter(Boolean).join('・')
})

function add() {
  const chosen = items.value.filter(i => !i.exists && picked.value.has(i.text))
  const n = store.addChecklistTemplate(CATEGORY_ORDER.map(name => ({
    id: CATEGORY_IDS[name], name, items: chosen.filter(i => i.category === name).map(i => i.text),
  })))
  notify.add(`加入 ${n} 項到清單`, 'success')
  emit('added', n)
  emit('close')
}
</script>
