import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** 這個元素有沒有在畫面上；捲出去就能停掉動畫。舊瀏覽器沒有 IntersectionObserver 時一律當作看得到 */
export function useOnScreen(el: Ref<Element | null>): Ref<boolean> {
    const seen = ref(true)
    let io: IntersectionObserver | null = null
    onMounted(() => {
        if (!el.value || typeof IntersectionObserver === 'undefined') return
        io = new IntersectionObserver(([e]) => { seen.value = e.isIntersecting })
        io.observe(el.value)
    })
    onBeforeUnmount(() => io?.disconnect())
    return seen
}
