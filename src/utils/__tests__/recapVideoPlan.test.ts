import { describe, it, expect } from 'vitest'
import { layersAt, maxCards, pickForVideo, secOf, videoSeconds, VIDEO_SPEEDS } from '../recapVideoPlan'

describe('回顧影片的時間安排', () => {
    it('三種速度都不會超過 60 秒，最多 12 張', () => {
        expect(secOf('normal')).toBe(4)
        expect(videoSeconds(4, 3)).toBe(12)
        expect(maxCards(6)).toBe(10)
        for (const s of VIDEO_SPEEDS) {
            expect(maxCards(s.sec)).toBeLessThanOrEqual(12)
            expect(videoSeconds(50, s.sec)).toBeLessThanOrEqual(60)
        }
    })

    it('超過上限平均挑，頭尾都留著、不重複', () => {
        const got = pickForVideo(Array.from({ length: 20 }, (_, i) => i), 12)
        expect(got).toHaveLength(12)
        expect(new Set(got).size).toBe(12)
        expect([got[0], got[11]]).toEqual([0, 19])
        expect(pickForVideo([1, 2], 12)).toEqual([1, 2])
    })

    it('換張前半秒下一張淡入；最後一張不淡出', () => {
        expect(layersAt(1, 3, 4)).toHaveLength(1)
        const mid = layersAt(3.75, 3, 4)
        expect(mid.map(l => l.card)).toEqual([0, 1])
        expect(mid[1].alpha).toBeCloseTo(0.5)
        expect(layersAt(11.9, 3, 4).map(l => l.card)).toEqual([2])
    })

    it('換張那一刻放大比例接得上，不會跳一下', () => {
        const before = layersAt(4 - 1e-6, 3, 4)[1].scale
        expect(layersAt(4, 3, 4)[0].scale).toBeCloseTo(before, 4)
    })
})
