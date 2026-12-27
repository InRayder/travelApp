import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** 給人看、給人掃的時候螢幕不要自己暗掉；瀏覽器不支援就算了。切到別的 App 會自動失效，回來再要一次。回傳手機是不是不肯（省電模式、不支援） */
export function useStayAwake(showing: Ref<boolean>) {
    let lock: { release(): Promise<void> } | null = null
    const refused = ref(false)
    async function ask() {
        if (!showing.value || document.visibilityState !== 'visible') return
        try {
            const got = await navigator.wakeLock?.request('screen')
            refused.value = !got
            if (!got) return
            if (showing.value) lock = got
            else void got.release()
        } catch { refused.value = true /* 省電模式會拒絕 */ }
    }
    function stop() {
        document.removeEventListener('visibilitychange', ask)
        void lock?.release().catch(() => {})
        lock = null
    }
    watch(showing, on => {
        stop()
        if (!on) return
        document.addEventListener('visibilitychange', ask)
        void ask()
    })
    onBeforeUnmount(stop)
    return refused
}
