import { describe, it, expect } from 'vitest'
import { mergeOne, mergePlan, mergeStop } from '../tripMerge'

const ev = (id: string, time = '09:00', o: any = {}) => ({ id, time, title: id, category: 'food', ...o })
const plan = (days: any[][], backups: any[] = [], main: any = {}) => Object.fromEntries([
    ['trip', { title: 'T', startDate: '2027-01-04', backups, currencies: {}, ...main }],
    ...days.map((events, i) => [`days/d00${i}`, { dateStr: '', events, _i: i }])
])
const ids = (docs: any) => Object.keys(docs).filter(k => k !== 'trip').sort().map(k => docs[k].events.map((e: any) => e.id).join(''))

describe('mergePlan', () => {
    const base = plan([[ev('a')], [ev('b')], [ev('c')], [ev('d')]])

    it('我刪掉 Day 2、旅伴改 Day 4：後面的天往前移，旅伴的修改跟著走', () => {
        const { docs, clashes } = mergePlan(base, plan([[ev('a')], [ev('c')], [ev('d')]]), plan([[ev('a')], [ev('b')], [ev('c')], [ev('d', '09:00', { title: '新' }), ev('e', '10:00')]]))
        expect(ids(docs)).toEqual(['a', 'c', 'de'])
        expect((docs['days/d002'] as any).events[0].title).toBe('新')
        expect(clashes).toEqual([])
    })
    it('旅伴刪掉一天、我在那天加了一站：新的那站放進備案，不會不見', () => {
        const { docs } = mergePlan(base, plan([[ev('a')], [ev('b'), ev('x')], [ev('c')], [ev('d')]]), plan([[ev('a')], [ev('c')], [ev('d')]]))
        expect(ids(docs)).toEqual(['a', 'c', 'd'])
        expect((docs.trip as any).backups.map((e: any) => e.id)).toEqual(['x'])
    })
    it('我搬去別天、旅伴改時間：在新的那天，時間是旅伴的，只有一份', () => {
        const { docs } = mergePlan(base, plan([[], [ev('b'), ev('a')], [ev('c')], [ev('d')]]), plan([[ev('a', '15:00')], [ev('b')], [ev('c')], [ev('d')]]))
        expect(ids(docs)).toEqual(['', 'ba', 'c', 'd'])
        expect((docs['days/d001'] as any).events[1].time).toBe('15:00')
    })
    it('一邊刪掉沒人改過的站就刪；另一邊剛改過就留著', () => {
        const mine = plan([[], [], [ev('c')], [ev('d')]]), theirs = plan([[ev('a')], [ev('b', '09:00', { title: '改' })], [ev('c')], [ev('d')]])
        expect(ids(mergePlan(base, mine, theirs).docs)).toEqual(['', 'b', 'c', 'd'])
    })
    it('兩邊各加一天', () => {
        const d = [[ev('a')], [ev('b')], [ev('c')], [ev('d')]]
        expect(ids(mergePlan(base, plan([...d, [ev('m')]]), plan([...d, [ev('t', '10:00')]])).docs)).toEqual(['a', 'b', 'c', 'd', 'mt'])
    })
    it('沒有底稿（升級後第一次）：兩邊的站都留', () => {
        expect(ids(mergePlan({}, plan([[ev('a'), ev('m')]]), plan([[ev('a'), ev('t')], [ev('b')]])).docs)).toEqual([expect.stringMatching(/^(?=.*a)(?=.*m)(?=.*t)...$/), 'b'])
    })
    it('匯率：自己填的優先，自動更新的不提醒；都自己填才提醒', () => {
        const cur = (rate: number, manual = false, at = '1') => ({ currencies: { JPY: { rate, manual, at } } })
        const go = (m: any, t: any) => mergePlan(plan([], [], cur(1)), plan([], [], m), plan([], [], t))
        expect((go(cur(2, false, '2'), cur(3, true)).docs.trip as any).currencies.JPY.rate).toBe(3)
        expect(go(cur(2, false, '2'), cur(3, false, '3')).clashes).toEqual([])
        expect(go(cur(2, true), cur(3, true)).clashes).toMatchObject([{ key: 'rate', mine: 2, theirs: 3 }])
    })
})

it('mergeOne：備註都改過就都留；同一格不同才算衝突', () => {
    const b = { title: '攻略', notes: 'x', days: 1 }
    const r = mergeOne('guides/1', b, { ...b, notes: '我', days: 2 }, { ...b, notes: '他', days: 3 })
    expect(r.doc).toMatchObject({ notes: '他\n我', days: 2 })
    expect(r.clashes.map(c => c.key)).toEqual(['days'])
})

it('mergeStop：只存我動過的；地點和座標一起換；表單補的空欄位不算改過', () => {
    const base = ev('a', '09:00', { location: '舊', lat: 1, lng: 1 })
    const out = mergeStop<any>(base, { ...base, title: '我', link: '', notes: undefined, transports: [] }, { ...base, location: '新', lat: 2, lng: 2, notes: '他' })
    expect(out).toMatchObject({ title: '我', location: '新', lat: 2, lng: 2, notes: '他' })
})
