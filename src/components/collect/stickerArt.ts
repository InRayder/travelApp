/** 貼紙的圖比較大，第一次用到才載入；載好之後就能直接拿來畫 */
import { shallowRef } from 'vue'
import type { StickerInfo } from '../../utils/badge'

type Draw = (s: StickerInfo) => string
const draw = shallowRef<Draw | null>(null)
let loading: Promise<Draw> | null = null
export function loadStickerArt(): Promise<Draw> {
    loading ||= import('../../utils/badgeSvg').then(m => (draw.value = m.badgeSvg)).catch(e => { loading = null; throw e })
    return loading
}
/** 還沒載好是空字串 */
export const stickerSvg = (s: StickerInfo) => draw.value?.(s) || ''
