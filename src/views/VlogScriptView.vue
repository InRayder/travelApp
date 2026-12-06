<template>
  <div data-vlog-scroll class="h-full overflow-y-auto transition-colors" :class="screen.kind === 'project' && vlogUi.dark ? 'bg-[#0b0b0f]' : 'bg-[#f6f4f0] text-zinc-800'">
    <div class="max-w-md md:max-w-2xl mx-auto">
      <VlogHome v-if="screen.kind === 'home'" @create="go({ kind: 'wizard', mode: 'plan' })" @quick="go({ kind: 'wizard', mode: 'quick' })" @open="id => go({ kind: 'project', id })" />
      <VlogWizard v-else-if="screen.kind === 'wizard'" :key="wizardKey" :mode="screen.mode" :parent-id="screen.parentId" @cancel="go({ kind: 'home' })" @done="id => go({ kind: 'project', id })" />
      <VlogProjectView
        v-else-if="project"
        :key="project.id"
        :project="project"
        :initial-tab="initialTab"
        @back="go({ kind: 'home' })"
        @derive="id => go({ kind: 'wizard', mode: 'plan', parentId: id })"
        @tab="t => router.replace({ query: { ...route.query, tab: t } })"
      />
      <div v-else class="px-5 pt-16 text-center">
        <p class="text-sm text-zinc-500">找不到這支 Vlog（可能已刪除，或屬於其他行程）</p>
        <button type="button" class="mt-4 px-4 py-2 rounded-xl bg-white border border-zinc-200 text-sm" @click="go({ kind: 'home' })">‹ 回到我的 Vlog</button>
      </div>
    </div>
    <VlogGuide />
    <CameraSimSheet :ratio="project?.ratio || '9:16'" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip'
import { useVlogStore } from '../stores/vlog'
import { scrollVlogTop, vlogUi } from '../composables/useVlogUi'
import VlogHome from '../components/vlog/VlogHome.vue'
import VlogWizard from '../components/vlog/VlogWizard.vue'
import VlogProjectView from '../components/vlog/VlogProjectView.vue'
import VlogGuide from '../components/vlog/VlogGuide.vue'
import CameraSimSheet from '../components/vlog/CameraSimSheet.vue'

type Screen = { kind: 'home' } | { kind: 'wizard'; mode: 'plan' | 'quick'; parentId?: string } | { kind: 'project'; id: string }

const route = useRoute()
const router = useRouter()
const trip = useTripStore()
const vlog = useVlogStore()

// 切換行程時重新讀取該行程的 Vlog
watch(() => trip.id, id => vlog.load(id), { immediate: true })

// 用網址記住目前開著的專案和分頁（?project=<id>&tab=shoot），重新整理也不會跳回首頁
const screen = ref<Screen>(route.query.project ? { kind: 'project', id: String(route.query.project) } : { kind: 'home' })
const wizardKey = ref(0)
const initialTab = computed(() => {
  const t = route.query.tab
  return t === 'plan' || t === 'shoot' || t === 'edit' ? t : undefined
})
const project = computed(() => (screen.value.kind === 'project' ? vlog.projectById(screen.value.id) : undefined))

// 網址改變（例如瀏覽器上一頁、外部連結）時，畫面跟著切換
watch(() => route.query.project, id => {
  const cur = screen.value.kind === 'project' ? screen.value.id : undefined
  if (id && String(id) !== cur) screen.value = { kind: 'project', id: String(id) }
  else if (!id && screen.value.kind === 'project') screen.value = { kind: 'home' }
})

function go(s: Screen) {
  if (s.kind === 'wizard') wizardKey.value++
  screen.value = s
  vlogUi.dark = false
  router.replace({ query: s.kind === 'project' ? { project: s.id } : {} })
  scrollVlogTop()
}

onBeforeUnmount(() => {
  vlogUi.dark = false
  vlogUi.guide.open = false
  vlogUi.sim.open = false
})
</script>
