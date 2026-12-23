import { describe, it, expect } from 'vitest'
import { cropRect, stampDate } from '../stampDraw'

describe('印章裁切與日期', () => {
    it('裁切是正方形，拖到邊緣也不會超出照片', () => {
        expect(cropRect(1000, 600, .5, .5, 1)).toEqual({ x: 200, y: 0, size: 600 })
        expect(cropRect(1000, 600, 1, 1, 2)).toEqual({ x: 700, y: 300, size: 300 })
        expect(cropRect(600, 1000, 0, 0, 4)).toEqual({ x: 0, y: 0, size: 150 })
    })
    it('日期用點分隔，沒填就空白', () => {
        expect(stampDate('2027-01-04')).toBe('2027.01.04')
        expect(stampDate('')).toBe('')
    })
})
