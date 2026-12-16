import { describe, it, expect, vi, beforeEach } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../aiProxy')>()
    return { ...actual, proxyGenerate: (...args: unknown[]) => proxyGenerate(...args) }
})

import { localChecks } from '../tripCheck'
import { askFollowUps, coordsOf, normalizeDay, normalizeFollowUps, normalizeOutline, othersSummary, planDay, planOutline, stayPlan, toGuide, type PlannerAnswers, type TripOutline } from '../tripPlanner'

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
        expect(d.events[1].transports).toEqual([{ type: 'public', duration: 40, dep: '12:20', arr: '13:00', note: '西鐵' }])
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
        expect(second).not.toContain('使用者對這天的指示')

        // 有指示：指示最優先，避開清單讓指示提到的地方
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [{ time: '10:00', title: '柳川遊船', location: '柳川', category: 'fun', cost: 0, notes: '' }] }) })
        await planDay(answers, o, 1, { config: { enableGoogleSearch: false }, avoid: ['天滿宮'], wish: '  這天主要想去柳川 ' })
        const third = proxyGenerate.mock.calls[2][0].contents as string
        expect(third).toContain('使用者對這天的指示（最優先')
        expect(third).toContain('「這天主要想去柳川」')
        expect(third).toContain('除非使用者的指示有提到')
    })

    it('天數多也不逾時：其他天只摘要、限制站數', async () => {
        const o: TripOutline = { title: 'T', summary: 'S', guides: [{ title: '卡', desc: '', tags: [], highlights: [], tips: '', location: '', icon: 'fa-solid fa-location-dot' }],
            days: Array.from({ length: 10 }, (_, i) => ({ theme: `d${i}`, area: `區${i}`, spots: ['甲', '乙', '丙', '丁', '戊'].map(x => x + i) })) }
        const sum = othersSummary(o, 5)
        expect(sum).toHaveLength(9)
        expect(sum.find(x => x.startsWith('第 5 天'))).toBe('第 5 天 區4：甲4、乙4、丙4、丁4、戊4')
        expect(sum.find(x => x.startsWith('第 1 天'))).toBe('第 1 天 區0：甲0、乙0、丙0')

        const a = { ...answers, days: 10 }
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [{ time: '10:00', title: 'x', location: 'y', category: 'fun', cost: 0, notes: '' }] }) })
        await planDay(a, o, 5, { config: { enableGoogleSearch: false } })
        const full = proxyGenerate.mock.calls[proxyGenerate.mock.calls.length - 1][0]
        expect(full.contents).toContain('整天最多')
        expect(JSON.stringify(full.config.responseSchema)).toContain('transportCompany')
    })

    it('一次排不完的那天拆兩段：先排站點、再補交通細節，各自一次 AI', async () => {
        const o: TripOutline = { title: 'T', summary: 'S', guides: [{ title: '太宰府天滿宮', desc: '', tags: [], highlights: [], tips: '', location: '', icon: 'fa-solid fa-location-dot' }],
            days: [{ theme: 'a', area: '博多', spots: [] }, { theme: 'b', area: '太宰府', spots: [] }] }
        proxyGenerate.mockReset()
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [
            { time: '10:00', title: '太宰府天滿宮', location: '太宰府', category: 'fun', cost: 0, notes: '', lat: 33.52, lng: 130.53, transportType: 'public', transportMinutes: 40 },
            { time: '14:00', title: '柳川遊船', location: '柳川', category: 'fun', cost: 1800, notes: '', lat: 0, lng: 0, transportType: 'public', transportMinutes: 50 },
        ] }) })
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ stops: [
            { index: 0, guide: '太宰府天滿宮', link: 'https://www.dazaifutenmangu.or.jp/' },
            { index: 1, transportCompany: '西鐵', transportLine: '天神大牟田線', transportDirection: '往柳川', transportCost: 420 },
            { index: 9, transportCompany: '亂填' },
        ] }) })
        const d = await planDay({ ...answers, days: 2 }, o, 1, { config: { enableGoogleSearch: false }, split: true })
        expect(proxyGenerate).toHaveBeenCalledTimes(2)
        const [first, second] = proxyGenerate.mock.calls.map(c => c[0])
        const firstSchema = JSON.stringify(first.config.responseSchema)
        expect(firstSchema).not.toContain('transportCompany')
        expect(firstSchema).toContain('lat')
        expect(first.contents).not.toContain('攻略卡')
        expect(second.contents).toContain('0. 10:00 太宰府天滿宮')
        expect(second.contents).toContain('攻略卡：太宰府天滿宮')
        expect(d.events[1].transports?.[0]).toMatchObject({ company: '西鐵', line: '天神大牟田線', direction: '往柳川', cost: 420 })
        expect(d.events[0].linkedGuide).toBe('太宰府天滿宮')
        expect(d.events[0].link).toBe('https://www.dazaifutenmangu.or.jp/')
        expect(second.contents).toContain('1. 14:00 柳川遊船（柳川）；從上一站 public 50 分')
    })

    it('拆段的第二段失敗，保留第一段排好的站點', async () => {
        const o: TripOutline = { title: 'T', summary: 'S', guides: [], days: [{ theme: 'a', area: '博多', spots: [] }, { theme: 'b', area: '天神', spots: [] }] }
        proxyGenerate.mockReset()
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [{ time: '10:00', title: '櫛田神社', location: '博多', category: 'fun', cost: 0, notes: '', lat: 0, lng: 0 }] }) })
        proxyGenerate.mockRejectedValueOnce(new Error('503 UNAVAILABLE'))
        const d = await planDay({ ...answers, days: 2 }, o, 0, { config: { enableGoogleSearch: false }, split: true })
        expect(d.events.map(e => e.title)).toEqual(['櫛田神社'])
    })

    it('欄位盡量填滿：交通業者路線費用、官網、攻略卡連結、住宿詳情', () => {
        const d = normalizeDay({ events: [
            { time: '10:00', endTime: '12:00', title: '太宰府天滿宮', location: '太宰府', category: 'fun', cost: 0, notes: '', link: 'https://www.dazaifutenmangu.or.jp/', guide: '太宰府天滿宮' },
            { time: '13:00', title: '午餐', location: '太宰府', category: 'food', cost: 1000, notes: '', link: '不知道', guide: '不存在的卡', transportType: 'walk', transportMinutes: 5, transportCompany: '亂填', transportCost: 99 },
            { time: '18:00', title: 'Hotel Hakata', location: '博多', category: 'stay', cost: 9000, notes: '', transportType: 'public', transportMinutes: 30, transportCompany: '西鐵', transportLine: '天神大牟田線', transportDirection: '往天神', transportCost: 420, stayCheckIn: '15:00', stayCheckOut: '10:00', stayNotes: '博多站步行 3 分，含早餐' },
        ] }, 'JPY', { date: '2027-01-05', nights: 3, guideTitles: ['太宰府天滿宮'] })
        expect(d.events[0]).toMatchObject({ endTime: '12:00', link: 'https://www.dazaifutenmangu.or.jp/', linkedGuide: '太宰府天滿宮' })
        expect(d.events[1].link).toBeUndefined()
        expect(d.events[1].linkedGuide).toBeUndefined()
        expect(d.events[1].transports).toEqual([{ type: 'walk', duration: 5, dep: '12:55', arr: '13:00' }])
        expect(d.events[2].transports?.[0]).toMatchObject({ company: '西鐵', line: '天神大牟田線', direction: '往天神', cost: 420, dep: '17:30' })
        expect(d.events[2].stayInfo).toEqual({ startDate: '2027-01-05', endDate: '2027-01-08', checkIn: '15:00', checkOut: '10:00', notes: '博多站步行 3 分，含早餐' })
    })

    it('餐廳連結：日本一律接 Tabelog 搜尋（不信 AI 給的店家網址），其他國家用官網', () => {
        const jp = normalizeDay({ events: [
            { time: '12:00', title: '一蘭拉麵', localName: '一蘭 天神西通り店', location: '天神', category: 'food', cost: 1000, notes: '', link: 'https://tabelog.com/fukuoka/A4001/A400103/40000001/' },
            { time: '18:00', title: '牛腸鍋 やま中', location: '博多', category: 'food', cost: 3000, notes: '' },
        ] }, 'JPY', { japan: true })
        expect(jp.events[0].link).toBe(`https://tabelog.com/rstLst/?vs=1&sw=${encodeURIComponent('一蘭 天神西通り店')}`)
        expect(jp.events[1].link).toBe(`https://tabelog.com/rstLst/?vs=1&sw=${encodeURIComponent('牛腸鍋 やま中')}`)
        const kr = normalizeDay({ events: [
            { time: '12:00', title: '廣藏市場', location: '首爾', category: 'food', cost: 0, notes: '', link: 'https://www.kwangjangmarket.co.kr/' },
            { time: '18:00', title: '烤肉', location: '首爾', category: 'food', cost: 0, notes: '', localName: '육전식당' },
        ] }, 'KRW', { japan: false })
        expect(kr.events[0].link).toBe('https://www.kwangjangmarket.co.kr/')
        expect(kr.events[1].link).toBeUndefined()
    })

    it('住宿：第一天或換住宿才入住，算出住幾晚，最後一天不住', () => {
        const o = { days: [{ stay: '博多' }, { stay: '博多' }, { stay: '由布院' }, { stay: '博多' }, { stay: '' }] } as unknown as TripOutline
        expect(stayPlan(o, 0)).toEqual({ checkIn: true, nights: 2 })
        expect(stayPlan(o, 1)).toEqual({ checkIn: false, nights: 0 })
        expect(stayPlan(o, 2)).toEqual({ checkIn: true, nights: 1 })
        expect(stayPlan(o, 3)).toEqual({ checkIn: true, nights: 1 })
        expect(stayPlan(o, 4)).toEqual({ checkIn: false, nights: 0 })
    })

    it('第二輪追問：AI 依回答出題，回答會帶進之後的排程', async () => {
        expect(normalizeFollowUps({ questions: [{ q: '住宿預算？', options: ['平價', '中等', '高級'], multi: false }, { q: '只有一個選項', options: ['a'] }] }))
            .toEqual([{ q: '住宿預算？', options: ['平價', '中等', '高級'], multi: false }])
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ questions: [{ q: '要不要自駕？', options: ['要', '不要'], multi: false }] }) })
        const qs = await askFollowUps(answers, { config: { enableGoogleSearch: false } })
        expect(qs[0].q).toBe('要不要自駕？')
        expect(proxyGenerate.mock.calls[0][0].contents).toContain('住博多站附近')
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ title: 'T', summary: 'S', days: [], guides: [] }) })
        await planOutline({ ...answers, followUps: ['要不要自駕？：不要'] }, { config: { enableGoogleSearch: false } })
        expect(proxyGenerate.mock.calls[1][0].contents).toContain('要不要自駕？：不要')
    })

    it('經驗回流：沒去成的優先排、附上過去旅行的偏好摘要；沒有就不寫', async () => {
        proxyGenerate.mockResolvedValue({ text: JSON.stringify({ title: 'T', summary: 'S', days: [], guides: [] }) })
        await planOutline({ ...answers, carryOver: ['門司港', '柳川遊船'], history: '過去 2 趟（日本 2）\n踩雷過，不要再排：○○食堂' }, { config: { enableGoogleSearch: false } })
        const prompt = proxyGenerate.mock.calls[0][0].contents as string
        expect(prompt).toContain('上次沒去成、這次想去（請優先排進去）：門司港、柳川遊船')
        expect(prompt).toContain('踩雷過，不要再排：○○食堂')
        await planOutline(answers, { config: { enableGoogleSearch: false } })
        const plain = proxyGenerate.mock.calls[1][0].contents as string
        expect(plain).not.toContain('上次沒去成')
        expect(plain).not.toContain('過去的旅行經驗')
    })

    it('已訂的航班、住宿當固定點：照抵達時間排、直接放進航班與入住', async () => {
        const booked = {
            outbound: { flightNo: 'IT720', from: 'TPE', to: 'FUK', date: answers.startDate, dep: '08:00', arr: '11:15' },
            inbound: null,
            stays: [{ name: 'Hotel Hakata', checkIn: answers.startDate, checkOut: '2099-01-01' }],
            other: '',
        }
        const a = { ...answers, booked }
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ title: 'T', summary: 'S', days: [{ theme: 'a', area: '博多', spots: [], stay: '天神' }, { theme: 'b', area: '', spots: [], stay: '天神' }, { theme: 'c', area: '', spots: [] }], guides: [] }) })
        const o = await planOutline(a, { config: { enableGoogleSearch: false } })
        expect(o.days[0].stay).toBe('Hotel Hakata')
        expect(proxyGenerate.mock.calls[0][0].contents).toContain('已經訂好的')
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [
            { time: '13:00', endTime: '14:00', title: '一蘭', location: '中洲', category: 'food', cost: 1000, notes: '', transportType: 'public', transportMinutes: 20 },
            { time: '20:00', title: 'AI 亂排的飯店', location: '', category: 'stay', cost: 0, notes: '' },
        ] }) })
        const d = await planDay(a, o, 0, { config: { enableGoogleSearch: false } })
        const prompt = proxyGenerate.mock.calls[1][0].contents as string
        expect(prompt).toContain('12:15 之後開始')
        expect(prompt).toContain('Hotel Hakata')
        expect(d.events.map(e => e.title)).toEqual(['抵達 FUK', '一蘭', 'Hotel Hakata'])
        expect(d.events[1].transports?.[0]).toMatchObject({ type: 'public', duration: 20 })
    })

    it('攻略卡轉成「想去」的攻略', () => {
        const g = toGuide({ title: 'x', desc: 'd', tags: [], highlights: [], tips: '', location: '福岡', icon: 'fa-solid fa-star', lat: 33.59, lng: 130.4 }, 0)
        expect(g).toMatchObject({ status: 'want_to_go', location: { name: '福岡', coordinates: [33.59, 130.4] }, icon: 'fa-solid fa-star' })
        expect(coordsOf(0, 0)).toBeNull()
        expect(coordsOf(95, 10)).toBeNull()
        expect(coordsOf('33.1', '130.2')).toEqual({ lat: 33.1, lng: 130.2 })
    })

    it('排好的一天先過體檢：AI 沒留交通時間也會自動修好', async () => {
        const o = normalizeOutline({ title: 'T', summary: 'S', days: [{ theme: 'a', area: '熊本', spots: [] }, { theme: 'b', area: '', spots: [] }, { theme: 'c', area: '', spots: [] }], guides: [] }, answers)
        proxyGenerate.mockResolvedValueOnce({ text: JSON.stringify({ events: [
            { time: '12:00', endTime: '12:20', title: '領車', location: '熊本機場', category: 'transport', cost: 0, notes: '', lat: 0, lng: 0 },
            { time: '12:20', endTime: '13:30', title: '櫻之馬場', location: '熊本', category: 'food', cost: 0, notes: '', lat: 0, lng: 0, transportType: 'drive', transportMinutes: 35 },
            { time: '13:30', endTime: '16:00', title: '熊本城', location: '熊本', category: 'fun', cost: 0, notes: '', lat: 0, lng: 0, transportType: 'walk', transportMinutes: 10 },
        ] }) })
        const d = await planDay(answers, o, 1, { config: { enableGoogleSearch: false } })
        expect(proxyGenerate.mock.calls[0][0].contents).toContain('抵達這站')
        expect(d.adjusted).toBeGreaterThan(0)
        expect(localChecks([{ dateStr: '', events: d.events } as any]).filter(i => i.level === 'warn')).toEqual([])
    })

})

describe('補排模式：已排好的天', () => {
    it('keptBrief 列出已排好的天，withKeptDays 把大綱換成實際站點', async () => {
        const { keptBrief, withKeptDays } = await import('../tripPlanner')
        const a: any = { place: '福岡', startDate: '2027-01-04', days: 3, companion: 'couple', travelerCount: 2, pace: 'normal', interests: [], currency: 'JPY', kept: [{ day: 1, spots: ['柳川遊船', '鰻魚飯'] }] }
        expect(keptBrief(a)).toContain('第 2 天（2027/1/5（週二））：柳川遊船、鰻魚飯')
        expect(keptBrief({ ...a, kept: [] })).toBe('')
        const o = withKeptDays({ title: '', summary: '', guides: [], days: [{ theme: 'a', area: '', spots: ['x'] }, { theme: 'b', area: '', spots: ['y'] }, { theme: 'c', area: '', spots: [] }] }, a)
        expect(o.days[1].spots).toEqual(['柳川遊船', '鰻魚飯'])
        expect(o.days[0].spots).toEqual(['x'])
    })
})
