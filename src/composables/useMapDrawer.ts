import { computed, nextTick, onMounted, ref, type Ref } from 'vue'
import { swallowClick } from '../utils/gesture'
import { buzz } from './usePhone'

/** full 只有內容，half 上面四成是地圖，peek 幾乎全是地圖 */
export type Snap = 'full' | 'half' | 'peek'
const ORDER: Snap[] = ['full', 'half', 'peek']
const TOP = 54

/** 手機「往下拉露出後面的地圖」：行程頁和攻略頁共用。peek：地圖最大時，抽屜露出來多高 */
export function useMapDrawer(root: Ref<HTMLElement | null>, peek: number, onSnap: (to: Snap) => void) {
    const snap = ref<Snap>('full')
    /** 地圖第一次露出來才載入 */
    const mapOn = ref(false)
    const full = ref(700)
    /** 日期列和導覽列一共占多高 */
    const dock = ref(150)
    const offs = computed(() => ({ full: TOP, half: Math.round(full.value * .42), peek: full.value - dock.value - peek }))
    const dragging = ref(false)
    const dragY = ref(0)
    const offset = computed(() => dragging.value ? dragY.value : offs.value[snap.value])
    const mapHeight = computed(() => offs.value[snap.value === 'peek' ? 'peek' : 'half'] + 24)

    function measure() {
        if (!root.value) return
        const r = root.value.getBoundingClientRect(), strip = document.querySelector('[data-test="day-strip"]')?.getBoundingClientRect()
        if (r.height) full.value = r.height
        dock.value = strip?.height ? Math.max(100, r.bottom - strip.top) : 104
    }
    function setSnap(to: Snap) {
        if (to === snap.value) return
        if (to !== 'full') mapOn.value = true
        snap.value = to
        void nextTick(() => onSnap(to))
    }
    let from = 0
    const dragStart = () => { from = offs.value[snap.value] }
    const dragBy = (dy: number) => {
        if (!dragging.value) { dragging.value = true; mapOn.value = true }
        dragY.value = Math.max(TOP, Math.min(offs.value.peek, from + dy))
    }
    function drop(dy: number) {
        const o = offs.value, at = ORDER.indexOf(snap.value)
        let to = ORDER.reduce((a, b) => Math.abs(o[b] - dragY.value) < Math.abs(o[a] - dragY.value) ? b : a)
        if (to === snap.value && Math.abs(dy) > 45) to = ORDER[Math.max(0, Math.min(2, at + Math.sign(dy)))]
        dragging.value = false
        swallowClick()
        if (to !== snap.value) { setSnap(to); buzz() }
    }
    /** 把手：給 track() 用 */
    let gy = 0, gdy = 0
    const grip = {
        down: (_x: number, y: number) => { gy = y; gdy = 0; dragStart() },
        move: (_x: number, y: number) => { if (!dragging.value && Math.abs(y - gy) < 6) return false; gdy = y - gy; dragBy(gdy); return true },
        up: () => { if (dragging.value) drop(gdy) },
    }
    const cycle = () => setSnap(snap.value === 'peek' ? 'half' : snap.value === 'half' ? 'full' : 'half')
    onMounted(measure)
    return { snap, mapOn, dock, dragging, offset, mapHeight, measure, setSnap, dragStart, dragBy, drop, grip, cycle }
}

/** 地圖最大時的小卡：滑到哪張就選哪張 */
export function useCaro(el: Ref<HTMLElement | null>, count: () => number, selected: () => number, pick: (i: number) => void) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const step = () => { const [a, b] = Array.from(el.value?.children || []) as HTMLElement[]; return a && b ? b.offsetLeft - a.offsetLeft : 1 }
    const scrollTo = (i: number, behavior: ScrollBehavior) => el.value?.scrollTo?.({ left: step() * i, behavior })
    const onScroll = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
            if (!el.value) return
            const i = Math.max(0, Math.min(count() - 1, Math.round(el.value.scrollLeft / step())))
            if (i !== selected()) { pick(i); buzz(6) }
        }, 90)
    }
    return { scrollTo, sync: () => scrollTo(selected(), 'auto'), onScroll, stop: () => clearTimeout(timer) }
}
