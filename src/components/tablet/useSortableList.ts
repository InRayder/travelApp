import { onMounted, onBeforeUnmount, watch, nextTick, type Ref } from 'vue'
// @ts-ignore
import Sortable from 'sortablejs'

/**
 * 平板版拖拉排序：拖完後把 DOM 還原，只回報新舊位置，交給 ItineraryView 既有的
 * handleDragEnd（含時間自動推移）處理資料，讓 Vue 自己重新渲染。
 */
export function useSortableList(el: Ref<HTMLElement | null>, deps: () => unknown, onMove: (oldIndex: number, newIndex: number) => void) {
  let instance: Sortable | null = null
  const init = () => {
    instance?.destroy()
    instance = null
    if (!el.value) return
    instance = new Sortable(el.value, {
      animation: 150,
      handle: '.drag-handle',
      draggable: '.sortable-item',
      delay: 120,
      delayOnTouchOnly: true,
      onEnd: (evt: any) => {
        const { oldIndex, newIndex, item, from } = evt
        if (oldIndex == null || newIndex == null || oldIndex === newIndex) return
        // 還原 DOM 位置
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] || null)
        onMove(oldIndex, newIndex)
      }
    })
  }
  onMounted(() => nextTick(init))
  watch(deps, () => nextTick(init))
  onBeforeUnmount(() => instance?.destroy())
}
