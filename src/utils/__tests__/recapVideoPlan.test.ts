import { describe, it, expect } from 'vitest'
import { layersAt, pickForVideo, videoSeconds } from '../recapVideoPlan'

describe('回顧影片的時間安排', () => {
    it('每張 2.5 秒，最長 30 秒', () => {
        expect(videoSeconds(4)).toBe(10)
        expect(videoSeconds(20)).toBe(30)
    })

    it('超過 12 張平均挑，頭尾都留著、不重複', () => {
        const got = pickForVideo(Array.from({ length: 20 }, (_, i) => i))
        expect(got).toHaveLength(12)
        expect(new Set(got).size).toBe(12)
        expect([got[0], got[11]]).toEqual([0, 19])
        expect(pickForVideo([1, 2])).toEqual([1, 2])
    })

    it('換張前半秒下一張淡入；最後一張不淡出', () => {
        expect(layersAt(1, 3)).toHaveLength(1)
        const mid = layersAt(2.25, 3)
        expect(mid.map(l => l.card)).toEqual([0, 1])
        expect(mid[1].alpha).toBeCloseTo(0.5)
        expect(layersAt(7.4, 3).map(l => l.card)).toEqual([2])
    })

    it('換張那一刻放大比例接得上，不會跳一下', () => {
        const before = layersAt(2.5 - 1e-6, 3)[1].scale
        expect(layersAt(2.5, 3)[0].scale).toBeCloseTo(before, 4)
    })
})
