import { describe, expect, it } from 'vitest'
import type { Day, TransportPass } from '../../stores/types'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { adoptedPassCost, bestCombo, bestPlan, checkedDaysAgo, collectLegs, defaultCover, type PassLeg } from '../passCalc'
import { bindLeg, forEachLeg, setLegFare } from '../passLegs'
import { suggestFromItinerary } from '../budget'

const cur = { JPY: { symbol: '¥', rate: 1, name: '日圓' }, TWD: { symbol: 'NT$', rate: 0.2, name: '台幣' } } as any
const leg = (key: string, dayIndex: number, fare: number, company = 'JR九州'): PassLeg => ({ key, dayIndex, fare, company, type: 'express', route: key, label: company, fareAi: false })
const all = (legs: PassLeg[]) => new Set(legs.map(l => l.key))

describe('最划算的用法', () => {
    const legs = [leg('a', 0, 500), leg('b', 1, 6000), leg('c', 3, 5000), leg('d', 4, 3000)]
    it('連續票券每個開始日都試，挑車資最高的', () => {
        const p = bestPlan({ price: 10000, days: 3 }, all(legs), legs, 5)
        expect(p).toMatchObject({ dayIndexes: [1, 2, 3], fares: 11000, saved: 1000, keys: ['b', 'c'], missing: 0 })
    })
    it('固定開始日、買了比較貴時是負的', () => {
        expect(bestPlan({ price: 10000, days: 2 }, all(legs), legs, 5, 0)).toMatchObject({ dayIndexes: [0, 1], saved: -3500 })
    })
    it('任選日挑最貴的幾天，不用連續', () => {
        expect(bestPlan({ price: 9000, days: 2, flexible: true }, all(legs), legs, 5)).toMatchObject({ dayIndexes: [1, 3], saved: 2000 })
    })
    it('只算能搭的段，沒票價的段另外計數；從搭得到車的那天開始用', () => {
        const more = [leg('x', 2, 1000), leg('y', 2, 0), leg('z', 2, 900, '西鐵')]
        expect(bestPlan({ price: 800, days: 2 }, new Set(['x', 'y']), more, 5)).toMatchObject({ dayIndexes: [2, 3], fares: 1000, saved: 200, missing: 1 })
    })
    it('天數比行程長、沒有能搭的段都不會壞', () => {
        expect(bestPlan({ price: 100, days: 10 }, all(legs), legs, 5).dayIndexes).toEqual([0, 1, 2, 3, 4])
        expect(bestPlan({ price: 100, days: 1 }, new Set(), legs, 5)).toMatchObject({ keys: [], saved: -100 })
        expect(bestPlan({ price: 100, days: 1 }, new Set(), [], 0)).toMatchObject({ dayIndexes: [], keys: [] })
    })
})

describe('幾張票券一起看', () => {
    const legs = [leg('a', 0, 3000), leg('b', 1, 3000), leg('c', 2, 1000, '地鐵')]
    const plan = (price: number, keys: string[], days = 3) => bestPlan({ price, days }, new Set(keys), legs, 3)
    it('不重疊的都買，不划算的不買', () => {
        const c = bestCombo([plan(5000, ['a', 'b']), null, plan(600, ['c']), plan(2000, ['c'])], legs)
        expect(c).toMatchObject({ picks: [0, 2], single: 7000, best: 5600, saved: 1400 })
        expect([...c.legs]).toEqual([['a', 0], ['b', 0], ['c', 2]])
    })
    it('能搭的段重複時只算一次，挑最省的那張', () => {
        expect(bestCombo([plan(5000, ['a', 'b']), plan(4500, ['a', 'b'])], legs)).toMatchObject({ picks: [1], saved: 1500 })
    })
    it('兩張小的比一張大的省，就買兩張', () => {
        expect(bestCombo([plan(5000, ['a', 'b']), plan(2000, ['a']), plan(2000, ['b'])], legs)).toMatchObject({ saved: 2000 })
    })
    it('都不划算就單買', () => {
        expect(bestCombo([plan(9000, ['a'])], legs)).toMatchObject({ picks: [], saved: 0, best: 7000 })
    })
})

describe('能不能搭', () => {
    it('依業者比對；只寫 JR 的不亂猜；勾過就照勾的', () => {
        const legs = [leg('a', 0, 1), leg('b', 0, 1, 'JR'), leg('c', 0, 1, '西鐵'), leg('d', 0, 1, '')]
        expect([...defaultCover({ covers: 'JR 九州全線' }, legs)]).toEqual(['a'])
        expect([...defaultCover({ covers: '西鐵電車、巴士' }, legs)]).toEqual(['c'])
        expect([...defaultCover({ covers: 'JR九州', coverKeys: ['c', '不存在'] }, legs)]).toEqual(['c'])
    })
})

const days = (): Day[] => [{ dateStr: '1/1', events: [
    { id: 't', title: '博多 → 由布院', location: '', category: 'transport', time: '09:00', cost: 6130, transports: [{ type: 'express', company: 'JR九州' }] },
    { id: 'f', title: '金鱗湖', location: '', category: 'fun', time: '12:00', cost: 100, transports: [{ type: 'public', cost: 300, company: '龜之井巴士' }, { type: 'walk' }] },
] }]
const pass: TransportPass = { id: 'p', name: '周遊券', imageUrl: '', price: 5000, currency: 'JPY', days: 3 }

describe('綁定與預算', () => {
    it('「交通」類的站只有一段時，用站的費用當票價；綁定後改算券價，解除會還原', () => {
        const d = days()
        expect(collectLegs(d, 'JPY', cur).map(l => l.fare)).toEqual([6130, 300])
        const [e] = d[0].events
        const t = e.transports![0]
        expect(suggestFromItinerary(d, 2, 'JPY', cur, [pass])).toEqual({ transport: 12900, fun: 200 })
        bindLeg(e, t, 'p', [pass])
        expect(e.cost).toBe(0)
        expect(t).toMatchObject({ cost: 0, fare: 6130, passId: 'p' })
        expect(collectLegs(d, 'JPY', cur)[0].fare).toBe(6130)
        expect(adoptedPassCost([pass], d, 'JPY', cur)).toBe(5000)
        expect(suggestFromItinerary(d, 2, 'JPY', cur, [pass])).toEqual({ transport: 10600, fun: 200 })
        bindLeg(e, t, 'p', [pass])
        expect(e.cost).toBe(0)
        bindLeg(e, t, undefined, [pass])
        expect(e.cost).toBe(6130)
        expect(t.cost).toBe(6130)
        expect(t.passId).toBeUndefined()
        expect(t.fare).toBeUndefined()
    })
    it('沒填票價的票券不動車資', () => {
        const d = days()
        const e = d[0].events[1]
        bindLeg(e, e.transports![0], 'p', [{ ...pass, price: undefined }])
        expect(e.transports![0]).toMatchObject({ cost: 300, passId: 'p' })
    })
    it('補票價：交通站的總額跟著變，用票券搭的只改單買價', () => {
        const d = days()
        const [e] = d[0].events
        setLegFare(e, e.transports![0], 7000, true)
        expect(e.cost).toBe(7000)
        expect(e.transports![0]).toMatchObject({ cost: 7000, fareAi: true })
        bindLeg(e, e.transports![0], 'p', [pass])
        setLegFare(e, e.transports![0], 6500)
        expect(e.cost).toBe(0)
        expect(e.transports![0]).toMatchObject({ cost: 0, fare: 6500 })
        expect(e.transports![0].fareAi).toBeUndefined()
    })
})

describe('範例行程', () => {
    const trip = EXAMPLE_TRIP as any
    const legs = collectLegs(trip.days, 'JPY', cur)
    const calc = (id: string) => {
        const p = trip.passes.find((x: TransportPass) => x.id === id)
        return bestPlan(p, defaultCover(p, legs), legs, trip.days.length)
    }
    it('JR 周遊券划算、地鐵一日券不划算', () => {
        expect(calc('pass_jr_kyushu')).toMatchObject({ dayIndexes: [1, 2, 3], fares: 16820, saved: 1820, missing: 0 })
        expect(calc('pass_subway')).toMatchObject({ dayIndexes: [0], saved: -170 })
    })
    it('試算挑的段跟範例綁的一樣，畫面顯示已套用', () => {
        for (const id of ['pass_jr_kyushu', 'pass_subway']) {
            const bound: string[] = []
            forEachLeg(trip.days, (_e, t, key) => { if (t.passId === id) bound.push(key) })
            expect(calc(id).keys).toEqual(bound)
        }
    })
})

it('核對日期', () => {
    expect(checkedDaysAgo('2026-11-01', new Date(2026, 11, 22))).toBe(51)
    expect(checkedDaysAgo(undefined)).toBeNull()
    expect(checkedDaysAgo('亂寫')).toBeNull()
})
