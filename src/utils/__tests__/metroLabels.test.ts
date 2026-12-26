import { describe, expect, it } from 'vitest'
import { firstClear } from '../metroLabels'

const VIEW = { x: 400, y: 300 }

describe('捷運標籤擺放', () => {
    it('第一個位置被圖釘擋住就換下一個', () => {
        const pin = { x: 100, y: 100, w: 34, h: 50 }
        expect(firstClear([[100, 100], [100, 200]], 80, 26, [pin], VIEW)).toEqual({ x: 100, y: 200, w: 80, h: 26 })
    })

    it('不會超出畫面，都放不下就不寫', () => {
        expect(firstClear([[10, 100], [390, 100], [200, 295]], 80, 26, [], VIEW)).toBeNull()
    })
})
