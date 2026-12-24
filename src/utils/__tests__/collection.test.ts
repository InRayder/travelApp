import { describe, expect, it } from 'vitest'
import airports from '../../data/airports.json'
import { ACH_ART } from '../../data/badgeArt'
import { ACHIEVEMENTS } from '../../data/achievements'
import japan from '../../data/japanMap.json'
import type { Day, Event } from '../../stores/types'
import type { ActualStops } from '../actual'
import { badgeSvg } from '../badgeSvg'
import { almost, buildCollection, buildTripFacts, factsFromPassport, factsKey, prefectureOf, type FactsInput, type Prefecture, type TripFacts } from '../collection'

let n = 0
const ev = (title: string, o: Partial<Event> = {}): Event => ({ id: `e${++n}`, title, location: '', category: 'fun', time: '10:00', cost: 0, ...o })
const days = (...list: Event[][]): Day[] => list.map(events => ({ dateStr: '', events }))
const input = (o: Partial<FactsInput>): FactsInput => ({
    title: '九州', startDate: '2027-01-04', days: [], actual: {}, diaries: [], myUid: 'me', people: 1, expenses: [], base: 'JPY', currencies: { JPY: { symbol: '¥', rate: 1, name: '' } },
    airports: airports as Record<string, number[]>, now: new Date(2027, 0, 20), ...o,
})
const facts = (o: Partial<FactsInput>) => buildTripFacts(input(o))!
const rec = (e: Event, o: Partial<ActualStops[string]>): ActualStops => ({ [e.id!]: { s: 'visited', by: 'checkin', d: '2027-01-04', t: e.title, p: e.time, at: '', ...o } })

describe('整理一趟', () => {
    it('還沒出發、沒有日期不算', () => {
        expect(buildTripFacts(input({ days: days([ev('神社')]), now: new Date(2027, 0, 3) }))).toBeNull()
        expect(buildTripFacts(input({ days: days([ev('神社')]), startDate: '' }))).toBeNull()
    })
    it('當天：按了到了才算；過完那天沒記的也算；記了沒去的不算', () => {
        const a = ev('太宰府天滿宮'), b = ev('小倉城'), c = ev('海響館')
        const o = { days: days([a, b], [c]), now: new Date(2027, 0, 4, 20) }
        expect(facts({ ...o, actual: rec(a, { a: '10:05' }) }).places.map(p => p.n)).toEqual(['太宰府天滿宮'])
        expect(facts({ ...o, now: new Date(2027, 0, 5, 8), actual: rec(b, { s: 'skipped' }) }).places.map(p => p.n)).toEqual(['太宰府天滿宮'])
    })
    it('記著類型；交通和住宿不算地方，溫泉旅館算', () => {
        const f = facts({ days: days([ev('太宰府天滿宮'), ev('轉車', { category: 'transport' }), ev('商務旅館', { category: 'stay' }), ev('由布院溫泉旅館', { category: 'stay' })]) })
        expect(f.places.map(p => p.k)).toEqual(['shrine', 'onsen'])
    })
    it('名字拿掉括號和箭頭前面的交通', () => {
        expect(facts({ days: days([ev('關門海峽渡輪 → 唐戶市場（午餐）')]) }).places[0]).toMatchObject({ n: '唐戶市場', k: 'market' })
    })
    it('電車、渡輪、飛行距離；巴士不算電車', () => {
        const leg = (type: string, o = {}) => ({ type, ...o }) as never
        const f = facts({ days: days([ev('一', { transports: [leg('flight', { depAirport: 'TPE', arrAirport: 'FUK' }), leg('public', { line: '機場線' }), leg('public', { company: '西鐵巴士' }), leg('express'), leg('ferry'), leg('walk', { duration: 125 })] })]) })
        expect(f.moves[0].rail).toBe(2)
        expect(f.moves[0].fly).toBeGreaterThan(1200)
        expect(f.moves[0].fly).toBeLessThan(1400)
        expect(f.hits).toMatchObject({ fly: '2027-01-04', ferry: '2027-01-04', walker: '2027-01-04' })
    })
    it('早起、夜貓、準時、晚到都看真正記下的時間', () => {
        const a = ev('A'), b = ev('B', { time: '12:00' }), c = ev('C', { time: '15:00' }), d = days([a, b, c])
        expect(facts({ days: d }).hits).not.toHaveProperty('ontime')
        const on = { ...rec(a, { a: '10:08' }), ...rec(b, { a: '11:50' }), ...rec(c, { a: '15:00' }) }
        expect(facts({ days: d, actual: on }).hits).toHaveProperty('ontime')
        const late = facts({ days: d, actual: { ...on, ...rec(c, { a: '22:10' }), ...rec(a, { a: '06:50' }) } }).hits
        expect(late).toMatchObject({ early: '2027-01-04', owl: '2027-01-04', slow: '2027-01-04' })
        expect(late).not.toHaveProperty('ontime')
    })
    it('悠閒日不算第一天和最後一天', () => {
        const one = () => [ev('公園')]
        expect(facts({ days: days(one(), one()) }).hits).not.toHaveProperty('lazy')
        expect(facts({ days: days(one(), one(), one()) }).hits.lazy).toBe('2027-01-05')
    })
    it('滿滿一天、一日五餐、跨年、櫻花', () => {
        const f = facts({ startDate: '2026-12-31', days: days(Array.from({ length: 8 }, (_, i) => ev(`店${i}`, { category: i < 5 ? 'food' : 'shop' })), [ev('目黑川賞櫻'), ev('櫻花蝦炒飯', { category: 'food' })]) })
        expect(f.hits).toMatchObject({ packed: '2026-12-31', five: '2026-12-31', newyear: '2027-01-01', sakura: '2027-01-01' })
        expect(facts({ days: days([ev('櫻花蝦炒飯'), ev('櫻井二見浦')]) }).hits).not.toHaveProperty('sakura')
    })
    it('日記、預算、旅伴要走完才算', () => {
        const o: Partial<FactsInput> = {
            days: days([ev('A')], [ev('B')]), people: 2, budget: { currency: 'JPY', total: 1000, categories: {} } as never,
            expenses: [{ id: 'x', title: '飯', amount: 900, currency: 'JPY', category: 'food', date: '1/4', payer: '我', split: [] } as never],
            diaries: ['2027-01-04', '2027-01-05'].map(date => ({ date, uid: 'me', text: '好玩', photos: [], ratings: {} })),
        }
        expect(facts(o).hits).toMatchObject({ budget: '2027-01-05', together: '2027-01-05', diary: '2027-01-05' })
        expect(facts({ ...o, now: new Date(2027, 0, 5, 23) }).hits).not.toHaveProperty('budget')
        expect(facts({ ...o, expenses: [] }).hits).not.toHaveProperty('budget')
        expect(facts({ ...o, diaries: o.diaries!.slice(1) }).hits).not.toHaveProperty('diary')
    })
    it('內容一樣時，key 一樣（欄位順序、更新時間不影響）', () => {
        const f = facts({ days: days([ev('太宰府天滿宮', { lat: 33.52, lng: 130.53 })]) })
        const same: TripFacts = { ...f, updatedAt: 'x', places: f.places.map(p => ({ ln: p.ln, la: p.la, k: p.k, d: p.d, n: p.n })) }
        expect(factsKey(same)).toBe(factsKey(f))
    })
})

const trip = (o: Partial<TripFacts>): TripFacts => ({ v: 1, title: 'T', start: '2026-04-01', end: '2026-04-03', places: [], moves: [], hits: { first: '2026-04-01' }, updatedAt: '', ...o })

describe('全部加起來', () => {
    it('貼紙寫第一次去的地方；同一個地方只算一個', () => {
        const c = buildCollection({
            b: trip({ start: '2026-10-01', end: '2026-10-02', places: [{ n: '住吉神社', d: '2026-10-01', k: 'shrine' }, { n: '太宰府天滿宮', d: '2026-10-02', k: 'shrine' }] }),
            a: trip({ title: '春天', places: [{ n: '太宰府天滿宮', d: '2026-04-02', k: 'shrine', la: 33.52, ln: 130.53 }] }),
        }, { today: '2027-01-01' })
        const shrine = c.kinds.find(k => k.id === 'shrine')!
        expect(shrine.places.map(p => p.name)).toEqual(['太宰府天滿宮', '住吉神社'])
        expect(shrine.sticker).toMatchObject({ id: 'kind:shrine', name: '太宰府天滿宮', date: '2026-04-02', tripTitle: '春天' })
        expect(c.cities.map(x => x.id)).toEqual(['city:jp:太宰府'])
        expect(c.achievements.find(a => a.id === 'first')!.sticker!.date).toBe('2026-04-01')
    })
    it('累計型：達標那天拿到，沒達標顯示進度', () => {
        const c = buildCollection({
            a: trip({ moves: [{ d: '2026-04-01', rail: 12, fly: 0 }] }), b: trip({ start: '2026-08-01', end: '2026-08-02', moves: [{ d: '2026-08-02', rail: 9, fly: 25000 }] }),
        }, { today: '2027-01-01', stamps: Array.from({ length: 10 }, (_, i) => `2026-05-${10 + i}T00:00:00Z`) })
        const ach = (id: string) => c.achievements.find(a => a.id === id)!
        expect(ach('rail').sticker!.date).toBe('2026-08-02')
        expect(ach('stamps').sticker!.date).toBe('2026-05-19')
        expect(ach('seasons')).toMatchObject({ have: 2, sticker: null })
        expect(almost(c).map(a => a.id)).toEqual(['globe', 'seasons'])
    })
    it('只有護照的舊行程：算得到城市', () => {
        const c = buildCollection({ p: factsFromPassport({ title: '東京', start: '2025-05-01', end: '2025-05-05', path: [{ lat: 35.68, lng: 139.76 }] } as never) }, { today: '2027-01-01' })
        expect(c.cities.map(x => x.name)).toEqual(['東京'])
        expect(c.kinds.every(k => !k.sticker)).toBe(true)
    })
    it('還沒出發的行程不算', () => {
        expect(buildCollection({ a: trip({}) }, { today: '2026-03-01' }).stickers).toEqual([])
    })
})

describe('都道府縣', () => {
    const map = japan as Prefecture[]
    it('47 個都在', () => { expect(map.map(m => m.c)).toEqual(Array.from({ length: 47 }, (_, i) => i + 1)) })
    it.each([['札幌', 43.06, 141.35, 1], ['東京鐵塔', 35.66, 139.75, 13], ['迪士尼', 35.63, 139.88, 12], ['京都', 35.01, 135.77, 26], ['大阪', 34.69, 135.5, 27], ['宮島', 34.3, 132.32, 34], ['下關唐戶', 33.96, 130.94, 35], ['門司港', 33.94, 130.96, 40], ['由布院', 33.27, 131.37, 44], ['那霸', 26.21, 127.68, 47], ['石垣', 24.34, 124.16, 47], ['奄美', 28.37, 129.49, 46]])('%s', (_n, la, ln, code) => { expect(prefectureOf(la, ln, map)).toBe(code) })
    it.each([['台北', 25.03, 121.56], ['首爾', 37.57, 126.98], ['釜山', 35.18, 129.08]])('%s 不是日本', (_n, la, ln) => { expect(prefectureOf(la, ln, map)).toBeNull() })
})

describe('貼紙的圖', () => {
    it('24 張成就都有圖', () => { expect(Object.keys(ACH_ART).sort()).toEqual(ACHIEVEMENTS.map(a => a.id).sort()) })
    it('地名當成純文字；太長會截斷', () => {
        const svg = badgeSvg({ id: 'kind:shrine', name: '<img src=x onerror=1>'.repeat(3), date: '2027-01-08' })
        expect(svg).not.toContain('<img')
        expect(svg).toContain('…')
        expect(badgeSvg({ id: 'city:jp:福岡', name: '福岡', date: '2027-01-08' })).toContain('2027.1.8')
    })
    it('同一張畫兩次，id 不會撞在一起', () => {
        const ids = (s: string) => [...s.matchAll(/id="([^"]+)"/g)].map(m => m[1])
        const [a, b] = [0, 1].map(() => badgeSvg({ id: 'ach:fly', name: '', date: '' }))
        expect(ids(a).length).toBeGreaterThan(0)
        expect(ids(a).some(i => ids(b).includes(i))).toBe(false)
    })
})
