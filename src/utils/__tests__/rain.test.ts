import { describe, expect, it } from 'vitest'
import type { Day, Event } from '../../stores/types'
import type { DayWeather } from '../../services/weather'
import { isIndoor, isOutdoor, rainDuring, rainyDays, swapStops } from '../rain'

const at = { lat: 33.59, lng: 130.4 }
const ev = (id: string, time: string, title: string, x: Partial<Event> = {}) => ({ id, time, title, category: 'fun', location: '', cost: 0, notes: '', transports: [{ type: 'walk' }], ...at, ...x }) as Event
const day = (...events: Event[]) => ({ dateStr: '', events }) as unknown as Day
const w = (rain: number, only?: Record<number, number>, code = 61) => ({ code, max: 9, min: 3, rain, label: '', icon: '', hours: [9, 12, 15, 18].map(hour => ({ hour, temp: 5, icon: '', rain: only?.[hour] ?? rain })) }) as DayWeather

describe('哪幾站怕下雨', () => {
    it('神社、公園是戶外，美術館、逛街是室內，吃飯兩邊都不算', () => {
        expect(isOutdoor(ev('a', '', '太宰府天滿宮'))).toBe(true)
        expect(isOutdoor(ev('a', '', '大濠公園'))).toBe(true)
        expect(isOutdoor(ev('a', '', '福岡市美術館'))).toBe(false)
        expect(isIndoor(ev('a', '', '福岡市美術館'))).toBe(true)
        expect(isIndoor(ev('a', '', '博多運河城', { category: 'shop' }))).toBe(true)
        const food = ev('a', '', '公園旁拉麵', { category: 'food' })
        expect(isOutdoor(food) || isIndoor(food)).toBe(false)
    })
    it('看那個時段，不看整天', () => {
        const weather = w(0, { 9: 10, 12: 10, 15: 80, 18: 80 })
        expect(rainDuring({ time: '09:00', endTime: '10:00' }, weather)).toBe(10)
        expect(rainDuring({ time: '15:00', endTime: '16:00' }, weather)).toBe(80)
        expect(rainDuring({ time: '15:00' }, { ...weather, hours: [], rain: 55 })).toBe(55)
    })
})

describe('找誰對調', () => {
    const shrine = () => ev('s', '10:00', '太宰府天滿宮', { endTime: '12:00' })
    const art = (x = {}) => ev('m', '14:00', '福岡市美術館', x)
    it('先找備案，再找別天不下雨的時段', () => {
        const days = [day(shrine()), day(art())]
        expect(rainyDays(days, [ev('b', '', '九州國立博物館')], [w(80), w(10)])[0].stops[0].swap).toMatchObject({ day: null, event: { id: 'b' } })
        expect(rainyDays(days, [], [w(80), w(10)])[0].stops[0].swap).toMatchObject({ day: 1, event: { id: 'm' } })
    })
    it('那天也下雨、太遠、訂好了、沒有預報，都不換', () => {
        const none = (m: Event, weather: DayWeather | null) => rainyDays([day(shrine()), day(m)], [], [w(80), weather])[0].stops[0].swap
        expect(none(art(), w(70))).toBeNull()
        expect(none(art({ lat: 32.8, lng: 130.7 }), w(0))).toBeNull()
        expect(none(art({ booking: { status: 'booked' } }), w(0))).toBeNull()
        expect(none(art(), null)).toBeNull()
        const mine = rainyDays([day({ ...shrine(), booking: { status: 'booked' } }), day(art())], [], [w(80), w(0)])[0].stops[0]
        expect(mine).toMatchObject({ booked: true, swap: null })
    })
    it('兩站都怕雨時，不會推薦同一個', () => {
        const stops = rainyDays([day(shrine(), ev('g', '15:00', '大濠公園'))], [ev('b', '', '九州國立博物館')], [w(90)])[0].stops
        expect(stops.map(s => s.swap?.event.id)).toEqual(['b', undefined])
    })
    it('過去的日子、今天已經過的站不提；沒雨就什麼都沒有', () => {
        const days = [day(shrine()), day(shrine())]
        expect(rainyDays(days, [], [w(90), w(90)], 1, 11 * 60)).toEqual([])
        expect(rainyDays(days, [], [w(90), w(90)], 1, 9 * 60).map(d => d.day)).toEqual([1])
        expect(rainyDays(days, [], [w(20), w(20)])).toEqual([])
    })
})

describe('對調', () => {
    const days = () => [day(ev('s', '10:00', '神社', { endTime: '12:00' }), ev('x', '13:00', '午餐')), day(ev('m', '14:00', '美術館'))]
    it('兩天互換時段，交通清掉，原本的資料不動', () => {
        const old = days(), r = swapStops(old, [], { day: 0, id: 's' }, { day: 1, id: 'm' })!
        expect(r.days[0].events[0]).toMatchObject({ id: 'm', time: '10:00', endTime: '12:00', transports: [] })
        expect(r.days[1].events[0]).toMatchObject({ id: 's', time: '14:00', transports: [] })
        expect(r.days[0].events[1]).toBe(old[0].events[1])
        expect(old[0].events[0].id).toBe('s')
    })
    it('和備案換：原本那站進備案', () => {
        const r = swapStops(days(), [ev('b', '', '博物館')], { day: 0, id: 's' }, { day: null, id: 'b' })!
        expect(r.days[0].events[0]).toMatchObject({ id: 'b', time: '10:00' })
        expect(r.backups.map(e => e.id)).toEqual(['s'])
    })
    it('同一天的兩站也能換；找不到就不動', () => {
        const r = swapStops([day(ev('s', '10:00', '神社'), ev('m', '16:00', '美術館'))], [], { day: 0, id: 's' }, { day: 0, id: 'm' })!
        expect(r.days[0].events.map(e => [e.id, e.time])).toEqual([['m', '10:00'], ['s', '16:00']])
        expect(swapStops(days(), [], { day: 0, id: 's' }, { day: 1, id: '沒有' })).toBeNull()
    })
})
