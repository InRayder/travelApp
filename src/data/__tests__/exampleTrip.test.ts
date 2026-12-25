import { describe, it, expect } from 'vitest'
import { EXAMPLE_TRIP } from '../exampleTrip'
import { suggestOrder } from '../../utils/routeOrder'

const events = (EXAMPLE_TRIP.days || []).flatMap(d => d.events)
const transports = events.flatMap(e => e.transports || [])

describe('範例行程「九州冬季 6 天」涵蓋每個功能', () => {
    it('從 2027/1/4 出發、6 天、目的地福岡', () => {
        expect(EXAMPLE_TRIP.startDate).toBe('2027-01-04')
        expect(EXAMPLE_TRIP.days).toHaveLength(6)
        expect(EXAMPLE_TRIP.settings?.destination?.city).toBe('福岡')
    })
    it('用到所有行程類別與交通方式', () => {
        expect(new Set(events.map(e => e.category))).toEqual(new Set(['fun', 'food', 'shop', 'stay', 'transport', 'flight']))
        expect(new Set(transports.map(t => t.type))).toEqual(new Set(['walk', 'public', 'express', 'ferry', 'taxi', 'drive', 'flight']))
    })
    it('每張票券都有官網', () => {
        for (const p of EXAMPLE_TRIP.passes!) expect(p.source, p.name).toMatch(/^https:/)
    })

    it('除了走路，每一段交通都有費用（不用錢的寫 0 並說明）', () => {
        for (const t of transports.filter(t => t.type !== 'walk')) {
            expect(t.cost, t.line || t.type).toBeTypeOf('number')
            if (!t.cost && !t.fare) expect(t.note).toContain('不用過路費')
        }
    })
    it('有住宿資訊、班次表、周遊券、訂房／門票／優惠連結、景點導覽', () => {
        expect(events.some(e => e.stayInfo)).toBe(true)
        expect(transports.some(t => t.schedules?.length)).toBe(true)
        const passIds = new Set((EXAMPLE_TRIP.passes || []).map(p => p.id))
        expect(transports.filter(t => t.passId).every(t => passIds.has(t.passId!))).toBe(true)
        expect(events.some(e => e.bookingLink)).toBe(true)
        expect(events.some(e => e.ticketLink)).toBe(true)
        expect(events.some(e => e.discounts?.length)).toBe(true)
        const guides = EXAMPLE_TRIP.attractionGuides || {}
        for (const e of events.filter(e => e.linkedGuide)) expect(guides[e.linkedGuide!], e.linkedGuide).toBeTruthy()
    })
    it('攻略有三種狀態，記帳有兩種幣別與兩種分攤方式', () => {
        const statuses = new Set(Object.values(EXAMPLE_TRIP.attractionGuides || {}).map(g => g.status))
        expect(statuses).toEqual(expect.objectContaining({}))
        for (const s of ['want_to_go', 'planned', 'visited']) expect(statuses.has(s as any), s).toBe(true)
        const ex = EXAMPLE_TRIP.expenses || []
        expect(new Set(ex.map(e => e.currency))).toEqual(new Set(['JPY', 'TWD']))
        expect(new Set(ex.map(e => e.splitMethod))).toEqual(new Set(['average', 'custom']))
        for (const e of ex.filter(e => e.splitMethod === 'custom')) {
            expect(Object.values(e.customShares || {}).reduce((a, b) => a + b, 0)).toBe(e.amount)
        }
    })
    it('清單有勾選與未勾選的項目', () => {
        const items = (EXAMPLE_TRIP.checklists || []).flatMap(c => c.items)
        expect(items.some(i => i.checked)).toBe(true)
        expect(items.some(i => !i.checked)).toBe(true)
    })
    it('只有福岡市區那天故意繞路，會建議排順路', () => {
        const hotel = { lat: 33.5902, lng: 130.4284 }
        const plans = EXAMPLE_TRIP.days!.map(d => suggestOrder(d.events.map((e, i) => ({ ...e, id: String(i) })), { from: hotel, to: hotel }))
        expect(plans.map(p => !!p)).toEqual([false, false, false, false, true, false])
        expect(plans[4]!.savedKm).toBeGreaterThan(5)
        expect(plans[4]!.cleared).toBeGreaterThan(0)
    })
})
