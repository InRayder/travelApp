import { ref } from 'vue'
import { useNotificationStore } from '../../stores/notification'

/** 按了要存的按鈕：存的時候不能再按，失敗就說一聲 */
export function useAct() {
  const busy = ref(false)
  const run = async (f: () => Promise<unknown> | undefined): Promise<boolean> => {
    if (busy.value) return false
    busy.value = true
    try { await f(); return true } catch (e) { useNotificationStore().add((e as Error).message, 'error', 6000); return false } finally { busy.value = false }
  }
  return { busy, run }
}
