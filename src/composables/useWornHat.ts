import { shallowRef, watch } from 'vue'
import { wearing } from '../services/wardrobe'

/** 今天頁的阿琵也戴衣櫃裡現在那頂帽子；戴斗笠時不用載入衣櫃的圖 */
export function useWornHat() {
    const wearHat = shallowRef((svg: string) => svg)
    watch(() => wearing.value.on.hat, async hat => {
        if (hat === 'bamboo') { wearHat.value = s => s; return }
        try {
            const { swapHat } = await import('../components/mascot/doll')
            if (wearing.value.on.hat === hat) wearHat.value = s => swapHat(s, hat)
        } catch (e) { console.warn('[today] 帽子載不到', e) }
    }, { immediate: true })
    return wearHat
}
