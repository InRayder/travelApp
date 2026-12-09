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
          <section v-for="g in groups" :key="g.name" class="flex flex-col gap-1" :data-test="`tpl-group-${g.name}`">
            <h4 class="text-sm font-black text-[#55504A] flex items-center gap-2">
              {{ g.name }}
              <span v-if="g.name.startsWith('共用')" class="text-xs font-normal text-[#8A8478]">一組帶一份，加進清單後可以指定誰帶</span>
            </h4>
            <label v-for="it in g.items" :key="it.text" class="flex items-start gap-3 py-1.5 cursor-pointer" :class="it.exists ? 'opacity-50' : ''">
              <input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422]" :checked="it.exists || picked.has(it.text)" :disabled="it.exists" @change="toggle(it.text)" />
              <span class="flex-1 min-w-0 text-[15px] leading-snug">
                {{ it.text }}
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
import { CATEGORY_IDS, CATEGORY_ORDER, buildTemplate, detectCtx, norm, seasonLabel, type Season, type TemplateCtx } from '../data/checklistTemplates'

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

const detect = () => detectCtx({ dest: store.settings.destination?.id || 'jp', startDate: store.startDate, days: store.days, people: store.travelers.length })
const ctx = reactive<TemplateCtx>(detect())
const picked = ref(new Set<string>())

const existing = computed(() => new Set(store.checklists.flatMap(c => c.items.map(i => norm(i.text)))))
const items = computed(() => buildTemplate({ ...ctx }).map(i => ({ ...i, exists: existing.value.has(norm(i.text)) })))
const groups = computed(() => CATEGORY_ORDER
  .map(name => ({ name, items: items.value.filter(i => i.category === name) }))
  .filter(g => g.items.length))

watch(() => props.isOpen, open => {
  if (!open) return
  Object.assign(ctx, detect())
})
// 情境一改就重新全選（已在清單的除外）
watch(items, list => { picked.value = new Set(list.filter(i => !i.exists).map(i => i.text)) }, { immediate: true })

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
