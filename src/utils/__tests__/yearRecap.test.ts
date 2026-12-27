import { exampleYear } from '../../data/yearExample'
import { describe, expect, it } from 'vitest'
import type { Sticker } from '../collection'
import type { PassportEntry } from '../passport'
import { buildTripSide } from '../tripSide'
import type { Day } from '../../stores/types'
import { buildYearRecap, nextTripOf, yearCards, yearsOf } from '../yearRecap'

const entry = (o: Partial<PassportEntry>): PassportEntry => ({
    v: 1, title: '行程', country: 'jp', countryName: '日本', cities: [], start: '2026-01-01', end: '2026-01-01', days: 1, spots: 0, km: 0, path: [],
    liked: [], disliked: [], wishlist: [], spotsPerDay: 0, moments: [], drive: false, diaryDays: 0, expenses: 0, updatedAt: '', ...o,
})
const place = (name: string) => ({ name, cat: 'food' })
const wish = (name: string, must = false) => ({ name, desc: '', tags: [], must })
const sticker = (id: string, date: string): Sticker => ({ id, key: `${id}${date}`, type: id.split(':')[0] as Sticker['type'], name: id, date, lv: 1, tripId: 'a', tripTitle: '' })
const trips = [
    { id: 'b', entry: entry({ title: '關西', cities: ['京都', '大阪'], start: '2026-10-29', end: '2026-11-02', days: 5, spots: 20, km: 300, spendTwd: 30000, cover: 'k.jpg', liked: [place('一蘭'), place('錦市場'), place('嵐山')], wishlist: [wish('姬路'), wish('奈良', true)] }) },
    { id: 'a', entry: entry({ title: '台南', country: 'tw', countryName: '台灣', cities: ['台南'], start: '2026-02-14', end: '2026-02-16', days: 3, spots: 9, km: 40, liked: [place('一 蘭'), place('牛肉湯')], wishlist: [wish('錦市場')], moments: [{ date: '2026-02-14', text: 'x', photo: 't.jpg' }] }) },
    { id: 'c', entry: entry({ title: '跨年', start: '2025-12-30', end: '2026-01-02', days: 4, cities: ['東京'] }) },
]
const build = (year = 2026, more = {}) => buildYearRecap(year, trips, { today: '2026-12-27', ...more })!

describe('年度回顧', () => {
    it('跨年的算在出發那年；沒有旅行的年份是 null', () => {
        expect(yearsOf(trips)).toEqual([2026, 2025])
        expect(build(2025).trips.map(t => t.id)).toEqual(['c'])
        expect(build(2025).live).toBe(false)
        // 12 月起就算做好了
        expect(build().early).toBe(false)
        expect(buildYearRecap(2026, trips, { today: '2026-11-30' })!.early).toBe(true)
        expect(buildYearRecap(2024, trips, { today: '2026-12-27' })).toBeNull()
    })
    it('加總、每個月幾天、城市和花費', () => {
        const r = build()
        expect(r.trips.map(t => t.id)).toEqual(['a', 'b'])
        expect(r.totals).toMatchObject({ trips: 2, days: 8, cities: 3, countries: 2, spots: 29, km: 340 })
        expect(r.months.map(m => m.days)).toEqual([0, 3, 0, 0, 0, 0, 0, 0, 0, 3, 2, 0])
        expect(r.months[1].place).toBe('台南')
        // 好幾座城市就寫國家
        expect(r.months[9]).toEqual({ days: 3, place: '日本', trip: 1 })
        expect(r.cities).toEqual(['台南', '京都', '大阪'])
        expect(r.spendTwd).toBe(30000)
        expect(r.photos).toEqual(['k.jpg', 't.jpg'])
        // 跨到隔年的天數不算進這一年的月份
        expect(build(2025).months[11].days).toBe(2)
    })
    it('最愛：去兩趟都按讚的先，其他每趟輪流；想去的不放已經按讚的，必去的先', () => {
        const r = build()
        expect(r.liked.map(l => l.name)).toEqual(['一 蘭', '錦市場', '牛肉湯'])
        expect(r.liked[0].note).toBe('去了 2 趟都按讚')
        expect(new Set(r.liked.map(l => l.note)).size).toBe(3)
        expect(r.wishes).toEqual(['奈良', '姬路'])
    })
    it('貼紙只算今年的，每一種放一張', () => {
        const r = build(2026, { stickers: [sticker('kind:shrine', '2026-10-30'), sticker('kind:shrine', '2026-10-31'), sticker('city:tw:台南', '2026-02-14'), sticker('ach:first', '2025-12-30')] })
        expect(r.stickerCount).toBe(3)
        expect(r.stickers.map(s => s.id)).toEqual(['city:tw:台南', 'kind:shrine'])
    })
    it('和幾個人出過國：同名算一個，國內的另外算；分不出自己的那趟扣掉一個', () => {
        const side = (mates: string[], unsure = false) => ({ mates, unsure, planned: 3, skipped: [], extra: 0 })
        const p = build(2026, { sides: { a: side(['小美', '媽媽']), b: side(['小美', '阿 德']) } }).people!
        expect(p).toMatchObject({ abroad: 1, abroadDays: 5, abroadMates: 2, mates: 3, solo: 0 })
        expect(p.trips).toEqual([{ place: '台南', month: 2, mates: 2 }, { place: '日本', month: 10, mates: 2 }])
        expect(build(2026, { sides: { b: side(['阿哲', '小美'], true) } }).people!.abroadMates).toBe(1)
        expect(build().people).toBeNull()
    })
    it('計畫和實際：沒去的、臨時多去的；只有一部分行程翻得到時看得出來', () => {
        const day = { events: [{ id: '1', title: '錦市場', category: 'food' }, { id: '2', title: '貴船神社', category: 'fun' }, { id: '3', title: '飯店', category: 'stay' }] } as unknown as Day
        const stop = (s: 'visited' | 'skipped', x = false) => ({ s, x, by: 'manual' as const, d: '', t: '', at: '' })
        const b = buildTripSide({ days: [day], stops: { 2: stop('skipped'), x: stop('visited', true) }, names: ['我', '小美'], myNames: [], owner: false })
        expect(b).toEqual({ mates: ['小美'], unsure: false, planned: 2, skipped: ['貴船神社'], extra: 1 })
        const r = build(2026, { sides: { b }, upcoming: 2 })
        expect(r.plan).toEqual({ planned: 2, went: 1, skipped: ['貴船神社'], extra: 1, wishes: 2, upcoming: 2 })
        expect([r.known, r.trips.length]).toEqual([1, 2])
        expect(buildTripSide({ days: [], stops: {}, names: ['阿哲', '小美'], myNames: ['小美'], owner: true }).mates).toEqual(['阿哲'])
        expect(buildTripSide({ days: [], stops: {}, names: ['阿哲', '小美'], myNames: [], owner: false }).unsure).toBe(true)
    })
    it('去最多的類型：同一個地方只算一次；電車和飛行加起來', () => {
        const f = { v: 1, title: '', start: '', end: '', hits: {}, updatedAt: '', places: [{ n: '八坂神社', d: '', k: 'shrine' as const }, { n: '八坂 神社', d: '', k: 'shrine' as const }, { n: '錦市場', d: '', k: 'market' as const, f: 'street' as const }, { n: '伏見稻荷', d: '', k: 'shrine' as const }], moves: [{ d: '', rail: 3, fly: 1700 }, { d: '', rail: 2, fly: 0 }] }
        const r = build(2026, { facts: { b: f, c: f } })
        expect(r.tops).toEqual([{ name: '神社', n: 2 }, { name: '市場', n: 1 }, { name: '小吃', n: 1 }])
        expect(r.nums.slice(0, 2)).toEqual([{ label: '搭了電車', n: 5, unit: '段' }, { label: '飛了', n: 1700, unit: '公里' }])
        expect(yearCards(r)).toContain('collect')
    })
    it('沒東西的卡片不放', () => {
        expect(yearCards(build())).toEqual(['cover', 'months', 'map', 'best', 'end'])
        expect(yearCards(build(2025))).toEqual(['cover', 'months', 'map', 'end'])
    })
    it('下一趟是還沒出發裡最近的', () => {
        expect(nextTripOf([{ title: '遠', start: '2027-05-01' }, { title: '九州', start: '2027-01-05' }, { title: '今天', start: '2026-12-27' }, { title: '沒日期', start: '' }], '2026-12-27')).toEqual({ title: '九州', start: '2027-01-05', daysLeft: 9 })
        expect(nextTripOf([], '2026-12-27')).toBeNull()
    })

    it('還沒有旅行時的範例，每年都做得出來', () => {
        const r = exampleYear(2027)
        expect(r.totals.trips).toBe(3)
        expect(r.totals.days).toBe(14)
        expect(yearCards(r)).toEqual(expect.arrayContaining(['cover', 'months', 'map', 'best', 'end']))
    })
})
