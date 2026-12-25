<template>
  <!-- 一開始就擋住點擊，但先不顯示；很快就好的操作不會閃一下 -->
  <Teleport to="body">
    <div v-if="job" ref="el" class="wait fixed inset-0 z-[99999] flex flex-col outline-none" :class="visible ? 'wait-on' : 'cursor-progress'"
      role="alertdialog" aria-modal="true" :aria-label="job.title" :aria-busy="!!currentWait" tabindex="-1" data-test="wait-overlay" :data-visible="visible">
      <template v-if="visible">
        <div class="flex-[3] min-h-0 flex flex-col items-center justify-end text-center px-6 pb-3 sm:pb-8 pt-[env(safe-area-inset-top)] text-[#20303A]" role="status">
          <p class="text-2xl font-black leading-snug">{{ job.title }}</p>
          <p class="mt-1 text-base leading-snug max-w-[22em]" data-test="wait-note">{{ note }}</p>
        </div>
        <FlightScene busy full class="shrink-0" />
        <div class="flex-[2] min-h-0 bg-[#7FA56C] flex justify-center items-center px-6 pb-[env(safe-area-inset-bottom)]">
          <button v-if="canLeave" type="button" class="h-12 px-6 rounded-xl bg-white text-[#2E2C29] font-bold shadow-md" data-test="wait-leave" @click="leaveWait">先回去，讓它繼續</button>
        </div>
      </template>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { currentWait, leaveWait, type WaitJob } from '../composables/useWait'

/** 多久還沒好才顯示；顯示後至少留多久；多久之後可以先離開 */
const SHOW_AFTER = 400, KEEP = 700, LEAVE_AFTER = 8000

const FlightScene = defineAsyncComponent(() => import('./mascot/FlightScene.vue'))
const el = ref<HTMLElement | null>(null)
const job = ref<WaitJob | null>(null)
const visible = ref(false), slow = ref(false), online = ref(true)
let shownAt = 0, before: HTMLElement | null = null
let showTimer = 0, leaveTimer = 0, hideTimer = 0

const canLeave = computed(() => slow.value || !online.value)
const note = computed(() => !online.value ? '現在沒有網路，連上後會繼續'
  : slow.value && !job.value?.long ? '比平常久一點，可能是網路比較慢' : job.value?.note || '請先不要關掉 App')
const checkOnline = () => { online.value = navigator.onLine !== false }

/** 鍵盤也擋住，只留「先回去」按得到 */
const onKey = (e: KeyboardEvent) => {
  const leave = el.value?.querySelector<HTMLElement>('[data-test="wait-leave"]')
  if (leave && e.target === leave && (e.key === 'Enter' || e.key === ' ')) return
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'Tab') (leave || el.value)?.focus()
}

const close = () => {
  clearTimeout(showTimer); clearTimeout(leaveTimer); clearTimeout(hideTimer)
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('online', checkOnline)
  window.removeEventListener('offline', checkOnline)
  job.value = null
  visible.value = slow.value = false
  if (before?.isConnected) before.focus({ preventScroll: true })
  before = null
}

const open = (j: WaitJob) => {
  clearTimeout(hideTimer)
  const first = !job.value
  job.value = j
  slow.value = false
  clearTimeout(leaveTimer)
  leaveTimer = window.setTimeout(() => { slow.value = true }, LEAVE_AFTER)
  if (!first) return
  checkOnline()
  before = document.activeElement as HTMLElement | null
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('online', checkOnline)
  window.addEventListener('offline', checkOnline)
  showTimer = window.setTimeout(() => { visible.value = true; shownAt = Date.now() }, SHOW_AFTER)
  void nextTick(() => el.value?.focus({ preventScroll: true }))
}

watch(currentWait, (j, old) => {
  if (j) { if (j.id !== old?.id || !job.value) open(j) }
  else if (job.value) {
    const left = visible.value && !canLeave.value ? KEEP - (Date.now() - shownAt) : 0
    clearTimeout(showTimer)
    clearTimeout(hideTimer)
    if (left > 0) hideTimer = window.setTimeout(close, left)
    else close()
  }
}, { immediate: true, flush: 'sync' })

onBeforeUnmount(close)
</script>

<style scoped>
.wait-on { background: #BFE0EC; animation: wait-in .2s ease-out; }
@keyframes wait-in { from { opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .wait-on { animation: none } }
</style>
