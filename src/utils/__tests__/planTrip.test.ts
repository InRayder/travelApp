import { describe, expect, it } from 'vitest'
import { findSpotCity } from '../../data/spots'
import { buildTrip, mealsOf, ROUGH_TRAVEL, type BuildInput } from '../planTrip'
import { computePlan, type PlanStop } from '../stepPlan'

const city = findSpotCity('福岡')!
const spots: PlanStop[] = city.spots.map(s => ({ ...s, open: s.open && s.open * 60, close: s.close && s.close * 60 }))
const id = (n: string) => spots.find(s => s.name.startsWith(n))!.id
const plan = (o = {}) => computePlan(spots, {
    startDate: '2027-03-12', days: 3, arr: 690, dep: 900, home: { lat: city.lat, lng: city.lng }, pace: 1,
    picks: { [id('太宰府天滿宮')]: 2, [id('九州國立')]: 1, [id('大濠公園')]: 1, [id('博多運河城')]: 1 }, moved: {}, stay: {}, order: {}, ...o,
})
const build = (o: Partial<BuildInput> = {}): BuildInput => ({
    startDate: '2027-03-12', arr: 690, dep: 900, city: '福岡', hotel: { name: 'Hotel Hakata', lat: 33.59, lng: 130.42 },
    currency: 'JPY', japan: true, notes: { food: {}, points: {}, tips: {} }, ...o,
})

describe('五步規劃建立行程', () => {
    it('每一站都進行程，時間由早到晚，航班和住宿也有', () => {
        const p = plan(), { days, backups } = buildTrip(p, build())
        const all = days.flat()
        expect(days).toHaveLength(3)
        for (const n of ['太宰府天滿宮', '九州國立', '大濠公園', '博多運河城']) expect(all.filter(e => e.title.startsWith(n)), n).toHaveLength(1)
        for (const d of days) expect(d.map(e => e.time)).toEqual([...d.map(e => e.time)].sort())
        expect(days[0].find(e => e.category === 'flight')!.time).toBe('11:30')
        expect(days[2].find(e => e.category === 'flight')!.time).toBe('15:00')
        expect(days[0].find(e => e.category === 'stay')!.stayInfo).toMatchObject({ startDate: '2027-03-12', endDate: '2027-03-14' })
        expect(backups).toEqual([])
        expect(new Set(all.map(e => e.id)).size).toBe(all.length)
    })
    it('沒填機票和住宿就不放假的進去；一天來回沒有住宿', () => {
        const cats = (e: Partial<BuildInput>, p = plan()) => buildTrip(p, build(e)).days.flat().map(x => x.category)
        expect(cats({ arr: null, dep: null, hotel: { name: '' } })).not.toContain('flight')
        expect(cats({ arr: null, dep: null, hotel: { name: '' } })).not.toContain('stay')
        expect(cats({}, plan({ days: 1 }))).not.toContain('stay')
    })
    it('交通寫明是估的，還沒挑店的一餐不算吃過的店', () => {
        const all = buildTrip(plan(), build()).days.flat()
        const moves = all.flatMap(e => e.transports || []).filter(t => t.type !== 'flight')
        expect(moves.length).toBeGreaterThan(0)
        expect(moves.every(t => t.note === ROUGH_TRAVEL)).toBe(true)
        const meal = all.find(e => e.title === '午餐' || e.title === '晚餐')!
        expect(meal.dish).toBe('none')
        expect(meal.notes).toContain('店還沒挑')
    })
    it('採用的 AI 補充只放進對得上的那一餐和那一站', () => {
        const p = plan(), m = mealsOf(p, 'Hotel Hakata')[0]
        const all = buildTrip(p, build({ notes: {
            food: { [m.key]: { name: '元祖鰻魚飯', local: '元祖本吉屋', why: '蒸籠鰻魚飯' }, 'lunch@沒有這站': { name: '別放', local: '', why: '' } },
            points: { [id('大濠公園')]: '繞湖一圈' }, tips: {},
        } })).days.flat()
        const e = all.find(x => x.title === '元祖鰻魚飯')!
        expect(e.link).toContain('tabelog.com')
        expect(e.dish).toBeUndefined()
        expect(all.some(x => x.title === '別放')).toBe(false)
        expect(all.find(x => x.title === '大濠公園')!.notes).toContain('繞湖一圈')
    })
    it('移到備案的站放進備案，留著停留時間', () => {
        const x = id('大濠公園'), { days, backups } = buildTrip(plan({ moved: { [x]: -1 }, stay: { [x]: 90 } }), build())
        expect(backups.map(b => b.title)).toEqual(['大濠公園'])
        expect(backups[0].duration).toBe(90)
        expect(days.flat().some(e => e.title === '大濠公園')).toBe(false)
    })
})
