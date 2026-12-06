import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

/**
 * 版面模式 (Layout Mode)
 * - phone：寬度 < 768px，維持原本手機版面
 * - tablet-portrait：768px 以上且直向（iPad 直向，地圖優先＋底部抽屜）
 * - tablet-landscape：768px 以上且橫向（iPad 橫向／桌面，側欄主從分割）
 */
export type LayoutMode = 'phone' | 'tablet-portrait' | 'tablet-landscape'

export const TABLET_MIN_WIDTH = 768

export function resolveLayoutMode(width: number, height: number): LayoutMode {
  if (width < TABLET_MIN_WIDTH) return 'phone'
  return width >= height ? 'tablet-landscape' : 'tablet-portrait'
}

const width = ref(typeof window !== 'undefined' ? window.innerWidth : 390)
const height = ref(typeof window !== 'undefined' ? window.innerHeight : 844)
let listeners = 0
const onResize = () => {
  width.value = window.innerWidth
  height.value = window.innerHeight
}

export function useLayoutMode() {
  onMounted(() => {
    if (listeners++ === 0) {
      window.addEventListener('resize', onResize)
      window.addEventListener('orientationchange', onResize)
    }
    onResize()
  })
  onBeforeUnmount(() => {
    if (--listeners === 0) {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  })
  const mode = computed(() => resolveLayoutMode(width.value, height.value))
  const isPhone = computed(() => mode.value === 'phone')
  return { mode, isPhone, width, height }
}
