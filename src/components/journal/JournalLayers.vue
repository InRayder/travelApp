<template>
  <!-- 圖層：最上面那一列就是蓋在最上層的 -->
  <div class="flex flex-col gap-2">
    <div class="jp-row no-scrollbar" role="group" aria-label="拖曳時對齊">
      <button type="button" class="jp-chip" :aria-pressed="desk.ui.aid.guides" data-test="journal-guides" @click="desk.setAid({ guides: !desk.ui.aid.guides })">對齊參考線</button>
      <button type="button" class="jp-chip" :aria-pressed="desk.ui.aid.grid" data-test="journal-layer-grid" @click="desk.setAid({ grid: !desk.ui.aid.grid })">貼齊格點</button>
    </div>
    <button type="button" class="jp-chip self-start" :aria-pressed="desk.ui.tapToTop" data-test="journal-tap-top" @click="desk.setTapToTop(!desk.ui.tapToTop)">點到就移到最上面：{{ desk.ui.tapToTop ? '開' : '關' }}</button>
    <ul v-if="rows.length" ref="listEl" class="flex flex-col gap-1">
      <li v-for="i in rows" :key="i.id" class="lay-row" :class="{ on: i.id === desk.ui.sel, dragging: drag?.id === i.id }" data-test="journal-layer">
        <button type="button" class="flex-1 min-w-0 h-12 px-2 flex items-center gap-2.5 text-left" :aria-pressed="i.id === desk.ui.sel" @click="desk.pick(i.id)">
          <span class="lay-thumb"><JournalThumb :item="i" :fileUrl="fileUrl" /></span>
          <span class="truncate text-sm font-bold">{{ itemLabel(i, iconName) }}</span>
        </button>
        <button type="button" class="w-11 h-11 shrink-0" :class="i.lk ? 'text-[#B5302A]' : 'text-[#8A8375]'" :aria-pressed="!!i.lk" :aria-label="i.lk ? '解鎖' : '鎖住'" @click="desk.toggleLock(i.id)"><font-awesome-icon :icon="i.lk ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'" /></button>
        <button type="button" class="w-11 h-11 shrink-0 touch-none cursor-grab text-[#6B665C]" aria-label="拖曳換順序，也可用上下鍵"
          @pointerdown="start($event, i.id)" @pointermove="move" @pointerup="end" @pointercancel="drag = null" @keydown.up.prevent="step(i.id, 1)" @keydown.down.prevent="step(i.id, -1)"><font-awesome-icon icon="fa-solid fa-bars" /></button>
      </li>
    </ul>
    <p v-else class="jp-note">這一頁還沒有東西。</p>
    <p v-if="rows.length > 1" class="jp-note">最上面那一列就是蓋在最上層的。拖右邊的三條線換順序。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { itemLabel } from '../../utils/journal'
import { iconName } from './itemDom'
import type { JournalDesk } from './desk'
import JournalThumb from './JournalThumb.vue'

const props = defineProps<{ desk: JournalDesk; fileUrl: (id: string) => string }>()
const listEl = ref<HTMLElement | null>(null)
/** 拖曳中：to 是清單上的第幾列（0 在最上面） */
const drag = ref<{ id: string; pointer: number; to: number } | null>(null)

const top = computed(() => (props.desk.ui.rev, props.desk.ui.cur, [...props.desk.page.items].reverse().map(i => ({ ...i }))))
const rows = computed(() => {
  const d = drag.value, l = [...top.value], n = d ? l.findIndex(i => i.id === d.id) : -1
  if (d && n >= 0) l.splice(d.to, 0, ...l.splice(n, 1))
  return l
})
const depth = (row: number) => top.value.length - 1 - row
function start(e: PointerEvent, id: string) {
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag.value = { id, pointer: e.pointerId, to: top.value.findIndex(i => i.id === id) }
}
function move(e: PointerEvent) {
  const d = drag.value, el = listEl.value, first = el?.firstElementChild as HTMLElement | null
  if (!d || !el || !first || d.pointer !== e.pointerId) return
  const to = Math.floor((e.clientY - el.getBoundingClientRect().top) / (first.offsetHeight + 4))
  d.to = Math.max(0, Math.min(top.value.length - 1, to))
}
function end() {
  const d = drag.value
  drag.value = null
  if (d) props.desk.moveLayer(d.id, depth(d.to))
}
const step = (id: string, d: 1 | -1) => props.desk.moveLayer(id, depth(top.value.findIndex(i => i.id === id)) + d)
</script>

<style scoped>
.lay-row { display: flex; align-items: center; border-radius: 12px; background: #fff; border: 1.5px solid #DDD6C4; }
.lay-row.on { background: #FFF3C9; border-color: #E6B422; }
.lay-row.dragging { position: relative; z-index: 2; box-shadow: 0 5px 14px #0004; }
.lay-thumb { width: 40px; height: 40px; flex: none; border-radius: 7px; background: #EFEADB; overflow: hidden; }
</style>
