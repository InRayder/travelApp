import { describe, it, expect } from 'vitest'
import { buildRecap, type RecapDiary, type RecapInput } from '../recap'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { buildExampleDiary } from '../../data/exampleDiary'
import { createDefaultCurrencies } from '../../stores/tripCore/defaults'
import type { Day, Event, Expense } from '../../stores/types'

const ev = (id: string, title: string, extra: Partial<Event> = {}): Event => ({ id, title, location: '', category: 'fun', time: '10:00', cost: 0, ...extra })

const days: Day[] = [
    { dateStr: '1/4 (一)', events: [
        ev('a', '拉麵', { category: 'food', time: '12:00', lat: 33.59, lng: 130.40 }),
        ev('b', '神社', { time: '15:00', lat: 33.60, lng: 130.41, transports: [{ type: 'public' }] }),
        ev('h', '飯店', { category: 'stay', time: '20:00', lat: 33.59, lng: 130.42 }),
    ], highlight: { title: '拉麵', note: '湯頭超濃' } },
    { dateStr: '1/5 (二)', events: [
        ev('c', '溫泉', { time: '10:00', lat: 33.26, lng: 131.37, transports: [{ type: 'express' }] }),
        ev('d', '市場', { category: 'shop', time: '14:00', linkedGuide: '市場' }),
    ] },
]

const expenses: Expense[] = [
    { id: 'x1', title: '拉麵', amount: 2000, currency: 'JPY', category: 'food', date: '1/4', payer: 't1', split: [] },
    { id: 'x2', title: 'JR', amount: 100, currency: 'TWD', category: 'transport', date: '1/5', payer: 't1', split: [] },
    { id: 'x3', title: '還款', amount: 999, currency: 'JPY', category: 'settlement', date: '1/5', payer: 't2', split: [], kind: 'settlement' },
]

const diaries: RecapDiary[] = [
    { date: '2027-01-04', uid: 'me', name: '我', text: '好吃', mood: 'great', ratings: { a: 'up', b: 'down' }, photos: [{ url: 'p1.jpg' }], updatedAt: '1' },
    { date: '2027-01-04', uid: 'u2', name: '小美', text: '神社人好多，下次早點來', mood: 'good', ratings: { a: 'up', b: 'down' }, photos: [], updatedAt: '2' },
    { date: '2027-01-05', uid: 'me', name: '我', text: '泡到不想走，這趟最放鬆的一天', mood: 'calm', ratings: { c: 'up', zzz: 'up' }, photos: [{ url: 'p2.jpg' }, { url: 'p3.jpg' }] },
    { date: '2026-12-01', uid: 'me', name: '我', text: '別的行程', mood: 'meh', ratings: {}, photos: [{ url: 'x.jpg' }] },
]

const input = (over: Partial<RecapInput> = {}): RecapInput => ({
    title: '測試', startDate: '2027-01-04', days, expenses,
    currencies: { JPY: { name: '日圓', symbol: '¥', rate: 1 }, TWD: { name: '台幣', symbol: 'NT$', rate: 0.2 } },
    base: 'JPY', categories: [{ id: 'food', name: '美食', icon: 'x' }, { id: 'transport', name: '交通', icon: 'y' }],
    people: 2, diaries,
    guides: {
        市場: { id: 'g1', status: 'want_to_go' } as never,
        城堡: { id: 'g2', status: 'want_to_go', desc: '很大' } as never,
        海邊: { id: 'g3', status: 'want_to_go' } as never,
        已去: { id: 'g4', status: 'visited' } as never,
    },
    scoreOf: (id) => id === 'g3' ? { score: 3, must: 1, love: 0 } : { score: 0, must: 0, love: 0 },
    ...over,
})

describe('旅程回顧', () => {
    it('數字一覽：只算景點美食購物、日記只算這趟的日期', () => {
        const r = buildRecap(input())
        expect(r.stats.days).toBe(2)
        expect(r.stats.stops).toBe(4)
        expect(r.stats.diaries).toBe(3)
        expect(r.stats.photos).toBe(3)
        expect(r.stats.writers).toBe(2)
        expect(r.stats.transportTypes.sort()).toEqual(['express', 'public'])
        expect(r.stats.km).toBeGreaterThan(1)
        expect(r.stats.km).toBeLessThan(10)
        expect(r.startDate).toBe('2027-01-04')
        expect(r.endDate).toBe('2027-01-05')
        expect(r.cover).toBe('p1.jpg')
    })

    it('每天：亮點、照片、每個人的心情與一句話', () => {
        const [d1, d2] = buildRecap(input()).days
        expect(d1.highlight).toEqual({ title: '拉麵', note: '湯頭超濃' })
        expect(d1.photos.map(p => p.url)).toEqual(['p1.jpg'])
        expect(d1.entries.map(e => e.name)).toEqual(['我', '小美'])
        expect(d2.highlight).toBeNull()
        expect(d2.photos).toHaveLength(2)
    })

    it('花費：換算成預設幣別、不算還款紀錄、算每人每天與類別占比', () => {
        const s = buildRecap(input()).spend
        expect(s.total).toBe(2500)
        expect(s.perPerson).toBe(1250)
        expect(s.perDay).toBe(1250)
        expect(s.count).toBe(2)
        expect(s.byCategory.map(c => [c.id, c.pct])).toEqual([['food', 80], ['transport', 20]])
        expect(s.biggest?.title).toBe('拉麵')
        expect(s.budgetTotal).toBeNull()
    })

    it('預算：同幣別才比較，沒填總預算就用類別加總', () => {
        expect(buildRecap(input({ budget: { currency: 'JPY', categories: { food: 3000, transport: 1000 } } })).spend.budgetTotal).toBe(4000)
        expect(buildRecap(input({ budget: { currency: 'TWD', total: 3000 } })).spend.budgetTotal).toBeNull()
    })

    it('愛店與雷點：彙整讚雷、記下誰投的，找不到的站略過', () => {
        const r = buildRecap(input())
        expect(r.favorites.map(f => [f.title, f.up])).toEqual([['拉麵', 2], ['溫泉', 1]])
        expect(r.favorites[0].upBy).toEqual(['我', '小美'])
        expect(r.letdowns.map(f => f.title)).toEqual(['神社'])
    })

    it('旅伴語錄：每人挑最長的一句', () => {
        const q = buildRecap(input()).quotes
        expect(q.map(x => x.name)).toEqual(['小美', '我'])
        expect(q.find(x => x.uid === 'me')?.text).toBe('泡到不想走，這趟最放鬆的一天')
    })

    it('下次還想去：還是想去、行程上沒排到的攻略，票數高的在前', () => {
        expect(buildRecap(input()).wishlist.map(w => w.title)).toEqual(['海邊', '城堡'])
    })

    it('用顯示名稱取代日記上存的名字', () => {
        const r = buildRecap(input({ nameOf: (uid, f) => uid === 'u2' ? 'Mei' : f }))
        expect(r.favorites[0].upBy).toEqual(['我', 'Mei'])
    })

    it('沒有行程時標示 empty', () => {
        expect(buildRecap(input({ days: [], startDate: '' })).empty).toBe(true)
    })

    it('範例行程有完整的回顧', () => {
        const trip = EXAMPLE_TRIP as unknown as { title: string; startDate: string; days: Day[]; expenses: Expense[]; currencies: RecapInput['currencies']; attractionGuides: RecapInput['guides'] }
        const daysWithIds = trip.days.map((d, i) => ({ ...d, events: d.events.map((e, k) => ({ ...e, id: e.id || `e${i}-${k}` })) }))
        const r = buildRecap(input({
            title: trip.title, startDate: trip.startDate, days: daysWithIds, expenses: trip.expenses, currencies: { ...createDefaultCurrencies(), ...(trip.currencies || {}) },
            guides: trip.attractionGuides, diaries: Object.values(buildExampleDiary(daysWithIds)), scoreOf: undefined,
        }))
        expect(r.empty).toBe(false)
        expect(r.stats.diaries).toBeGreaterThan(0)
        expect(r.favorites.length).toBeGreaterThan(0)
        expect(r.letdowns.length).toBeGreaterThan(0)
        expect(r.spend.total).toBeGreaterThan(0)
        expect(r.wishlist.some(w => w.title === '糸島')).toBe(false)
    })
})
