import { describe, expect, it } from 'vitest'
import { fitPixels, KEEP_BYTES, keepsOriginal, MAX_PIXELS, zoomWidth } from '../ticketImage'

describe('票券圖片', () => {
    it('手機截圖不用縮', () => { expect(fitPixels(1179, 2556, MAX_PIXELS)).toEqual([1179, 2556]) })
    it('很高的長截圖，寬度還夠看清楚字', () => {
        const [w, h] = fitPixels(1080, 12000, MAX_PIXELS)
        expect(w).toBeGreaterThan(700)
        expect(w * h).toBeLessThan(MAX_PIXELS * 1.01)
    })
    it('小的 PNG 留原圖；太大或 HEIC 要轉', () => {
        expect(keepsOriginal({ type: 'image/png', size: 500_000 })).toBe(true)
        expect(keepsOriginal({ type: 'image/png', size: KEEP_BYTES + 1 })).toBe(false)
        expect(keepsOriginal({ type: 'image/heic', size: 500_000 })).toBe(false)
    })
    it('放大：手機截圖變兩倍，長截圖至少滿版', () => {
        expect(zoomWidth({ w: 1179, h: 2556 }, { w: 390, h: 700 })).toBe(646)
        expect(zoomWidth({ w: 1080, h: 12000 }, { w: 390, h: 700 })).toBe(390)
    })
})
