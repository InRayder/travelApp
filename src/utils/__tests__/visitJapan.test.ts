import { describe, expect, it } from 'vitest'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import type { Day, Event, Transport } from '../../stores/types'
import { arrivalOf, cleanEntry, entryIssue, firstStay, latin, splitZip, telForm, tidyAddr } from '../visitJapan'

const ev = (o: Partial<Event>): Event => ({ id: 'e', title: '站', location: '', category: 'fun', time: '10:00', cost: 0, ...o })
const fly = (o: Partial<Transport>) => ev({ category: 'flight', transports: [{ type: 'flight', ...o }] })
const days = (...list: Event[][]): Day[] => list.map(events => ({ dateStr: '', events }))

describe('抵達日本的航班', () => {
    it('範例行程：航班、出發地、在日本幾天', () => {
        const a = arrivalOf(EXAMPLE_TRIP.days!, EXAMPLE_TRIP.startDate!)
        expect(a).toMatchObject({ date: '2027-01-04', airline: 'IT', airlineName: '台灣虎航', number: '720', from: 'TAIPEI', nights: 6, found: true })
        expect(firstStay(EXAMPLE_TRIP.days!, a.date)?.event.title).toContain('Hotel Hakata')
    })
    it('先到香港再飛日本、又在日本轉國內線：取飛進日本的那一班', () => {
        const a = arrivalOf(days([fly({ flightNo: 'CX 401', depAirport: 'TPE', arrAirport: 'HKG' })], [fly({ flightNo: 'CX0520', depAirport: 'HKG', arrAirport: 'NRT' }), fly({ flightNo: 'NH1', depAirport: 'HND', arrAirport: 'CTS' })],
            [], [fly({ flightNo: 'JL99', depAirport: 'CTS', arrAirport: 'TPE' })], []), '2027-03-01')
        expect(a).toMatchObject({ date: '2027-03-02', airline: 'CX', number: '520', from: 'HONG KONG', nights: 3 })
    })
    it('半夜抵達算隔天；只寫在備註的航班也認得；沒有航班就用第一天', () => {
        expect(arrivalOf(days([fly({ flightNo: 'MM860', depAirport: 'TPE', arrAirport: 'HND', dep: '21:30', arr: '01:10' })], [], []), '2027-03-31')).toMatchObject({ date: '2027-04-01', nights: 2 })
        expect(arrivalOf(days([ev({ category: 'flight', title: '飛福岡', notes: '搭 br-106，08:10' })]), '2027-03-01')).toMatchObject({ airline: 'BR', number: '106' })
        expect(arrivalOf(days([], []), '2027-03-01')).toMatchObject({ date: '2027-03-01', found: false, number: '', nights: 2 })
    })
    it('第一晚的住宿：看入住日期，退房那筆不算', () => {
        const stay = (title: string, startDate = '', endDate = '') => ev({ title, category: 'stay', ...(startDate ? { stayInfo: { startDate, endDate, checkIn: '', checkOut: '' } } : {}) })
        expect(firstStay(days([stay('退房'), stay('A')]), '2027-03-01')?.event.title).toBe('A')
        expect(firstStay(days([stay('機場旅館', '2027-02-28', '2027-03-01')], [stay('B', '2027-03-01', '2027-03-03')]), '2027-03-01')?.event.title).toBe('B')
        expect(firstStay(days([]), '')).toBeNull()
    })
})

describe('官方網站收的格式', () => {
    it('長音、全形、電話、郵遞區號', () => {
        expect(latin('Kabukichō １−１９−１')).toBe('KABUKICHO 1-19-1')
        expect([telForm('+81 92-123-4567'), telForm('+81 (0)92 123 4567'), telForm('092-123-4567'), telForm('０９２１２３４５６７')]).toEqual(Array(4).fill('0921234567'))
        expect(splitZip('2-5-1 Hakataekimae, Hakata-ku, Fukuoka 812-0011')).toEqual({ zip: '8120011', addr: '2-5-1 Hakataekimae, Hakata-ku, Fukuoka' })
        expect(splitZip('092-123-4567').zip).toBe('')
    })
    it('整段貼上的地址只留町名和門牌', () => {
        expect(tidyAddr('日本 Kumamoto, Chuo Ward, Shimotori, 1 Chome−9−1').addr).toBe('SHIMOTORI 1-9-1')
        expect(tidyAddr('1 Chome-9-1 Shimotori, Chuo Ward, Kumamoto, 860-0807, Japan')).toEqual({ zip: '8600807', addr: '1-9-1 SHIMOTORI' })
        expect(tidyAddr('1-19-1 Kabukicho, Shinjuku-ku, Tokyo 160-0021, Japan')).toEqual({ zip: '1600021', addr: '1-19-1 KABUKICHO' })
        expect(tidyAddr('2-4 Gokushomachi, Hakata-ku, Fukuoka-shi').addr).toBe('2-4 GOKUSHOMACHI')
        for (const x of ['HAKATAEKIMAE 1-2-3', 'KABUKICHO 1-', 'KYOTO 1-2']) expect(tidyAddr(x).addr).toBe(x)
    })
    it('從 Google 地圖貼的那筆可以存', () => {
        const e = { zip: '8600807', addr: '日本 Kumamoto, Chuo Ward, Shimotori, 1 Chome−9−1', name: 'Daiwa Roynet Hotel Kumamoto Ginzadori PREMIER', tel: '81963120655' }
        expect(entryIssue(e)).toBe('')
        expect(cleanEntry(e)).toMatchObject({ addr: 'SHIMOTORI 1-9-1', tel: '0963120655' })
    })
    it('不能用的會說哪裡不對', () => {
        const ok = { zip: '812-0011', addr: 'Hakataekimae 1-2-3', name: 'Hotel Hakata', tel: '+81 92 123 4567' }
        expect(entryIssue(ok)).toBe('')
        expect(cleanEntry(ok)).toEqual({ zip: '8120011', addr: 'HAKATAEKIMAE 1-2-3', name: 'HOTEL HAKATA', tel: '0921234567' })
        expect(entryIssue({ ...ok, zip: '812' })).toContain('郵遞區號')
        expect(entryIssue({ ...ok, addr: 'KABUKICHO 1-' })).toContain('門牌')
        expect(entryIssue({ ...ok, addr: 'KABUKICHO' })).toContain('門牌')
        expect(entryIssue({ ...ok, addr: '博多駅前' })).toContain('「博多駅前」')
        expect(entryIssue({ ...ok, name: '博多飯店' })).toContain('英文')
        expect(entryIssue({ ...ok, tel: '0912' })).toContain('電話')
    })
})
