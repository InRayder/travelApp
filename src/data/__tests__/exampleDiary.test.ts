import { describe, it, expect } from 'vitest'
import { EXAMPLE_TRIP } from '../exampleTrip'
import { EXAMPLE_DIARY, buildExampleDiary } from '../exampleDiary'

describe('範例行程的一分鐘日記', () => {
    it('讚雷用到的標題都在範例行程裡，日期在行程範圍內', () => {
        const titles = new Set((EXAMPLE_TRIP.days || []).flatMap(d => d.events.map(e => e.title)))
        for (const d of EXAMPLE_DIARY) {
            Object.keys(d.ratings).forEach(t => expect(titles, t).toContain(t))
            expect(d.date >= '2027-01-04' && d.date <= '2027-01-08').toBe(true)
        }
    })

    it('依行程 id 組出日記，找不到的標題略過', () => {
        const days = [{ events: [{ id: 'e1', title: '中洲屋台' }, { id: 'e2', title: '一蘭拉麵 總本店' }] }]
        const out = buildExampleDiary(days)
        expect(out['2027-01-04_me'].ratings).toEqual({ e1: 'up', e2: 'up' })
        expect(out['2027-01-04_me'].photos[0].url).toBe('/example/diary-yatai.svg')
        expect(Object.keys(out)).toHaveLength(EXAMPLE_DIARY.length)
    })
})
