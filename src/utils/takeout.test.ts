import { describe, expect, it } from 'vitest'
import { outEvent, tripToIcs } from '../../shared/takeout.js'
import type { Event } from '../stores/types'
import { dayLabel, dayText, lineShareUrl, routeLinks, settlementText } from './takeout'

const ev = (o: Partial<Event>): Event => ({ title: 'A', location: '', category: 'fun', time: '10:00', cost: 0, ...o })
const SECRET = ev({
    id: 'e1', title: '一蘭', location: '博多', notes: '代號 N-9', cost: 1290, booking: { status: 'booked', code: 'HKT-0104', note: 'note-x' },
    bookingLink: 'https://b.example/x', ticketLink: 'https://t.example/y',
    stayInfo: { startDate: '', endDate: '', checkIn: '', checkOut: '', notes: 'stay-x' },
    transports: [{ type: 'public', company: '福岡市地鐵', line: '機場線', dep: '14:30', arr: '14:36', cost: 260, note: 'seat-x' }],
})
const trip = (events: Event[], destinationId = 'jp') => ({ title: '九州', startDate: '2027-01-04', destinationId, days: [{ events }] })
const unfold = (s: string) => s.replace(/\r\n /g, '')
const uids = (s: string) => [...unfold(s).matchAll(/UID:(.+)\r/g)].map(m => m[1])

describe('對外資料清單', () => {
    it('確認碼、花費、連結、各種備註都不給；備註要打開才給', () => {
        // 時間固定：日曆檔有產生時間，2026 年 1～9 月（20260…）和 10:26:0x 會剛好含有票價 260
        const texts = [JSON.stringify(outEvent(SECRET)), tripToIcs(trip([SECRET]), { now: Date.UTC(2027, 0, 1) }), dayText('九州', '2027-01-04', { events: [SECRET] }, 0)]
        for (const s of texts) expect(s).not.toMatch(/HKT|N-9|1290|260|note-x|stay-x|seat-x|example/)
        const open = unfold(tripToIcs(trip([SECRET]), { notes: true }))
        expect(open).toContain('N-9')
        expect(open).not.toMatch(/HKT|note-x|stay-x|seat-x/)
    })
})

describe('行事曆檔', () => {
    it('時間照目的地時區換算，過午夜算到隔天', () => {
        const s = unfold(tripToIcs(trip([ev({ time: '09:00', endTime: '10:30' }), ev({ time: '23:00', endTime: '01:00' }), ev({ time: '12:00' })])))
        expect(s).toContain('DTSTART:20270104T000000Z\r\nDTEND:20270104T013000Z')
        expect(s).toContain('DTSTART:20270104T140000Z\r\nDTEND:20270104T160000Z')
        expect(s).toContain('DTSTART:20270104T030000Z\r\nDTEND:20270104T040000Z')
    })
    it('航班：台灣那一端用台灣時間', () => {
        const go = ev({ category: 'flight', time: '08:00', endTime: '11:30', transports: [{ type: 'flight', depAirport: 'TPE', arrAirport: 'FUK' }] })
        const back = ev({ category: 'flight', time: '15:00', endTime: '17:30', transports: [{ type: 'flight', depAirport: 'FUK', arrAirport: 'TPE' }] })
        const s = tripToIcs(trip([go, back]))
        expect(s).toContain('DTSTART:20270104T000000Z\r\nDTEND:20270104T023000Z')
        expect(s).toContain('DTSTART:20270104T060000Z\r\nDTEND:20270104T093000Z')
    })
    it('改時間、換順序，UID 不變；沒有 id 也一樣，重複的會分開', () => {
        const a = ev({ id: 'a' }), b = ev({ title: 'B' })
        const before = uids(tripToIcs(trip([a, b])))
        expect(uids(tripToIcs(trip([{ ...b, time: '18:00' }, { ...a, time: '07:00' }]))).sort()).toEqual([...before].sort())
        expect(new Set(uids(tripToIcs(trip([b, b])))).size).toBe(2)
    })
    it('每行不超過 75 bytes、中文不會切壞，內容不能插入新欄位', () => {
        const title = '超長的站名'.repeat(20)
        const s = tripToIcs(trip([ev({ title: `${title}\r\nATTENDEE:x;y,z\\` })]))
        for (const line of s.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
        expect(unfold(s)).toContain(`SUMMARY:${title}\\nATTENDEE:x\\;y\\,z\\\\`)
        expect(s).not.toMatch(/^ATTENDEE/m)
    })
    it('沒填時間的變整天；日期壞掉時還是完整的空檔', () => {
        expect(tripToIcs(trip([ev({ time: '' })]))).toContain('DTSTART;VALUE=DATE:20270104\r\nDTEND;VALUE=DATE:20270105')
        expect(tripToIcs({ ...trip([ev({})]), startDate: '2027-99-99' })).toMatch(/END:VCALENDAR\r\n$/)
    })
})

describe('傳到 LINE', () => {
    it('一天的文字和結算文字', () => {
        expect(dayLabel('2027-01-04', 3)).toBe('1/7（四）')
        expect(dayText('九州', '2027-01-04', { events: [SECRET] }, 0)).toBe('【九州】第 1 天 1/4（一）\n\n↓ 福岡市地鐵 機場線 14:30→14:36\n10:00 一蘭\n📍博多')
        expect(settlementText('九州', [{ from: 'u1', to: 'u2', amount: 3200 }], id => ({ u1: '小安', u2: '小班' })[id] || id, '¥')).toBe('【九州】結算\n\n小安 → 小班：¥3,200')
        expect(lineShareUrl('a b&c\n哈')).toBe('https://line.me/R/share?text=a%20b%26c%0A%E5%93%88')
    })
})

describe('整天路線', () => {
    const at = (title: string, lng: number, type?: 'walk' | 'drive' | 'public' | 'flight') => ev({ title, lat: 33.5, lng, ...(type ? { transports: [{ type }] } : {}) })
    const params = (u: string) => new URL(u).searchParams

    it('走路、開車每 5 站一段，前一段的終點接後一段', () => {
        const links = routeLinks([1, 2, 3, 4, 5, 6, 7].map(n => at(`${n}`, 130 + n)), 'driving')
        expect(links.map(l => l.stops)).toEqual([['1', '2', '3', '4', '5'], ['5', '6', '7']])
        expect(params(links[0].url).get('waypoints')).toBe('33.5,132|33.5,133|33.5,134')
        expect(params(links[1].url).get('origin')).toBe('33.5,135')
    })
    it('照行程：搭車單獨一段，飛機不列，沒填交通時近的走路', () => {
        const links = routeLinks([at('a', 130), at('b', 130.01, 'walk'), at('c', 130.02, 'walk'), at('d', 130.3, 'public'), at('e', 130.6, 'public'), at('f', 130.601), at('g', 121, 'flight')])
        expect(links.map(l => [l.mode, l.stops.join('')])).toEqual([['walking', 'abc'], ['transit', 'cd'], ['transit', 'de'], ['walking', 'ef']])
    })
    it('同一個地方連著兩筆只算一站；沒地點的跳過；不到兩站就沒有路線', () => {
        expect(routeLinks([at('a', 130), at('a2', 130), ev({ title: '', location: '' })])).toEqual([])
        expect(params(routeLinks([ev({ title: 'x', location: '博多駅' }), at('b', 130)])[0].url).get('origin')).toBe('博多駅')
    })
})
