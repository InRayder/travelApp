import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { coordsOf, normalizeDay, normalizeOutline, planDay, planOutline, toGuide, type PlannerAnswers } from '../tripPlanner'

const answers: PlannerAnswers = {
    place: '九州（福岡）, 日本（Japan）', startDate: '2027-01-04', days: 3,
    companion: 'friends', travelerCount: 3, pace: 'normal', interests: ['美食', '溫泉'], note: '住博多站附近', currency: 'JPY',
}

describe('AI 開新行程精靈', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('大綱補齊天數、過濾不合法的攻略卡', () => {
        const o = normalizeOutline({
            title: '九州 3 天', summary: '福岡出發',
            days: [{ theme: '博多美食', area: '博多', spots: ['中洲屋台'] }],
            guides: [
                { title: '太宰府天滿宮', desc: 'x', tags: ['神社'], highlights: [], tips: '', location: '太宰府', icon: 'fa-solid fa-torii-gate', day: 1 },
                { title: '', desc: '沒有名字' },
                { title: '由布院', desc: 'x', tags: [], highlights: [], tips: '', location: '由布院', icon: '<script>', day: 9 },
            ],
        }, answers)
        expect(o.days).toHaveLength(3)
        expect(o.days[2].theme).toBe('第 3 天')
        expect(o.guides.map(g => g.title)).toEqual(['太宰府天滿宮', '由布院'])
        expect(o.guides[1].icon).toBe('fa-solid fa-location-dot')
        expect(o.guides[1].day).toBeUndefined()
    })

    it('每日行程：修正時間格式、排序、第一站不帶交通、類別不認得改成景點', () => {
        const d = normalizeDay({ events: [
            { time: '13:00', title: '太宰府', location: '太宰府天滿宮', category: 'fun', cost: 0, notes: '', transportType: 'public', transportMinutes: 40, transportNote: '西鐵', lat: 33.5215, lng: 130.5349 },
            { time: '9:05', title: '早餐', location: '博多', category: 'weird', cost: 800.4, notes: '', transportType: 'walk' },
            { time: '25:00', title: '壞掉', location: '', category: 'fun', cost: 0, notes: '' },
        ] }, 'JPY')
        expect(d.events.map(e => e.time)).toEqual(['09:05', '13:00'])
        expect(d.events[0]).toMatchObject({ category: 'fun', cost: 800, currency: 'JPY' })
        expect(d.events[0].transports).toBeUndefined()
        expect(d.events[1].transports).toEqual([{ type: 'public', duration: 40, note: '西鐵' }])
        expect(d.events[1]).toMatchObject({ lat: 33.5215, lng: 130.5349 })
        expect(d.events[0].lat).toBeUndefined()
    })

    it('大綱與逐天都送出 JSON schema，換一個會帶上要避開的景點', async () => {
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ title: 'T', summary: 'S', days: [{ theme: 'a', area: '博多', spots: ['屋台'] }, { theme: 'b', area: '太宰府', spots: [] }, { theme: 'c', area: '', spots: [] }], guides: [] }) })
        const o = await planOutline(answers, { config: { enableGoogleSearch: false } })
        const first = proxyGenerate.mock.calls[0][0]
        expect(first.config.responseMimeType).toBe('application/json')
        expect(first.contents).toContain('住博多站附近')
        expect(first.contents).toContain('週一')

        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [{ time: '10:00', title: '天滿宮', location: '太宰府', category: 'fun', cost: 0, notes: '' }] }) })
        const d = await planDay(answers, o, 1, { config: { enableGoogleSearch: false }, avoid: ['九州國立博物館'] })
        const second = proxyGenerate.mock.calls[1][0].contents as string
        expect(second).toContain('第 2 天')
        expect(second).toContain('九州國立博物館')
        expect(second).toContain('第 1 天 博多：屋台')
        expect(d.events[0].title).toBe('天滿宮')
    })

    it('攻略卡轉成「想去」的攻略', () => {
        const g = toGuide({ title: 'x', desc: 'd', tags: [], highlights: [], tips: '', location: '福岡', icon: 'fa-solid fa-star', lat: 33.59, lng: 130.4 }, 0)
        expect(g).toMatchObject({ status: 'want_to_go', location: { name: '福岡', coordinates: [33.59, 130.4] }, icon: 'fa-solid fa-star' })
        expect(coordsOf(0, 0)).toBeNull()
        expect(coordsOf(95, 10)).toBeNull()
        expect(coordsOf('33.1', '130.2')).toEqual({ lat: 33.1, lng: 130.2 })
    })
})
