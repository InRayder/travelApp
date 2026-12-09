import { onMounted, onUnmounted, watch } from 'vue'
import { useTripStore } from '../stores/trip'
import { findGuideImages, type ImageCandidate } from '../services/guideImages'

// 這次開 App 已經查過的（不管有沒有找到），避免重複查
const tried = new Set<string>()

/**
 * 攻略頁打開時，幫還沒有封面圖的攻略自動找一張（維基百科、Wikimedia Commons）。
 * 一次查一篇，找到的累積起來一起寫入；沒有編輯權限就不查。
 */
export function useGuideImageAutofill() {
    const store = useTripStore()
    let controller: AbortController | null = null
    let running = false

    const run = async () => {
        if (running || !store.canEditTrip || typeof navigator !== 'undefined' && navigator.onLine === false) return
        running = true
        controller = new AbortController()
        const found: Record<string, ImageCandidate> = {}
        try {
            const todo = Object.entries(store.attractionGuides).filter(([key, g]) => !g.thumbnail_url && !tried.has(`${store.id}|${key}`))
            for (const [key, g] of todo.slice(0, 12)) {
                tried.add(`${store.id}|${key}`)
                const list = await findGuideImages(key, { place: g.location?.name, lang: store.destination.lang, signal: controller.signal })
                if (list[0]) found[key] = list[0]
            }
        } catch (e) {
            if (!controller.signal.aborted) console.warn('找攻略圖片失敗', e)
        } finally {
            running = false
            if (Object.keys(found).length) store.setGuideImages(found)
        }
    }

    onMounted(run)
    watch(() => Object.keys(store.attractionGuides).length, () => run())
    onUnmounted(() => controller?.abort())
}
