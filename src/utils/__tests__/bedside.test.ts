import { describe, expect, it } from 'vitest'
import { bedsidePlan, daysBetween, nudge } from '../bedside'
import { MORNING_ROOM, NIGHT_ROOM } from '../../components/bedside/room'
import { AP_CHEER } from '../../components/mascot/apei'
import type { Day } from '../../stores/types'

const at = (h: number, m = 0, d = 6) => new Date(2026, 0, d, h, m)
const ev = (time: string, title: string, dep?: string) => ({ id: title, time, title, category: 'sightseeing', ...(dep ? { transports: [{ type: 'express', dep }] } : {}) })
const days = [
    { dateStr: '1/6 (二)', events: [ev('19:00', '晚餐'), ev('10:00', '門司港', '08:30')] },
    { dateStr: '1/7 (三)', events: [ev('07:00', '機場', '05:20')] },
    { dateStr: '1/8 (四)', events: [] },
] as unknown as Day[]

describe('bedsidePlan', () => {
    it('睡前看明天的第一站，不倒數', () => {
        const p = bedsidePlan(days, 0, at(22, 40))
        expect(p).toMatchObject({ scene: 'night', when: '明天', dayIndex: 1, leaveAt: '05:20', leaveIn: null })
        expect(p.event?.title).toBe('機場')
    })
    it('23:30 變暗，過了半夜換成今天的第一站', () => {
        expect(bedsidePlan(days, 0, at(23, 29)).scene).toBe('night')
        expect(bedsidePlan(days, 0, at(23, 30))).toMatchObject({ scene: 'deep', when: '明天' })
        expect(bedsidePlan(days, 0, at(2))).toMatchObject({ scene: 'deep', when: '今天', dayIndex: 0, leaveAt: '08:30' })
    })
    it('6 點天亮並倒數；早班車的日子提早 90 分鐘', () => {
        expect(bedsidePlan(days, 0, at(5, 59)).scene).toBe('deep')
        expect(bedsidePlan(days, 0, at(7, 10))).toMatchObject({ scene: 'morn', leaveIn: 80 })
        expect(bedsidePlan(days, 1, at(3, 49)).scene).toBe('deep')
        expect(bedsidePlan(days, 1, at(3, 50)).scene).toBe('morn')
    })
    it('第一站的車開走後，倒數下一個還沒出門的', () => {
        expect(bedsidePlan(days, 0, at(9)).event?.title).toBe('晚餐')
    })
    it('出發前一晚、沒排行程、最後一晚', () => {
        expect(bedsidePlan(days, -1, at(22))).toMatchObject({ dayIndex: 0, leaveAt: '08:30' })
        expect(bedsidePlan(days, 1, at(22))).toMatchObject({ dayIndex: 2, event: null })
        expect(bedsidePlan(days, 2, at(22))).toMatchObject({ dayIndex: -1, event: null })
    })
})

it('開著過了半夜，日期差一天', () => {
    expect(daysBetween(at(23, 59), at(0, 0, 7))).toBe(1)
    expect(daysBetween(at(0), at(23, 59))).toBe(0)
})
it('時間每分鐘挪一點，不會跑出去', () => {
    const all = Array.from({ length: 1440 }, (_, i) => nudge(at(0, i)))
    expect(Math.max(...all.map(p => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBeLessThanOrEqual(6)
    expect(nudge(at(1, 0))).not.toEqual(nudge(at(1, 1)))
})
it('早上的房間：阿琵醒著，沒有月亮、星星和打呼', () => {
    expect(NIGHT_ROOM).toContain('td-rise')
    expect(MORNING_ROOM).toContain(AP_CHEER)
    expect(MORNING_ROOM).not.toMatch(/td-rise|#36416A|#141C38|M476 104a30|r="2\.5"/)
})
