import { describe, expect, it } from 'vitest'
import type { Event } from '../../stores/types'
import { kmText, suggestOrder } from '../routeOrder'

/** 沿著一條線排，x 是第幾公里 */
const ev = (id: string, time: string, endTime: string, x: number | null, o: Partial<Event> = {}) => ({
    id, time, endTime, title: id, category: 'fun', location: '', cost: 0, ...(x === null ? {} : { lat: 33.5, lng: 130 + x / 92.7 }), ...o,
}) as Event
const ids = (p: ReturnType<typeof suggestOrder>) => p?.events.map(e => e.id).join('')

/** 0 → 6 → 1 → 7 公里，來回繞 */
const zigzag = () => [ev('a', '09:00', '10:00', 0), ev('b', '10:40', '11:40', 6), ev('c', '12:20', '13:20', 1), ev('d', '14:00', '15:00', 7)]

describe('一鍵排順路', () => {
    it('換成不繞路的順序，待的時間不變，時間接得上', () => {
        const before = zigzag(), copy = JSON.stringify(before), p = suggestOrder(before)!
        expect(ids(p)).toBe('acbd')
        expect(p.savedKm).toBeGreaterThan(9)
        expect([...p.moved].sort()).toEqual(['b', 'c'])
        expect(p.events[0].time).toBe('09:00')
        p.events.reduce((x, y) => { expect(y.time > x.endTime!).toBe(true); return y })
        expect(JSON.stringify(before)).toBe(copy)
    })
    it('從住的地方出發、回到住的地方也算進去', () => {
        const list = [ev('a', '09:00', '10:00', 8), ev('b', '11:00', '12:00', 1), ev('c', '13:00', '14:00', 9)]
        const hotel = { lat: 33.5, lng: 130 }
        expect(ids(suggestOrder(list, { from: hotel }))).toBe('bac')
    })
    it('已經順的、只差一點點的、站太少的，都不建議', () => {
        expect(suggestOrder([ev('a', '09:00', '10:00', 0), ev('b', '11:00', '12:00', 3), ev('c', '13:00', '14:00', 6)])).toBeNull()
        expect(suggestOrder([ev('a', '09:00', '10:00', 0), ev('b', '11:00', '12:00', .2), ev('c', '13:00', '14:00', .1), ev('d', '15:00', '16:00', .3)])).toBeNull()
        expect(suggestOrder([ev('a', '09:00', '10:00', 0)])).toBeNull()
    })
    it.each([
        ['已訂', { booking: { status: 'booked' } }],
        ['吃飯時間', { category: 'food' }],
        ['住宿', { category: 'stay' }],
        ['有班次', { transports: [{ type: 'express', dep: '10:10' }] }],
        ['時間固定', { title: '日出展望' }],
    ] as [string, Partial<Event>][])('%s的站留在原本的時間，其他照樣換', (why, o) => {
        const list = zigzag()
        Object.assign(list[1], o)
        const p = suggestOrder(list)!
        expect(p.locked.get('b')).toBe(why)
        expect(p.events[1]).toMatchObject({ id: 'b', time: '10:40', endTime: '11:40' })
    })
    it('有班次的交通，前後兩站都不動', () => {
        const list = zigzag()
        list[2].transports = [{ type: 'express' }]
        expect([...suggestOrder([...list, ev('e', '15:30', '16:00', 0), ev('f', '16:10', '16:30', 7)])!.locked.keys()]).toEqual(['b', 'c'])
    })
    it('沒有地圖位置的站不動，也不影響其他站', () => {
        const list = zigzag()
        list.splice(1, 0, ev('x', '10:05', '10:15', null))
        const p = suggestOrder(list)!
        expect(ids(p)).toBe('axcbd')
        expect(p.locked.get('x')).toBe('沒有地圖位置')
    })
    it('有票的、今天已經過了的不動', () => {
        expect(suggestOrder(zigzag(), { keep: e => e.id === 'c' ? '有票' : null })!.events[2]).toMatchObject({ id: 'c', time: '12:20' })
        const p = suggestOrder(zigzag(), { nowMin: 11 * 60 })!
        expect(ids(p)).toBe('abdc')
        expect(p.locked.get('b')).toBe('時間過了')
    })
    it('換了會趕不上已訂的那站，就不換', () => {
        const day = (long: string) => [ev('a', '09:00', '09:30', 0), ev('b', '10:00', '10:30', 9), ev('m', '11:00', '12:00', 5, { booking: { status: 'booked' } }), ev('c', '13:00', long, 4)]
        expect(suggestOrder(day('16:00'))).toBeNull()
        expect(ids(suggestOrder(day('13:20')))).toBe('acmb')
    })
    it('白天的景點不會排到關門後，店不會排到開門前', () => {
        const list = [ev('s', '10:00', '11:00', 6, { category: 'shop' }), ev('a', '11:30', '12:30', 0), ev('b', '13:30', '16:30', 7)]
        const p = suggestOrder(list, { from: { lat: 33.5, lng: 130 } })!
        p.events.forEach(e => {
            if (e.category === 'fun') expect(e.endTime! <= '17:00').toBe(true)
            else expect(e.time >= '10:00').toBe(true)
        })
    })
    it('前一站沒變的交通留著，變了的清掉並算幾站', () => {
        const list = [...zigzag(), ev('e', '15:30', '16:00', 7.5, { transports: [{ type: 'walk', duration: 8, dep: '15:10' }] })]
        list[1].transports = [{ type: 'public', duration: 20 }]
        const p = suggestOrder(list)!
        const e = p.events.find(x => x.id === 'e')!
        expect(ids(p)).toBe('acbde')
        expect(e.transports).toHaveLength(1)
        expect(p.events.find(x => x.id === 'b')!.transports).toEqual([])
        expect(p.cleared).toBe(1)
    })
    it('一天很多站也很快算完', () => {
        const list = Array.from({ length: 10 }, (_, i) => ev(String(i), `${String(8 + i).padStart(2, '0')}:00`, `${String(8 + i).padStart(2, '0')}:20`, i % 2 ? 9 - i : i))
        const t = performance.now()
        suggestOrder(list)
        suggestOrder(list.slice(0, 7))
        expect(performance.now() - t).toBeLessThan(1500)
    })
    it('距離的寫法', () => {
        expect([kmText(.64), kmText(2), kmText(3.26), kmText(41.7)]).toEqual(['600 公尺', '2 公里', '3.3 公里', '42 公里'])
    })
})
