import { onBeforeUnmount, ref } from 'vue'
import type { Router } from 'vue-router'

/** 換頁的程式還在下載時為 true；很快就換好的（delay 毫秒內）不顯示，避免閃一下 */
export function useRouteLoading(router: Router, delay = 150) {
  const loading = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null
  const stop = () => {
    if (timer) clearTimeout(timer)
    timer = null
    loading.value = false
  }
  const offs = [
    router.beforeEach(() => {
      stop()
      timer = setTimeout(() => { loading.value = true }, delay)
    }),
    router.afterEach(stop),
    router.onError(stop),
  ]
  onBeforeUnmount(() => { stop(); offs.forEach(off => off()) })
  return loading
}
