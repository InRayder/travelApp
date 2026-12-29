import { describe, it, expect } from 'vitest'
import { dayIsoDate, directionsUrl, findNowNext, leaveText, spendOn, tonightStay, tripPhase } from '../today'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import type { Event } from '../../stores/types'

const at = (iso: string, hhmm: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    const [h, mi] = hhmm.split(':').map(Number)
    return new Date(y, m - 1, d, h, mi)
}
const days = EXAMPLE_TRIP.days!

describe('tripPhase', () => {
    it('出發前、旅途中、回國後', () => {
        expect(tripPhase('2027-01-04', 5, at('2026-12-08', '10:00'))).toEqual({ phase: 'before', daysUntil: 27 })
        expect(tripPhase('2027-01-04', 5, at('2027-01-04', '00:01'))).toEqual({ phase: 'during', dayIndex: 0 })
        expect(tripPhase('2027-01-04', 5, at('2027-01-08', '23:59'))).toEqual({ phase: 'during', dayIndex: 4 })
        expect(tripPhase('2027-01-04', 5, at('2027-01-09', '08:00'))).toEqual({ phase: 'after', daysSince: 1 })
        expect(tripPhase('', 5, new Date())).toEqual({ phase: 'empty' })
    })
    it('跨月日期', () => {
        expect(dayIsoDate('2026-12-30', 3)).toBe('2027-01-02')
    })
})

describe('findNowNext（範例 Day 2 由布院）', () => {
    const events = days[1].events
    it('早上還沒出門：下一站是特急，出門時間用交通出發時間', () => {
        const r = findNowNext(events, 8 * 60 + 47)
        expect(r.current).toBeNull()
        expect(r.next?.title).toBe('特急 由布院之森')
        expect(r.leaveInMinutes).toBe(30)
    })
    it('泡湯中：現在是日歸溫泉（有 endTime），下一站是回程特急', () => {
        const r = findNowNext(events, 15 * 60)
        expect(r.current?.title).toBe('日歸溫泉')
        expect(r.next?.title).toBe('特急 由布院之森（回程）')
    })
    it('晚餐後：今天結束', () => {
        const r = findNowNext(events, 22 * 60)
        expect(r.next).toBeNull()
        expect(r.finished).toBe(true)
    })
    it('出門提示文字', () => {
        expect(leaveText(0)).toBe('該出門了')
        expect(leaveText(15)).toBe('15 分鐘後出門')
        expect(leaveText(80)).toBe('1 小時 20 分後出門')
        expect(leaveText(120)).toBe('2 小時後出門')
    })
})

describe('今晚住哪、今天花費、導航', () => {
    it('入住到退房前一晚都算，退房那天不算', () => {
        expect(tonightStay(days, '2027-01-04')?.title).toContain('Hotel Hakata')
        expect(tonightStay(days, '2027-01-08')?.title).toContain('Hotel Hakata')
        expect(tonightStay(days, '2027-01-09')).toBeNull()
    })
    it('今天花費換算成預設幣別', () => {
        const currencies = { JPY: { name: '', symbol: '¥', rate: 1 }, TWD: { name: '', symbol: 'NT$', rate: 0.2 } }
        // 1/4：機票 NT$27,600（= ¥138,000）＋拉麵 ¥3,960＋周遊券 ¥34,500＋屋台 ¥7,500＋運河城 ¥2,400
        expect(spendOn(EXAMPLE_TRIP.expenses!, '1/4', 'JPY', currencies)).toEqual({ count: 5, total: 138000 + 3960 + 45000 + 7500 + 2400 })
    })
    it('導航依第一段交通選交通方式', () => {
        const walk = { title: 'A', lat: 1, lng: 2, transports: [{ type: 'walk' }] } as unknown as Event
        const car = { title: 'B', location: '糸島', transports: [{ type: 'drive' }] } as unknown as Event
        expect(directionsUrl(walk)).toContain('destination=A&travelmode=walking')
        expect(directionsUrl({ ...walk, mapUrl: 'https://maps.app.goo.gl/a' })).toBe('https://maps.app.goo.gl/a')
        expect(directionsUrl({ ...walk, mapUrl: 'https://example.com/' })).toContain('destination=A&')
        expect(directionsUrl(car)).toContain('travelmode=driving')
        expect(directionsUrl({ title: 'C' } as Event)).toContain('travelmode=transit')
    })
})

describe('今天頁加強', () => {
    const currencies = { JPY: { name: '日圓', symbol: '¥', rate: 1 }, TWD: { name: '台幣', symbol: 'NT$', rate: 0.2 } }
    it('預估花費換算成預設幣別', async () => {
        const { plannedSpend } = await import('../today')
        const events = [{ title: 'a', time: '09:00', cost: 1000 }, { title: 'b', time: '10:00', cost: 100, currency: 'TWD' }] as never
        expect(plannedSpend(events, 'JPY', currencies)).toBe(1500)
    })
    it('今天花費不算結算轉帳', async () => {
        const { spendOn } = await import('../today')
        const exps = [
            { id: '1', title: '午餐', amount: 1000, currency: 'JPY', category: 'food', date: '1/5', payer: '我', split: [] },
            { id: '2', title: 'A 轉帳給 B', amount: 500, currency: 'JPY', category: 'settlement', date: '1/5', payer: 'A', split: [] },
        ]
        expect(spendOn(exps, '1/5', 'JPY', currencies)).toEqual({ count: 1, total: 1000 })
    })
    it('明天預告：早出發、換住宿', async () => {
        const { tomorrowSummary } = await import('../today')
        const stay = (title: string, s: string, e: string) => ({ title, time: '15:00', category: 'stay', stayInfo: { startDate: s, endDate: e } })
        const days = [
            { dateStr: '1/4 (Mon)', events: [stay('飯店 A', '2027-01-04', '2027-01-05')] },
            { dateStr: '1/5 (Tue)', events: [{ title: '早班車', time: '07:30' }, stay('旅館 B', '2027-01-05', '2027-01-06')] },
        ] as never
        const t = tomorrowSummary(days, 0, '2027-01-04')
        expect(t?.first?.title).toBe('早班車')
        expect(t?.early).toBe(true)
        expect(t?.newStay?.title).toBe('旅館 B')
        expect(tomorrowSummary(days, 1, '2027-01-04')).toBeNull()
    })
})
