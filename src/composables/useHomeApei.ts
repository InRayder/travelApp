import { computed, shallowRef, watch } from 'vue'
import { homeBack } from '../services/homeBack'
import { homeBg, homeLook, homeOutfit } from '../services/wardrobe'
import { outfitKey, STARTER } from '../utils/wardrobe'

/**
 * 主畫面的阿琵穿什麼：今天頁的插圖、左上角頭像、手機中間的按鈕共用。
 * 沒存過、還是一開始那一套時用原本畫好的圖，不用載入衣櫃（檔案不小）。
 */
const custom = computed(() => !!homeLook.value || outfitKey(homeOutfit.value) !== outfitKey(STARTER))
const kit = shallowRef<typeof import('../components/mascot/doll') | null>(null)
/** 選了衣櫃的背景、存過穿搭、或換過背景，才用衣櫃的背景 */
const scenic = computed(() => homeBack.value === 'wardrobe' || !!homeLook.value || homeBg.value !== 'meadow')
const back = shallowRef<typeof import('../components/mascot/backdrop') | null>(null)
let started = false

export function useHomeApei() {
    if (!started) {
        started = true
        watch(custom, async on => {
            if (!on || kit.value) return
            try { kit.value = await import('../components/mascot/doll') } catch (e) { console.warn('[apei] 衣櫃的圖載不到', e) }
        }, { immediate: true })
        watch(scenic, async on => {
            if (!on || back.value) return
            try { back.value = await import('../components/mascot/backdrop') } catch (e) { console.warn('[apei] 背景的圖載不到', e) }
        }, { immediate: true })
    }
    const ready = computed(() => (custom.value ? kit.value : null))
    return {
        /** 插圖裡的阿琵：換上帽子、眼鏡和圍巾 */
        dress: computed(() => { const k = ready.value, on = homeOutfit.value; return (svg: string) => (k ? k.dressScene(svg, on) : svg) }),
        /** 整隻阿琵；還是原本那套就回傳空的，用原本的圖 */
        doll: computed(() => ready.value?.dollInner(homeOutfit.value, true) || ''),
        /** 衣櫃的背景（362×280）；沒換過是空的，維持黃色 */
        backdrop: computed(() => (scenic.value && back.value ? back.value.backdropStill(homeBg.value) : '')),
        /** 下雨的頭像自己有傘，手上的就不畫 */
        dollInRain: computed(() => ready.value?.dollInner({ ...homeOutfit.value, hand: undefined }, true) || ''),
    }
}
