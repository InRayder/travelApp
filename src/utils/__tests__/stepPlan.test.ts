import { describe, expect, it } from 'vitest'
import { SPOT_CITIES, findSpotCity } from '../../data/spots'
import { areaFor, computePlan, overNewYear, scorePlan, travelOf, type PlanInput, type PlanStop, type Want } from '../stepPlan'
import { distanceKm } from '../../services/tripCheck'

const city = findSpotCity('福岡')!
const spots: PlanStop[] = city.spots.map(s => ({ ...s, open: s.open && s.open * 60, close: s.close && s.close * 60 }))
const id = (name: string) => spots.find(s => s.name.startsWith(name))!.id
const picks = (names: Record<string, Want>) => Object.fromEntries(Object.entries(names).map(([n, w]) => [id(n), w]))
/** 2027-03-12 是星期五 */
const input = (o: Partial<PlanInput> = {}): PlanInput => ({
    startDate: '2027-03-12', days: 4, arr: 690, dep: 900, home: { lat: city.lat, lng: city.lng }, pace: 1,
    picks: picks({ 門司港: 2, 唐戶市場: 1, 小倉城: 1, 太宰府天滿宮: 2, 九州國立博物館: 1, 大濠公園: 1, 福岡塔: 1, 博多運河城: 1 }),
    moved: {}, stay: {}, order: {}, ...o,
})
const run = (o: Partial<PlanInput> = {}, list = spots) => computePlan(list, input(o))

describe('第一站約得早', () => {
    const at = (times: Record<string, number>) => spots.map(s => { const k = Object.keys(times).find(n => s.name.startsWith(n)); return k ? { ...s, at: times[k] } : s })
    const day = (o: Partial<PlanInput>, times: Record<string, number>) => run({ days: 1, arr: null, dep: null, picks: picks(Object.fromEntries(Object.keys(times).map(n => [n, 2 as Want]))), moved: Object.fromEntries(Object.keys(times).map(n => [id(n), 0])), ...o }, at(times)).lines[0]
    it('提早出門，照約好的時間到，後面也不會延後', () => {
        const l = day({}, { 門司港: 560, 唐戶市場: 720 })
        expect(l.rows.filter(r => !r.meal).map(r => [r.start, r.bad])).toEqual([[560, ''], [720, '']])
        expect(l.from).toBe(560 - l.rows[0].travel!.min)
    })
    it('不早的照樣 9:00 出門', () => expect(day({}, { 門司港: 780 }).from).toBe(540))
    it('抵達那天不會比下飛機還早，趕不上照樣提醒', () => {
        const l = day({ arr: 480 }, { 門司港: 560 })
        expect(l.from).toBe(540)
        expect(l.rows[0].bad).toContain('會來不及')
        expect(day({ arr: 420 }, { 門司港: 560 }).from).toBe(495)
    })
    it('兩站時間真的衝突，第二站還是會提醒', () => {
        expect(day({}, { 太宰府天滿宮: 540, 門司港: 570 }).rows.filter(r => !r.meal).map(r => !!r.bad)).toEqual([false, true])
    })
})

describe('分天', () => {
    it('同一帶排同一天，遠的自己一天，全部放得下', () => {
        const p = run()
        const dayOf = (n: string) => p.plan.findIndex(d => d.includes(id(n)))
        expect(p.out).toEqual([])
        expect(dayOf('門司港')).toBe(dayOf('小倉城'))
        expect(dayOf('太宰府')).toBe(dayOf('九州國立'))
        expect(dayOf('太宰府')).not.toBe(dayOf('門司港'))
        expect(p.bad).toBe(0)
        expect(p.plan.flat()).toHaveLength(8)
    })
    it('公休那天不排：九州國立博物館星期一休', () => {
        // 2027-03-15 是星期一
        const p = run({ startDate: '2027-03-15', days: 1, arr: null, dep: null, picks: picks({ 九州國立博物館: 2 }) })
        expect(p.out).toEqual([id('九州國立')])
        const forced = run({ startDate: '2027-03-15', days: 2, arr: null, dep: null, picks: picks({ 九州國立博物館: 2 }), moved: { [id('九州國立')]: 0 } })
        expect(forced.lines[0].rows.find(r => r.id === id('九州國立'))!.bad).toBe('這天公休')
        expect(forced.fixOf(0, id('九州國立'))).toEqual({ text: '改到 3/16', move: 1 })
    })
    it('晚上才到、早上就飛的那天不排，也不算空白的一天', () => {
        const p = run({ arr: 1260, dep: 600 })
        expect(p.plan[0]).toEqual([])
        expect(p.plan[3]).toEqual([])
        expect(p.usable).toEqual([1, 2])
        expect(p.lines[0].rows).toEqual([])
    })
    it('放不下時先留一定要的，其他進備案；挑全部也不會壞掉', () => {
        const all = Object.fromEntries(spots.map(s => [s.id, (s.name.startsWith('太宰府') || s.name === '小倉城' ? 2 : 1) as Want]))
        const p = run({ picks: all })
        expect(p.out.length).toBeGreaterThan(5)
        expect(p.out).not.toContain(id('太宰府'))
        expect(p.out).not.toContain(id('小倉城'))
        expect(new Set([...p.plan.flat(), ...p.out]).size).toBe(spots.length)
        expect(p.plan.flat().length + p.out.length).toBe(spots.length)
        expect(p.bad).toBe(0)
    })
    it('自己換過的站不會再被移動；步調越充實排得越多', () => {
        const many = Object.fromEntries(spots.slice(0, 24).map(s => [s.id, 1 as Want]))
        const n = ([0, 1, 2] as const).map(pace => run({ picks: many, pace }).plan.flat().length)
        expect(n[0]).toBeLessThanOrEqual(n[1])
        expect(n[1]).toBeLessThanOrEqual(n[2])
        for (const pace of [0, 1, 2] as const) expect(run({ pace, moved: { [id('福岡塔')]: 2 } }).plan[2]).toContain(id('福岡塔'))
    })
    it('天數變少時，原本那天的站重新分', () => {
        const p = run({ days: 2, moved: { [id('福岡塔')]: 3 } })
        expect([...p.plan.flat(), ...p.out]).toContain(id('福岡塔'))
        expect(p.plan).toHaveLength(2)
    })
    it('沒有位置的站先留給使用者選哪天；選好就排進去', () => {
        const mine: PlanStop = { id: 'x', name: '巷口甜點店', area: '', min: 30, category: 'food' }
        const list = [...spots, mine]
        expect(run({ picks: { x: 1 } }, list).loose).toEqual(['x'])
        const p = run({ picks: { x: 1 }, moved: { x: 1 } }, list)
        expect(p.loose).toEqual([])
        expect(p.lines[1].rows.find(r => r.id === 'x')!.travel).toEqual({ mode: 'unknown', min: 30 })
    })
})

describe('接時間', () => {
    it('抵達後 60 分、起飛前 150 分不排景點', () => {
        const p = run()
        expect(p.win(0)).toEqual([750, 1230])
        expect(p.win(3)).toEqual([540, 750])
        expect(run({ arr: null, dep: null }).win(0)).toEqual([540, 1230])
    })
    it('每一站接得上，午餐晚餐各一次，本來就是吃的算一餐', () => {
        const p = run()
        for (const l of p.lines) {
            for (let k = 1; k < l.rows.length; k++) {
                const a = l.rows[k - 1], b = l.rows[k]
                expect(b.start).toBeGreaterThanOrEqual(a.start + a.min + (b.travel?.min || 0))
            }
            for (const m of ['lunch', 'dinner']) expect(l.rows.filter(r => r.id === m).length).toBeLessThanOrEqual(1)
        }
        const day = p.plan.findIndex(d => d.includes(id('唐戶市場')))
        const eatAt = p.lines[day].rows.find(r => r.id === id('唐戶市場'))!.start
        if (eatAt >= 630 && eatAt <= 840) expect(p.lines[day].rows.some(r => r.id === 'lunch')).toBe(false)
    })
    it('快關門就先去；還是不行就縮短', () => {
        const museum = id('九州國立'), shrine = id('太宰府'), ruin = id('觀世音寺'), k = id('寶滿宮')
        const p = run({ picks: { [museum]: 1, [shrine]: 1, [ruin]: 1, [k]: 1 }, moved: { [museum]: 1, [shrine]: 1, [ruin]: 1, [k]: 1 }, order: { 1: [shrine, ruin, k, museum] }, stay: { [shrine]: 240, [k]: 120 } })
        expect(p.lines[1].rows.find(r => r.id === museum)!.bad).toContain('17:00 關門')
        expect(p.fixOf(1, museum)).toEqual({ text: '改成先去這裡', first: true })
        const alone = run({ picks: { [museum]: 1 }, moved: { [museum]: 1 }, stay: { [museum]: 600 } })
        expect(alone.fixOf(1, museum).stay).toBeGreaterThanOrEqual(30)
    })
    it('趕不上飛機會提醒', () => {
        const p = run({ moved: { [id('門司港')]: 3, [id('小倉城')]: 3 } })
        expect(p.lines[3].rows.some(r => r.bad === '會趕不上去機場')).toBe(true)
    })
    it('晚上才開的排最後，算晚餐', () => {
        const y = id('中洲屋台街')
        const p = run({ picks: picks({ 中洲屋台街: 1, 櫛田神社: 1, 福岡塔: 1 }), moved: { [y]: 1, [id('櫛田')]: 1, [id('福岡塔')]: 1 } })
        const rows = p.lines[1].rows
        expect(rows[rows.length - 1].id).toBe(y)
        expect(rows[rows.length - 1].start).toBeGreaterThanOrEqual(1080)
        expect(rows.some(r => r.id === 'dinner')).toBe(false)
    })
    it('約好時間的站照時間排，早到就等；約得早就提早出門', () => {
        const at = (m: number) => spots.map(s => (s.id === id('福岡塔') ? { ...s, at: m } : s))
        const o = { picks: picks({ 福岡塔: 1, 櫛田神社: 1, 大濠公園: 1 }), moved: { [id('福岡塔')]: 1, [id('櫛田')]: 1, [id('大濠')]: 1 } }
        const row = (m: number) => run(o, at(m)).lines[1].rows.find(r => r.id === id('福岡塔'))!
        expect(row(900)).toMatchObject({ start: 900, bad: '' })
        // 9:05 到得了；福岡塔 9:30 才開，從開門算起
        expect(row(545)).toMatchObject({ start: 570, bad: '' })
    })
    it('整天的樂園自己一天', () => {
        const osaka = findSpotCity('大阪')!, list: PlanStop[] = osaka.spots.map(s => ({ ...s, open: s.open && s.open * 60, close: s.close && s.close * 60 }))
        const usj = list.find(s => s.allDay)!.id
        const p = run({ home: osaka, picks: Object.fromEntries(list.map(s => [s.id, 1 as Want])) }, list)
        const d = p.plan.findIndex(x => x.includes(usj))
        expect(d).toBeGreaterThan(0)
        expect(p.plan[d]).toEqual([usj])
        expect(p.lines[d].rows.map(r => r.id)).toEqual([usj, 'dinner'])
        expect(p.bad).toBe(0)
    })
})

describe('建議加站、完成度', () => {
    it('建議的站加了也來得及', () => {
        const p = run({ picks: picks({ 大濠公園: 1 }) })
        const i = p.plan.findIndex(d => d.length)
        const tip = p.tipOf(i)!
        expect(tip).toBeTruthy()
        expect(run({ picks: { ...picks({ 大濠公園: 1 }), [tip]: 1 }, moved: { [id('大濠')]: i, [tip]: i } }).bad).toBe(0)
    })
    it('不用 AI 拿到 80 分，補完三種 95 分', () => {
        const p = run(), o = { arr: true, dep: true, hotel: true }
        expect(scorePlan(p, o).total).toBe(80)
        expect(scorePlan(p, { ...o, food: true, points: true, tips: true }).total).toBe(95)
        expect(scorePlan(run({ picks: {} }), { arr: false, dep: false, hotel: false }).total).toBe(0)
    })
    it('年底年初', () => {
        expect(overNewYear('2026-12-26', 3)).toBe(true)
        expect(overNewYear('2027-01-05', 5)).toBe(false)
        expect(overNewYear('2027-03-12', 4)).toBe(false)
    })
})

describe('距離與景點資料', () => {
    it('近的走路、遠的搭車、沒有位置抓 30 分', () => {
        expect(travelOf({ lat: 33.59, lng: 130.41 }, { lat: 33.593, lng: 130.411 }).mode).toBe('walk')
        expect(travelOf(city, spots.find(s => s.name.startsWith('門司港'))!)).toMatchObject({ mode: 'public' })
        expect(travelOf(null, city).mode).toBe('unknown')
    })
    it('自己加的站歸到最近的一帶', () => {
        expect(areaFor({ lat: 33.519, lng: 130.533 }, city)).toBe('dazaifu')
        expect(areaFor({ lat: 32.8, lng: 130.7 }, city)).toBe('@32.8,130.7')
        expect(areaFor({}, city)).toBe('')
    })
    it('景點資料完整：代號不重複、有這一帶、位置在城市附近、時間合理', () => {
        const ids = SPOT_CITIES.flatMap(c => c.spots.map(s => s.id))
        expect(new Set(ids).size).toBe(ids.length)
        for (const c of SPOT_CITIES) {
            expect(c.spots.length, c.name).toBeGreaterThanOrEqual(30)
            for (const s of c.spots) {
                expect(c.areas.some(a => a.id === s.area), s.name).toBe(true)
                expect(distanceKm(c, s)!, s.name).toBeLessThan(75)
                if (s.close) expect((s.open ?? 0) * 60 + (s.allDay ? 0 : s.min), s.name).toBeLessThanOrEqual(s.close * 60)
                for (const d of s.closed || []) expect(d >= 0 && d <= 6).toBe(true)
            }
            for (const a of c.areas) expect(c.spots.some(s => s.area === a.id), a.name).toBe(true)
        }
    })
})
