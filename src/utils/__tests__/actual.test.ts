import { describe, it, expect } from 'vitest'
import type { Day, Event } from '../../stores/types'
import { buildExampleActual } from '../../data/exampleActual'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { buildRecap } from '../recap'
import { materialsOf } from '../journal'
import { compareTrip, lateText, leftTooEarly, liveNowNext, mergeStops, minutesLate, summarize, type ActualStop, type ActualStops } from '../actual'

const ev = (id: string, time: string, o: Partial<Event> = {}) => ({ id, title: id, location: '', category: 'fun', time, cost: 0, ...o }) as Event
const rec = (o: Partial<ActualStop> = {}): ActualStop => ({ s: 'visited', by: 'checkin', d: '2027-01-07', t: 'x', at: '2027-01-07T00:00:00Z', ...o })
const min = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const events = [ev('a', '10:00'), ev('b', '11:30', { category: 'food' }), ev('c', '13:00', { transports: [{ type: 'ferry', dep: '12:40', cost: 0 }] }), ev('d', '15:30')]
const live = (t: string, stops: ActualStops = {}) => { const n = liveNowNext(events, min(t), stops); return [n.current?.id ?? null, n.next?.id ?? null, !!n.here] }

describe('現在和下一站', () => {
    it('沒按過「到了」：時間到了先留 30 分鐘，之後自動換下一站', () => {
        expect(live('09:00')).toEqual([null, 'a', false])
        expect(live('10:20')).toEqual([null, 'a', false])
        expect(live('10:40')).toEqual(['a', 'b', false])
    })
    it('按了就往後推一站，晚到也不會跳掉還沒去的', () => {
        expect(live('10:05', { a: rec({ a: '10:05' }) })).toEqual(['a', 'b', true])
        // 11:30 的還沒到，12:20 還留著；過了該離開的 12:40 才跳下一站
        expect(live('12:20', { a: rec() })).toEqual(['a', 'b', true])
        expect(live('12:45', { a: rec() })[1]).toBe('c')
    })
    it('走了、沒去、取消', () => {
        expect(live('10:50', { a: rec({ l: '10:45' }) })).toEqual([null, 'b', false])
        expect(live('09:00', { a: rec({ s: 'skipped' }) })).toEqual([null, 'b', false])
        expect(live('09:00', { a: rec({ s: 'none' }) })).toEqual([null, 'a', false])
        const end = liveNowNext(events, min('16:00'), { d: rec({ l: '15:50' }) })
        expect([end.finished, end.next]).toEqual([true, null])
    })
})

describe('對照計畫', () => {
    const days = [{ dateStr: '1/7 (Thu)', events }] as Day[]
    const stops: ActualStops = {
        a: rec({ a: '10:25', l: '11:20', p: '10:00' }), b: rec({ a: '11:35', l: '13:10', p: '11:30' }), c: rec({ a: '13:40', p: '13:00' }), d: rec({ s: 'skipped' }),
        x1: rec({ a: '14:30', t: '海邊', x: true }), gone: rec({ s: 'none' }),
    }
    it('每站算晚到、多待、交通多花，臨時多去的排在實際時間', () => {
        const [d] = compareTrip(days, '2027-01-07', stops)
        expect(d.rows.map(r => [r.id, r.status, r.late])).toEqual([['a', 'visited', 25], ['b', 'visited', 5], ['c', 'visited', 40], ['x1', 'visited', null], ['d', 'skipped', null]])
        expect(d.rows[1].stay).toBe(25) // 計畫 11:30–12:40，實際 11:35–13:10
        expect(d.rows[2].travel).toBe(10) // 計畫 12:40→13:00，實際 13:10→13:40
        const s = summarize([d])
        expect([s.planned, s.visited, s.skipped, s.extra, s.onTimePct]).toEqual([4, 3, 1, 1, 33])
    })
    it('之後改了行程時間，還是跟當時的計畫比', () => {
        const moved = [{ ...days[0], events: [ev('a', '10:25')] }] as Day[]
        expect(compareTrip(moved, '2027-01-07', { a: rec({ a: '10:25', p: '10:00' }) })[0].rows[0].late).toBe(25)
    })
    it('離開比到早（上午下午選錯）不算停留和交通，跨過半夜照算', () => {
        const [d] = compareTrip(days, '2027-01-07', { ...stops, b: rec({ a: '11:35', l: '01:10', p: '11:30' }) })
        expect([d.rows[1].leave, d.rows[1].stay, d.rows[1].late, d.rows[2].travel]).toEqual(['', null, 5, null])
        expect([leftTooEarly(rec({ a: '13:25', l: '09:00' })), leftTooEarly(rec({ a: '23:00', l: '00:30' })), leftTooEarly(rec({ a: '10:00', l: '10:00' })), leftTooEarly(rec({ l: '09:00' }))]).toEqual([true, false, false, false])
    })
    it('沒記時間不會硬算', () => {
        const s = summarize(compareTrip(days, '2027-01-07', { a: rec() }))
        expect([s.visited, s.onTimePct, s.stay, s.tips.length]).toEqual([1, null, null, 0])
    })
    it('跨過半夜、文字、合併', () => {
        expect(minutesLate('23:50', '00:20')).toBe(30)
        expect([lateText(0), lateText(-5), lateText(60), lateText(75)]).toEqual(['準時', '早 5 分', '晚 1 小時', '晚 1 小時 15 分'])
        expect(mergeStops({ a: rec({ a: '10:00', at: '2' }) }, { a: rec({ a: '09:00', at: '1' }), b: rec() })).toMatchObject({ a: { a: '10:00' }, b: {} })
    })
    it('手札：按了馬上有到站標籤，沒去的不列', () => {
        const m = materialsOf({ days, startDate: '2027-01-07', index: 0, diaries: [], myId: 'me', now: new Date(2027, 0, 7, 9, 0), actual: { a: rec({ a: '08:55' }), b: rec({ s: 'skipped' }) } })
        expect(m.places.map(p => p.label)).toEqual(['08:55 到a', 'a'])
    })
    it('沒去的站不算進回顧', () => {
        const input = { title: '', startDate: '2027-01-07', days, expenses: [], currencies: {}, base: 'JPY', categories: [], people: 1, diaries: [], guides: {} }
        expect(buildRecap(input).stats.stops).toBe(4)
        expect(buildRecap({ ...input, skipped: new Set(['d']) }).stats.stops).toBe(3)
    })
})

it('範例行程每一站都對得到示範紀錄，而且時間順序合理', () => {
    const trip = JSON.parse(JSON.stringify(EXAMPLE_TRIP)) as { days: Day[]; startDate: string }
    trip.days.forEach((d, i) => d.events.forEach((e, j) => { e.id ||= `${i}-${j}` }))
    const cmp = compareTrip(trip.days, trip.startDate, buildExampleActual(trip.days, trip.startDate))
    for (const d of cmp) {
        expect(d.rows.filter(r => r.status === 'unknown').map(r => r.title)).toEqual([])
        d.rows.reduce((prev, r) => { expect(r.arrive >= prev, r.title).toBe(true); return r.leave || r.arrive }, '')
    }
})
