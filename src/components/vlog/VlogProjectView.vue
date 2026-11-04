<template>
  <div>
    <div class="sticky top-0 z-30 backdrop-blur px-4 pt-4 pb-3 border-b" :class="dark ? 'bg-[#0b0b0f]/90 border-white/5 text-white' : 'bg-[#f6f4f0]/90 border-zinc-200'">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <button type="button" class="text-[11px]" :class="dark ? 'text-zinc-500' : 'text-zinc-400'" @click="emit('back')">‹ 我的 Vlog</button>
          <h1 class="text-lg font-bold truncate">{{ project.name }}<span v-if="project.mode === 'quick' && !project.name.includes('隨拍')" class="text-[10px] align-middle ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">隨拍</span></h1>
        </div>
        <div class="flex gap-2 shrink-0">
          <button type="button" class="text-xs px-3 py-1.5 rounded-full border" :class="chip" @click="openGuide()">📖 小百科</button>
          <button type="button" class="text-xs px-3 py-1.5 rounded-full border" :class="chip" aria-label="設定" @click="settingsOpen = true">{{ VLOG_STYLES[project.style].emoji }} {{ project.ratio }} · {{ VLOG_LENGTHS[project.length].label }}</button>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-3">
        <div class="flex-1 h-1.5 rounded-full overflow-hidden" :class="dark ? 'bg-white/10' : 'bg-zinc-200'"><div class="h-full bg-gradient-to-r from-rose-500 to-orange-500" :style="{ width: pct + '%' }"></div></div>
        <span class="text-[11px] text-zinc-400">{{ done }}/{{ total }}</span>
        <button v-if="tab === 'shoot'" type="button" class="text-[11px] px-2 py-0.5 rounded-full border" :class="dark ? 'bg-white/10 border-white/10 text-amber-300' : 'bg-white border-zinc-200 text-zinc-500'" :aria-pressed="dark" title="暗色畫面在戶外或夜間比較不刺眼" @click="vlog.setShootDark(!vlog.prefs.shootDark)">{{ dark ? '🌙 夜間模式' : '☀️ 一般模式' }}</button>
        <label class="flex items-center gap-1 text-[11px]" :class="dark ? 'text-zinc-400' : 'text-zinc-500'">
          <input type="checkbox" class="accent-orange-500" :checked="vlog.prefs.directorMode" @change="vlog.setDirectorMode(($event.target as HTMLInputElement).checked)" /> 導演模式
        </label>
      </div>
      <div class="mt-3 grid grid-cols-3 gap-1 p-1 rounded-2xl" :class="dark ? 'bg-white/5' : 'bg-zinc-200/60'">
        <button v-for="[k, icon, label] in TABS" :key="k" type="button" class="py-2 rounded-xl text-xs font-bold transition"
          :class="tab === k ? (dark ? 'bg-zinc-800 text-orange-400' : 'bg-white text-orange-600 shadow-sm') : (dark ? 'text-zinc-500' : 'text-zinc-500')"
          @click="setTab(k)">{{ icon }} {{ label }}</button>
      </div>
    </div>

    <VlogPlanTab v-if="tab === 'plan'" :project="project" :director="vlog.prefs.directorMode" />
    <VlogShootTab v-else-if="tab === 'shoot'" :project="project" :dark="dark" />
    <VlogEditTab v-else :project="project" />

    <VlogSheet :open="settingsOpen" @close="settingsOpen = false">
      <h3 class="font-bold">這支 Vlog</h3>
      <label class="block text-xs text-zinc-500 mt-3">名稱</label>
      <input v-model="project.name" class="w-full mt-1 bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-orange-400" @change="vlog.touch(project.id)" />
      <div class="text-xs text-zinc-500 mt-3">{{ VLOG_STYLES[project.style].emoji }} {{ VLOG_STYLES[project.style].name }} · {{ project.ratio }} · {{ VLOG_LENGTHS[project.length].label }} · {{ project.gen === 'ai' ? 'AI 生成' : '模板生成' }}</div>
      <button type="button" class="w-full mt-4 py-3 rounded-2xl bg-zinc-100 text-zinc-800 text-sm" @click="settingsOpen = false; emit('derive', project.id)">🔁 用這支延伸另一個版本（例如 16:9 YouTube 版）</button>
      <button type="button" class="w-full mt-2 py-3 rounded-2xl bg-red-50 text-red-500 text-sm" @click="settingsOpen = false; confirmOpen = true">刪除這支 Vlog</button>
    </VlogSheet>

    <ConfirmModal
      :isOpen="confirmOpen"
      title="刪除這支 Vlog？"
      :message="`「${project.name}」的分鏡和速記會被刪除（行程不受影響）。`"
      confirmText="刪除"
      type="danger"
      @close="confirmOpen = false"
      @confirm="remove"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { VlogProject } from '../../stores/trip'
import { useVlogStore } from '../../stores/vlog'
import { VLOG_LENGTHS, VLOG_STYLES } from '../../data/vlog/meta'
import { openGuide, scrollVlogTop, vlogUi } from '../../composables/useVlogUi'
import ConfirmModal from '../ConfirmModal.vue'
import VlogPlanTab from './VlogPlanTab.vue'
import VlogShootTab from './VlogShootTab.vue'
import VlogEditTab from './VlogEditTab.vue'
import VlogSheet from './VlogSheet.vue'

type Tab = 'plan' | 'shoot' | 'edit'
const TABS: [Tab, string, string][] = [['plan', '🗂️', '規劃'], ['shoot', '🎥', '拍攝'], ['edit', '✂️', '剪輯包']]

const props = defineProps<{ project: VlogProject; initialTab?: Tab }>()
const emit = defineEmits<{ back: []; derive: [id: string]; tab: [tab: Tab] }>()
const vlog = useVlogStore()
const settingsOpen = ref(false)
const tab = ref<Tab>(props.initialTab || (props.project.mode === 'quick' ? 'shoot' : 'plan'))
const dark = computed(() => tab.value === 'shoot' && vlog.prefs.shootDark)
const chip = computed(() => (dark.value ? 'bg-white/5 border-white/10' : 'bg-white border-zinc-200'))
watch(dark, d => { vlogUi.dark = d }, { immediate: true })

const shots = computed(() => props.project.chapters.flatMap(c => c.scenes.flatMap(s => s.shots)))
const total = computed(() => shots.value.length)
const done = computed(() => shots.value.filter(s => s.status === 'done').length)
const pct = computed(() => (total.value ? (done.value / total.value) * 100 : 0))

function setTab(t: Tab) { tab.value = t; emit('tab', t); scrollVlogTop() }

const confirmOpen = ref(false)
function remove() {
  confirmOpen.value = false
  vlog.deleteProject(props.project.id)
  emit('back')
}
</script>
