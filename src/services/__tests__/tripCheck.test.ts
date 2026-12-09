import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { aiCheck, aiCheckPrompt, distanceKm, localChecks, matchAiIssues, shiftedEvent } from '../tripCheck'
import type { Day, Event } from '../../stores/types'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'

const ev = (id: string, time: string, extra: Partial<Event> = {}): Event => ({ id, title: id, time, location: id, category: 'fun', cost: 0, ...extra })
const day = (...events: Event[]): Day => ({ dateStr: '1/4', events } as Day)

beforeEach(() => proxyGenerate.mockReset())

describe('行程體檢', () => {
    it('時間重疊：建議改到上一站結束加交通時間', () => {
        const [i] = localChecks([day(ev('A', '10:00', { endTime: '12:00' }), ev('B', '11:30', { transports: [{ type: 'public', duration: 22 }] }))])
        expect(i).toMatchObject({ kind: 'overlap', level: 'warn', eventId: 'B', fix: { kind: 'shift', time: '12:25' } })
    })

    it('交通來不及：上一站結束＋移動時間晚於這站開始', () => {
        const [i] = localChecks([day(ev('A', '10:00', { endTime: '11:00' }), ev('B', '11:15', { transports: [{ type: 'public', dep: '11:00', arr: '11:40' }] }))])
        expect(i).toMatchObject({ kind: 'tight', fix: { time: '11:40' } })
        expect(i.detail).toContain('晚 25 分鐘')
    })

    it('沒填結束時間不亂猜；時間夠就沒事', () => {
        expect(localChecks([day(ev('A', '10:00'), ev('B', '10:10'))])).toEqual([])
        expect(localChecks([day(ev('A', '10:00', { endTime: '11:00' }), ev('B', '11:30', { transports: [{ type: 'walk', duration: 10 }] }))])).toEqual([])
    })

    it('走太遠：用座標估，建議改搭車', () => {
        const a = ev('A', '10:00', { lat: 33.59, lng: 130.40 })
        const b = ev('B', '13:00', { lat: 33.59, lng: 130.44, transports: [{ type: 'walk' }] })
        expect(distanceKm(a, b)).toBeCloseTo(3.7, 1)
        const [i] = localChecks([day(a, b)])
        expect(i).toMatchObject({ kind: 'walk', fix: { kind: 'transport', type: 'public' } })
    })

    it('太早、太晚、太滿、沒排午餐', () => {
        const kinds = localChecks([day(ev('早', '06:00'), ev('晚', '23:00')), day(...Array.from({ length: 9 }, (_, i) => ev(`s${i}`, `${String(9 + i).padStart(2, '0')}:00`)))]).map(i => i.kind)
        expect(kinds).toEqual(expect.arrayContaining(['early', 'late', 'packed', 'meal']))
        expect(localChecks([day(ev('飯店', '23:30', { category: 'stay' }))])).toEqual([])
    })

    it('範例行程不會一堆誤報', () => {
        const warns = localChecks(EXAMPLE_TRIP.days as Day[]).filter(i => i.level === 'warn')
        expect(warns.length).toBeLessThanOrEqual(1)
    })

    it('改時間連交通時刻一起挪', () => {
        expect(shiftedEvent(ev('B', '11:30', { endTime: '12:00', transports: [{ type: 'public', dep: '11:00', arr: '11:25' }] }), '12:00'))
            .toEqual({ time: '12:00', endTime: '12:30', transports: [{ type: 'public', dep: '11:30', arr: '11:55' }] })
    })

    it('AI 檢查：附星期、對回站點、公休給「移到備案」、有建議時間給「改時間」', async () => {
        const days = [day(ev('九州國立博物館', '10:00'), ev('一蘭', '12:00', { category: 'food' })), day(ev('海地獄', '09:00'))]
        const prompt = aiCheckPrompt(days, '2027-01-04', '九州')
        expect(prompt).toContain('第 1 天 2027/1/4（週一）')
        expect(prompt).toContain('- 10:00 九州國立博物館')
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ issues: [
            { day: 1, title: '九州國立博物館', kind: 'closed', message: '週一休館' },
            { day: 2, title: '海地獄', kind: 'hours', message: '8:00 開門', suggestTime: '09:30' },
            { day: 2, title: '不存在', kind: 'other', message: 'x' },
        ] }) })
        const r = await aiCheck(days, { startDate: '2027-01-04', place: '九州', config: { enableGoogleSearch: false } })
        expect(r).toHaveLength(2)
        expect(r[0]).toMatchObject({ dayIndex: 0, eventId: '九州國立博物館', kind: 'closed', fix: { kind: 'backup' } })
        expect(r[1]).toMatchObject({ dayIndex: 1, fix: { kind: 'shift', time: '09:30' } })
        expect(matchAiIssues({ issues: [{ day: 9, title: 'x', kind: 'closed', message: '' }] }, days)).toEqual([])
    })
})
