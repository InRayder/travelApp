import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { normalizeReplan, remainingEvents, replanToday } from '../replan'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'

const ev = (id: string, time: string, category: Event['category'] = 'fun'): Event => ({ id, title: id, time, location: id, category, cost: 0 })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    proxyGenerate.mockReset()
})

describe('AI 現場重排', () => {
    it('只重排還沒開始的站，住宿與航班不動', () => {
        const events = [ev('早餐', '08:00', 'food'), ev('城', '10:00'), ev('飯店', '18:00', 'stay'), ev('晚餐', '19:00', 'food')]
        expect(remainingEvents(events, 9 * 60).map(e => e.id)).toEqual(['城', '晚餐'])
    })

    it('整理 AI 結果：新時間、拿掉的、沒提到的原樣保留、新加的', () => {
        const rem = [ev('A', '10:00'), ev('B', '12:00'), ev('C', '15:00')]
        const r = normalizeReplan({
            summary: '往後挪',
            keep: [{ no: 0, time: '11:00', endTime: '12:30' }, { no: 9, time: '13:00' }],
            drop: [{ no: 1, reason: '來不及' }],
            add: [{ time: '14:00', title: '咖啡', location: '星巴克', category: 'food', notes: '休息' }, { time: 'bad', title: 'x' }],
        }, rem, 'JPY')
        expect(r.events.map(e => [e.id === 'A' || e.id === 'C' ? e.id : e.title, e.time])).toEqual([['A', '11:00'], ['咖啡', '14:00'], ['C', '15:00']])
        expect(r.events[0].endTime).toBe('12:30')
        expect(r.removed.map(x => x.event.id)).toEqual(['B'])
    })

    it('提示詞帶現在時間、狀況、天氣', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ summary: 's', keep: [], drop: [], add: [] }) })
        await replanToday({ config: { enableGoogleSearch: false }, place: '福岡', nowTime: '13:20', reason: 'rain', weather: '小雨', remaining: [ev('海邊', '14:00')], currency: 'JPY' })
        const prompt = proxyGenerate.mock.calls[0][0].contents as string
        expect(prompt).toContain('現在 13:20')
        expect(prompt).toContain('下雨了')
        expect(prompt).toContain('今天天氣：小雨')
        expect(prompt).toContain('0. 14:00 海邊')
    })

    it('套用：換掉剩下的、拿掉的進備案，可以復原', () => {
        const store = useTripStore()
        store.days = [{ dateStr: '1/4', events: [ev('早餐', '08:00', 'food'), ev('A', '10:00'), ev('B', '12:00')] }]
        store.backups = []
        const snap = store.applyReplan(0, ['A', 'B'], [{ ...ev('A', '11:00') }], [ev('B', '12:00')])!
        expect(store.days[0].events.map(e => [e.id, e.time])).toEqual([['早餐', '08:00'], ['A', '11:00']])
        expect(store.backups.map(e => e.id)).toEqual(['B'])
        store.undoReplan(0, snap)
        expect(store.days[0].events.map(e => e.time)).toEqual(['08:00', '10:00', '12:00'])
        expect(store.backups).toEqual([])
    })
})
