import { describe, expect, it } from 'vitest'
import { copyTrip, nextStart, type CopySource } from '../copyTrip'

const src = (): CopySource => ({
    title: '京都', startDate: '2026-11-20', currency: 'JPY',
    days: [{
        dateStr: '11/20', temp: 12, highlight: { spot: 'x' } as never, lastTrain: { time: '23:40' } as never,
        events: [
            { id: 'a', title: '清水寺', location: '京都', category: 'fun', time: '09:00', cost: 400, notes: '早點去', linkedGuide: 'kiyomizu', arrivedAt: 'x', discounts: [{ name: '舊的', url: '', until: '2026-12-01' }, { name: '還能用', url: '' }],
                transports: [{ type: 'train', dep: '09:00', arr: '09:30', cost: 0, trainNumber: 'のぞみ1', car: '7' } as never, { type: 'walk', dep: '', arr: '', cost: 0 } as never] } as never,
            { id: 'b', title: '旅館', location: '', category: 'stay', time: '16:00', cost: 0, booking: { status: 'booked', code: 'ABC123', note: 'pin 9' }, stayInfo: { startDate: '2026-11-20', endDate: '2026-11-22', checkIn: '15:00', checkOut: '10:00' } },
        ],
    }],
    backups: [{ id: 'c', title: '嵐山', location: '', category: 'fun', time: '', cost: 0 }],
    passes: [{ id: 'p', name: '一日券', imageUrl: 'data:image/png;base64,x', price: 1100 }],
    guides: { kiyomizu: { id: 'kiyomizu', status: 'visited', done: ['清水舞台'] } as never },
    checklists: [{ id: 'l', name: '行李', items: [{ id: 'i', text: '護照', checked: true, owner: 'me' }] }],
})
const opts = { startDate: '2027-11-19', guides: true, lists: true }

describe('copyTrip', () => {
    it('站、交通、備案帶走，住宿日期跟著移', () => {
        const c = copyTrip(src(), opts), [a, b] = c.days[0]
        expect(a).toMatchObject({ title: '清水寺', time: '09:00', notes: '早點去', linkedGuide: 'kiyomizu' })
        expect(b.stayInfo).toMatchObject({ startDate: '2027-11-19', endDate: '2027-11-21' })
        expect(c.backups[0].title).toBe('嵐山')
        expect(a.id).not.toBe('a')
    })
    it('確認碼、座位、「到了」、票券照片、末班車、負責人都不帶', () => {
        const c = copyTrip(src(), opts), text = JSON.stringify(c)
        for (const s of ['ABC123', 'pin 9', '"car"', 'arrivedAt', 'base64', '23:40', 'highlight', 'owner', '清水舞台']) expect(text).not.toContain(s)
        expect(c.days[0][1].booking).toEqual({ status: 'todo' })
        expect(c.checklists[0].items[0]).toMatchObject({ text: '護照', checked: false })
        expect(c.guides.kiyomizu.status).toBe('planned')
    })
    it('有班次的標「要重查時刻」，再複製一次不會重複；過期的優惠拿掉', () => {
        const once = copyTrip(src(), opts), [train, walk] = once.days[0][0].transports!
        expect(train.note).toBe('要重查時刻')
        expect(walk.note).toBeUndefined()
        expect(once.days[0][0].discounts!.map(d => d.name)).toEqual(['還能用'])
        const s = src(); s.days[0].events = once.days[0]
        expect(copyTrip(s, opts).days[0][0].transports![0].note).toBe('要重查時刻')
    })
    it('攻略和清單可以不帶，站上的攻略連結一起拿掉', () => {
        const c = copyTrip(src(), { ...opts, guides: false, lists: false })
        expect([c.guides, c.checklists, c.days[0][0].linkedGuide]).toEqual([{}, [], undefined])
    })
    it('原本那趟不會動，也不共用物件', () => {
        const s = src(), before = JSON.stringify(s), c = copyTrip(s, opts)
        c.guides.kiyomizu.status = 'want_to_go'; c.passes[0].name = '改了'; c.days[0][0].title = '改了'
        expect(JSON.stringify(s)).toBe(before)
    })
    it('預設出發日是下一次同月同日', () => {
        expect(nextStart('2026-11-20', '2026-12-27')).toBe('2027-11-20')
        expect(nextStart('2025-12-30', '2026-12-27')).toBe('2026-12-30')
        expect(nextStart('2027-01-04', '2026-12-27')).toBe('2028-01-04')
        expect(nextStart('2024-02-29', '2026-12-27')).toBe('2027-03-01')
        expect(nextStart('', '2026-12-27')).toBe('2027-01-26')
    })
})
