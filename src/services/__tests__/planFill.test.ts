import { describe, expect, it } from 'vitest'
import { computePlan, type PlanInput, type PlanStop } from '../../utils/stepPlan'
import { fillPrompt, fitFill, freeDays, normalizeFill, type FillInput, type FillItem } from '../planFill'

// 2027-03-01 是星期一
const home = { lat: 33.59, lng: 130.42 }
const st = (id: string, o: Partial<PlanStop> = {}): PlanStop => ({ id, name: id, ...home, area: 'a', min: 60, category: 'fun', ...o })
const all = [st('太宰府', { lat: 33.521, lng: 130.535, min: 120 }), st('櫛田神社'), st('糸島', { allDay: true, min: 480 })]
const input = (o: Partial<PlanInput> = {}): PlanInput => ({ startDate: '2027-03-01', days: 2, arr: null, dep: null, home, pace: 1, picks: { 太宰府: 2 }, moved: { 太宰府: 0 }, stay: {}, order: {}, ...o })
const fill = (i = input()): FillInput => { const plan = computePlan(all, i); return { place: '福岡', startDate: i.startDate, plan, days: freeDays(plan), home: { name: '博多', ...home }, pace: '剛好' } }
const ai = (name: string, o = {}) => ({ day: 1, name, local: name, kind: 'fun', min: 60, lat: 33.52, lng: 130.53, why: '很近', ...o })
const norm = (items: unknown[], i = input()) => normalizeFill({ items }, fill(i), all, n => `x-${n}`)

describe('剩下的請 AI 補', () => {
    it('排滿和要玩一整天的天不補', () => {
        expect(freeDays(computePlan(all, input())).map(x => x.day)).toEqual([0, 1])
        expect(freeDays(computePlan(all, input({ picks: { 糸島: 1 }, moved: { 糸島: 0 } }))).map(x => x.day)).toEqual([1])
        expect(freeDays(computePlan(all, input({ stay: { 太宰府: 480 } }))).map(x => x.day)).toEqual([1])
    })
    it('告訴 AI 每天剩多久、已經有什麼', () => {
        const p = fillPrompt({ ...fill(), wish: '多逛街' })
        expect(p).toMatch(/1｜3\/1 星期一，還有約 .*已排：太宰府/)
        expect(p).toContain('2｜3/2 星期二')
        expect(p).toContain('多逛街')
    })
    it('不收：挑過的、重複的、沒空的天、公休、位置離譜或沒有位置', () => {
        const out = norm([ai('太宰府'), ai('竈門神社'), ai('竈門神社'), ai('A', { day: 5 }), ai('B', { closed: [1] }), ai('東京鐵塔', { lat: 35.66, lng: 139.75 }), ai('C', { lat: null })])
        expect(out.map(x => x.stop.name)).toEqual(['竈門神社'])
        expect(normalizeFill(null, fill(), all, String)).toEqual([])
    })
    it('App 裡有的景點用自己的位置；時間寫壞就不要', () => {
        const [known, own] = norm([ai('櫛田神社', { lat: 1, lng: 1 }), ai('店', { day: 2, open: '10:00', close: '02:00', min: 7 })])
        expect(known.stop).toMatchObject({ id: '櫛田神社', ...home })
        expect(own.stop).toMatchObject({ id: 'x-店', min: 15 })
        expect(own.stop.close).toBeUndefined()
    })
    it('放不下、或會害原本的站來不及的不勾；取消一個就換得進去', () => {
        const big = (id: string): FillItem => ({ day: 0, why: '', stop: st(id, { lat: 33.52, lng: 130.53, min: 180 }) })
        const list = [big('甲'), big('乙')]
        expect([...fitFill(all, input(), list)]).toEqual(['甲'])
        expect([...fitFill(all, input(), [list[1]])]).toEqual(['乙'])
        const timed = [st('預約', { at: 9 * 60 + 30 }), ...all]
        const i = input({ picks: { 預約: 2 }, moved: { 預約: 0 } })
        const before = computePlan(timed, i).bad
        const ok = fitFill(timed, i, list)
        expect(computePlan([...timed, ...list.map(x => x.stop as PlanStop)], { ...i, picks: { ...i.picks, ...Object.fromEntries([...ok].map(k => [k, 1 as const])) }, moved: { ...i.moved, 甲: 0, 乙: 0 } }).bad).toBe(before)
    })
})
