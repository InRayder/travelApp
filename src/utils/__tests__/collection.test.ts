import { describe, expect, it } from 'vitest'
import airports from '../../data/airports.json'
import { ACH_ART, CITY_ART } from '../../data/badgeArt'
import { ACHIEVEMENTS } from '../../data/achievements'
import { CITIES } from '../../data/cities'
import { REGIONS } from '../../data/regions'
import japan from '../../data/japanMap.json'
import korea from '../../data/koreaMap.json'
import taiwan from '../../data/taiwanMap.json'
import type { Day, Event } from '../../stores/types'
import type { ActualStops } from '../actual'
import { badgeSvg } from '../badgeSvg'
import { almost, drawOrder, stickerLabel, tripsByRegion, visitLevel, buildCollection, buildTripFacts, factsFromPassport, factsKey, needsRegions, regionOf, type FactsInput, type Region, type TripFacts } from '../collection'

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
        expect(facts({ days: days([ev('晚餐：牛腸鍋', { category: 'food' })]) }).places[0]).toMatchObject({ n: '牛腸鍋', f: 'hotpot' })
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
    it('賞楓、賞雪、煙火、祭典看站名；同名的吃的不算', () => {
        const f = facts({ days: days([ev('嵐山賞楓'), ev('札幌雪祭'), ev('隅田川花火大會')]) })
        expect(f.hits).toMatchObject({ maple: '2027-01-04', snow: '2027-01-04', firework: '2027-01-04', festival: '2027-01-04' })
        const no = facts({ days: days([ev('もみじ饅頭'), ev('雪花冰', { category: 'food' }), ev('花火鍋', { category: 'food' }), ev('祭祀用品店', { category: 'shop' })]) })
        for (const id of ['maple', 'snow', 'firework', 'festival']) expect(no.hits).not.toHaveProperty(id)
    })
    it('聖誕、自駕、10 天長途', () => {
        const f = facts({ startDate: '2026-12-20', days: days(...Array.from({ length: 10 }, () => [ev('A', { transports: [{ type: 'drive' }] as never })])) })
        expect(f.hits).toMatchObject({ xmas: '2026-12-24', drive: '2026-12-20', long: '2026-12-29' })
        expect(facts({ days: days([ev('A')]) }).hits).not.toHaveProperty('long')
    })
    it('餐廳記著美食類型，自己選的優先', () => {
        const f = facts({ days: days([ev('一蘭拉麵', { category: 'food' }), ev('叙々苑', { category: 'food', dish: 'yakiniku' }), ev('一風堂', { category: 'food', dish: 'none' }), ev('拉麵博物館')]) })
        expect(f.places.map(p => p.f)).toEqual(['ramen', 'yakiniku', undefined, undefined])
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
        const shrine = c.kinds.find(k => k.id === 'kind:shrine')!
        expect(shrine.all.map(p => p.name)).toEqual(['太宰府天滿宮', '住吉神社'])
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
    it('可以選外面擺哪一張；選的那張不見了就回到第一張', () => {
        const all = { a: trip({ places: [{ n: '一蘭 本店', d: '2026-04-01', f: 'ramen' }, { n: '一風堂', d: '2026-04-02', f: 'ramen' }] }) }
        const ramen = (picks: Record<string, string>) => buildCollection(all, { today: '2027-01-01', picks }).foods.find(k => k.id === 'food:ramen')!
        expect(ramen({}).sticker!.name).toBe('一蘭 本店')
        expect(ramen({ 'food:ramen': '一風堂' }).sticker!.name).toBe('一風堂')
        expect(ramen({ 'food:ramen': '關掉的店' }).sticker!.name).toBe('一蘭 本店')
        const c = buildCollection(all, { today: '2027-01-01' })
        expect(c.stickers.filter(s => s.type === 'food')).toHaveLength(2)
        expect(c.shown.filter(s => s.type === 'food')).toHaveLength(1)
    })
    it('去越多，外框越高級', () => {
        const lv = (n: number) => buildCollection({ a: trip({ places: Array.from({ length: n }, (_, i) => ({ n: `神社${i}`, d: '2026-04-01', k: 'shrine' as const })) }) }, { today: '2027-01-01' }).kinds[0].sticker!.lv
        expect([1, 2, 3, 5, 9, 10].map(lv)).toEqual([1, 1, 2, 3, 3, 4])
    })
    it('成就照達成幾次算外框；累計型是集滿幾輪', () => {
        const all = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`t${i}`, trip({ start: `2026-0${i + 1}-01`, end: `2026-0${i + 1}-03`, with: i < 3 ? 'family' : 'none', hits: { first: `2026-0${i + 1}-01`, together: `2026-0${i + 1}-03` }, moves: [{ d: `2026-0${i + 1}-01`, rail: 12, fly: 0 }] })]))
        const ach = (id: string) => buildCollection(all, { today: '2027-01-01' }).achievements.find(a => a.id === id)!
        expect(ach('family')).toMatchObject({ times: 3, sticker: { lv: 2, date: '2026-01-03' } })
        expect(ach('solo').sticker).toBeNull()
        expect(ach('crew')).toMatchObject({ times: 1, have: 5, sticker: { date: '2026-05-03' } })
        expect(ach('rail')).toMatchObject({ times: 3, have: 60, sticker: { lv: 2, date: '2026-02-01' } })
    })
    it('四季旅人第二輪要再各去一次', () => {
        const go = (...d: string[]) => buildCollection(Object.fromEntries(d.map((x, i) => [`t${i}`, trip({ start: x, end: x })])), { today: '2030-01-01' }).achievements.find(a => a.id === 'seasons')!
        expect(go('2026-04-01', '2026-07-01', '2026-10-01', '2026-12-30', '2027-01-05')).toMatchObject({ have: 4, times: 1 })
        expect(go('2026-04-01', '2026-07-01', '2026-10-01', '2026-12-30', '2027-04-01', '2027-07-01', '2027-10-01', '2028-01-01')).toMatchObject({ have: 8, times: 2 })
    })
    it('只有護照的舊行程：算得到城市', () => {
        const c = buildCollection({ p: factsFromPassport({ title: '東京', start: '2025-05-01', end: '2025-05-05', path: [{ lat: 35.68, lng: 139.76 }] } as never) }, { today: '2027-01-01' })
        expect(c.cities.map(x => x.name)).toEqual(['東京'])
        expect(c.kinds.every(k => !k.sticker)).toBe(true)
    })
    it('名單以外的地方拿縣市貼紙；不算在城市的數量裡', () => {
        const regions = { maps: REGIONS, airports: airports as Record<string, number[]> }
        const at = (n: string, la: number, ln: number, d = '2027-01-04') => ({ n, d, la, ln })
        const trip = (...places: TripFacts['places']): Record<string, TripFacts> => ({ t: { v: 1, title: '中部', start: '2027-01-04', end: '2027-01-06', places, moves: [], hits: {}, updatedAt: '' } })
        const all = trip(at('駿府城', 34.98, 138.38), at('濱名湖', 34.72, 137.6, '2027-01-05'), at('全州韓屋村', 35.82, 127.15), at('太宰府', 33.52, 130.53), at('桃園機場第二航廈', 25.08, 121.23), at('巴黎郊外', 48.4, 2.7))
        const c = buildCollection(all, { today: '2027-01-20', regions })
        expect(c.regions.map(r => [r.id, r.days])).toEqual([['region:jp:靜岡縣', 2], ['region:kr:全羅北道', 1]])
        expect(c.regions[0].places.map(p => p.name)).toEqual(['駿府城', '濱名湖'])
        expect(c.cities.map(x => x.name)).toEqual(['太宰府'])
        expect(c.countries.sort()).toEqual(['jp', 'kr'])
        expect(c.stickers.map(s => s.key)).toContain('region:jp:靜岡縣')
        expect(stickerLabel('region:jp:靜岡縣')).toBe('靜岡縣')
        // 資料還沒載入、或只去名單上的城市
        expect(buildCollection(all, { today: '2027-01-20' }).regions).toEqual([])
        expect([needsRegions(all), needsRegions(trip(at('太宰府', 33.52, 130.53)))]).toEqual([true, false])
        // 舊護照的足跡沒有名字：機場旁邊的不算
        expect(buildCollection(trip(at('', 25.0777, 121.2328), at('', 34.98, 138.38)), { today: '2027-01-20', regions }).regions.map(r => r.name)).toEqual(['靜岡縣'])
    })
    it('還沒出發的行程不算', () => {
        expect(buildCollection({ a: trip({}) }, { today: '2026-03-01' }).stickers).toEqual([])
    })
})

describe('都道府縣', () => {
    const map = japan as Region[]
    it('47 個都在', () => { expect(map.map(m => m.c)).toEqual(Array.from({ length: 47 }, (_, i) => i + 1)) })
    it.each([['札幌', 43.06, 141.35, 1], ['東京鐵塔', 35.66, 139.75, 13], ['迪士尼', 35.63, 139.88, 12], ['京都', 35.01, 135.77, 26], ['大阪', 34.69, 135.5, 27], ['宮島', 34.3, 132.32, 34], ['下關唐戶', 33.96, 130.94, 35], ['門司港', 33.94, 130.96, 40], ['由布院', 33.27, 131.37, 44], ['那霸', 26.21, 127.68, 47], ['石垣', 24.34, 124.16, 47], ['奄美', 28.37, 129.49, 46]])('%s', (_n, la, ln, code) => { expect(regionOf(la, ln, map)).toBe(code) })
    it.each([['台北', 25.03, 121.56], ['首爾', 37.57, 126.98], ['釜山', 35.18, 129.08]])('%s 不是日本', (_n, la, ln) => { expect(regionOf(la, ln, map)).toBeNull() })
})

describe('台灣、韓國的縣市', () => {
    const at = (map: unknown, la: number, ln: number) => (map as Region[]).find(m => m.c === regionOf(la, ln, map as Region[]))?.n
    it('被包住的市畫在外圍的縣上面，不會看不到', () => {
        const order = (map: unknown) => drawOrder(map as Region[]).map(r => r.n)
        const tw = order(taiwan), kr = order(korea)
        expect([tw.length, kr.length]).toEqual([22, 17])
        for (const [list, city, around] of [[tw, '台北市', '新北市'], [tw, '嘉義市', '嘉義縣'], [kr, '首爾', '京畿道'], [kr, '大邱', '慶尚北道'], [kr, '光州', '全羅南道']] as const) expect(list.indexOf(city), city).toBeGreaterThan(list.indexOf(around))
    })
    it('每個縣市列出去過的每一趟，新的在前面；同一趟只算一次', () => {
        const p = (tripId: string, date: string, name: string, lat = 25.03, lng = 121.57) => ({ tripId, tripTitle: tripId, date, name, lat, lng })
        const got = tripsByRegion([p('A', '2026-01-02', '台北 101'), p('A', '2026-01-01', '龍山寺'), p('A', '2026-01-02', '台北 101'), p('B', '2026-05-01', ''), p('B', '2026-05-02', '九份', 25.11, 121.85)], taiwan as Region[])
        expect(got.get(1)).toEqual([{ id: 'B', title: 'B', date: '2026-05-01', places: [] }, { id: 'A', title: 'A', date: '2026-01-01', places: ['台北 101', '龍山寺'] }])
        expect(got.get(3)?.map(t => t.id)).toEqual(['B'])
        expect([0, 1, 2, 3, 4, 5, 9].map(visitLevel)).toEqual([0, 1, 2, 3, 3, 4, 4])
    })
    it('22 個和 17 個都在', () => { expect([taiwan.length, korea.length]).toEqual([22, 17]) })
    it.each([['台北 101', 25.03, 121.57, '台北市'], ['九份', 25.11, 121.85, '新北市'], ['日月潭', 23.86, 120.92, '南投縣'], ['墾丁', 21.95, 120.8, '屏東縣'], ['嘉義車站', 23.48, 120.44, '嘉義市'], ['阿里山', 23.51, 120.8, '嘉義縣'], ['小琉球', 22.34, 120.37, '屏東縣'], ['蘭嶼', 22.05, 121.55, '台東縣'], ['馬公', 23.57, 119.57, '澎湖縣'], ['金門', 24.43, 118.32, '金門縣'], ['南竿', 26.16, 119.95, '連江縣'], ['太魯閣', 24.16, 121.62, '花蓮縣']])('%s', (_n, la, ln, name) => { expect(at(taiwan, la, ln)).toBe(name) })
    it.each([['首爾塔', 37.55, 126.99, '首爾'], ['仁川機場', 37.46, 126.44, '仁川'], ['水原', 37.28, 127.01, '京畿道'], ['海雲台', 35.16, 129.16, '釜山'], ['慶州', 35.84, 129.21, '慶尚北道'], ['全州', 35.82, 127.15, '全羅北道'], ['城山日出峰', 33.46, 126.94, '濟州道'], ['江陵', 37.75, 128.9, '江原道']])('%s', (_n, la, ln, name) => { expect(at(korea, la, ln)).toBe(name) })
    it.each([['福岡', 33.59, 130.4], ['與那國', 24.45, 122.99]])('%s 不是台灣也不是韓國', (_n, la, ln) => { expect(at(taiwan, la, ln) || at(korea, la, ln)).toBeUndefined() })
})

describe('貼紙的圖', () => {
    it('36 張成就都有圖', () => { expect(Object.keys(ACH_ART).sort()).toEqual(ACHIEVEMENTS.map(a => a.id).sort()) })
    it('台灣、日本、韓國的城市都有自己的圖，沒有重複，也沒有對不到城市的圖', () => {
        const names = CITIES.filter(c => ['tw', 'jp', 'kr'].includes(c[1])).map(c => c[0])
        expect(names.filter(n => !CITY_ART[n])).toEqual([])
        expect(Object.keys(CITY_ART).filter(n => !names.includes(n))).toEqual([])
        expect(new Set(Object.values(CITY_ART).map(a => a[1])).size).toBe(names.length)
    })
    it('86 個縣市都有自己的形狀', () => {
        const all = Object.entries(REGIONS).flatMap(([c, map]) => map.map(r => badgeSvg({ id: `region:${c}:${r.n}`, name: '', date: '' }).match(/viewBox="0 0 48 48"[^>]*><path d="([^"]+)/)![1]))
        expect(new Set(all).size).toBe(86)
        expect(all.every(d => d.split(/[MLZ ]/).filter(Boolean).every(n => Number(n) >= 0 && Number(n) <= 48))).toBe(true)
    })
    it('地名當成純文字；太長會截斷', () => {
        const svg = badgeSvg({ id: 'kind:shrine', name: '<img src=x onerror=1>'.repeat(3), date: '2027-01-08' })
        expect(svg).not.toContain('<img')
        expect(svg).toContain('…')
        expect(badgeSvg({ id: 'city:jp:福岡', name: '福岡', date: '2027-01-08' })).toContain('2027.1.8')
    })
    it('每一級的外框都不一樣', () => {
        for (const id of ['kind:shrine', 'food:ramen', 'city:jp:福岡', 'ach:solo']) {
            const plain = (lv: number) => badgeSvg({ id, name: '福岡', date: '', lv }).replace(/b\d+_/g, '')
            expect(new Set([1, 2, 3, 4].map(plain)).size).toBe(4)
        }
    })
    it('同一張畫兩次，id 不會撞在一起', () => {
        const ids = (s: string) => [...s.matchAll(/id="([^"]+)"/g)].map(m => m[1])
        const [a, b] = [0, 1].map(() => badgeSvg({ id: 'ach:fly', name: '', date: '' }))
        expect(ids(a).length).toBeGreaterThan(0)
        expect(ids(a).some(i => ids(b).includes(i))).toBe(false)
    })
})
