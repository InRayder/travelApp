import { describe, expect, it } from 'vitest'
import { exampleYear } from '../../data/yearExample'
import { filmPlan, stopsOf } from '../yearFilmPlan'
import { yearCards } from '../yearRecap'

describe('年度回顧影片的安排', () => {
    const r = exampleYear(2026)
    it('每張圖卡一幕、接得起來，換幕落在小節上，整支不超過 60 秒', () => {
        for (const stops of [0, 1, 3, 8]) {
            const { scenes, seconds } = filmPlan(r, stops)
            expect(scenes.map(s => s.id)).toEqual(yearCards(r))
            scenes.forEach((s, i) => {
                expect(s.start % 2).toBe(0)
                expect(s.start + s.sec).toBe(scenes[i + 1]?.start ?? seconds)
            })
            expect(seconds).toBeLessThanOrEqual(60)
        }
    })
    it('一趟飛一站，照出發順序；路過的別國機場不算，太多趟就挑 8 站，頭尾都在', () => {
        expect(stopsOf(r, p => (p.lat > 36 ? 'kr' : p.lat > 30 ? 'jp' : 'tw')).map(s => s.country)).toEqual(['tw', 'kr', 'jp'])
        const jp = r.trips[2], one = { ...r, trips: [{ ...jp, entry: { ...jp.entry, path: [{ lat: 25.08, lng: 121.23 }, ...jp.entry.path] } }] }
        expect(stopsOf(one, p => (p.lat > 30 ? 'jp' : 'tw'))[0].lat).toBeGreaterThan(30)
        const many = stopsOf({ ...r, trips: Array(20).fill(jp) }, () => 'jp')
        expect([many.length, many[0].trip, many[7].trip]).toEqual([8, 0, 19])
        expect(stopsOf({ ...r, trips: [{ ...jp, entry: { ...jp.entry, path: [] } }] }, () => 'jp')).toEqual([])
    })
})
