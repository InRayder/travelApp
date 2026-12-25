import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'

const planOutline = vi.fn()
const planDay = vi.fn()
const askFollowUps = vi.fn()
vi.mock('../../services/tripPlanner', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/tripPlanner')>()
    return { ...actual, planOutline: (...a: unknown[]) => planOutline(...a), planDay: (...a: unknown[]) => planDay(...a), askFollowUps: (...a: unknown[]) => askFollowUps(...a) }
})
const parseBookings = vi.fn()
vi.mock('../../services/bookings', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/bookings')>()
    return { ...actual, parseBookings: (...a: unknown[]) => parseBookings(...a) }
})
const suggestChecklist = vi.fn()
vi.mock('../../services/checklistAi', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/checklistAi')>()
    return { ...actual, suggestChecklist: (...a: unknown[]) => suggestChecklist(...a) }
})
vi.mock('../../services/cloudSync', () => ({ uploadLocalTrip: vi.fn(async () => 'cloud-id') }))

import { orderImport } from '../../composables/useOrderImport'
import { emptyOrder } from '../../utils/orders'
import TripWizardModal from '../TripWizardModal.vue'
import { AiError } from '../../services/geminiClient'
import { aiAccess } from '../../services/aiProxy'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { passport } from '../../services/passport'
import { setUseHistory } from '../../services/experience'
import type { PassportEntry } from '../../utils/passport'

const pastTrip = (over: Partial<PassportEntry> = {}): PassportEntry => ({
    v: 1, title: '九州冬季 5 天', country: 'jp', countryName: '日本', cities: ['福岡'], start: '2025-12-13', end: '2025-12-17',
    days: 5, spots: 20, km: 300, path: [], spotsPerDay: 4, moments: [], drive: false, diaryDays: 0, expenses: 0, updatedAt: '',
    liked: [{ name: '一蘭拉麵', cat: 'food' }], disliked: [{ name: '○○食堂', cat: 'food' }],
    wishlist: [
        { name: '門司港', desc: '復古港町', tags: ['散步'], must: true, lat: 33.94, lng: 130.96 },
        { name: '柳川遊船', desc: '水鄉', tags: [], must: false },
    ],
    ...over,
})

const ev = (title: string, time: string) => ({ id: title, title, time, location: title, category: 'fun', cost: 0, currency: 'JPY', notes: '' })

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    planOutline.mockReset()
    planDay.mockReset()
    askFollowUps.mockReset()
    suggestChecklist.mockReset()
    suggestChecklist.mockResolvedValue([{ text: '天滿宮梅枝餅要現金', category: '行前準備', why: '太宰府' }])
    Object.assign(aiAccess, { available: true, hasAccess: true })
    passport.local = {}
    passport.cloud = {}
    setUseHistory(true)
})

const mountWizard = async () => {
    const w = mount(TripWizardModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
    await w.setProps({ isOpen: true })
    return w
}

/** 回答前 4 題（福岡、2027-01-04 出發、兩人），停在步調那一題 */
const answerAll = async (w: Awaited<ReturnType<typeof mountWizard>>, days: number) => {
    await w.find('[data-test="wizard-city"]').setValue('福岡')
    await w.find('[data-test="wizard-start"]').setValue('2027-01-04')
    for (let k = 5; k > days; k--) await w.find('[aria-label="少一天"]').trigger('click')
    await w.find('[data-test="wizard-next"]').trigger('click')
    await w.find('[data-test="wizard-next"]').trigger('click')
    await w.find('[data-test="wizard-companion-couple"]').trigger('click')
    await w.find('[data-test="wizard-next"]').trigger('click')
    await w.find('[data-test="wizard-next"]').trigger('click')
}

describe('AI 開新行程精靈', () => {
    it('某天逾時會自動拆兩段重排一次', async () => {
        planOutline.mockResolvedValue({ title: 'T', summary: '', days: [{ theme: 'a', area: '博多', spots: [] }], guides: [] })
        planDay.mockRejectedValueOnce(new AiError('timeout', 'AI 回應逾時（超過 55 秒），請稍後再試'))
        planDay.mockResolvedValueOnce({ events: [ev('屋台', '19:00')] })
        const w = await mountWizard()
        await w.find('[data-test="wizard-city"]').setValue('福岡')
        await w.find('[data-test="wizard-start"]').setValue('2027-01-04')
        for (let k = 0; k < 4; k++) await w.find('[aria-label="少一天"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-companion-couple"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        expect(planDay).toHaveBeenCalledTimes(2)
        expect(planDay.mock.calls[0][3].split).toBeFalsy()
        expect(planDay.mock.calls[1][3].split).toBe(true)
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('屋台')
    })

    it('某天寫太長被截斷也會自動拆兩段重排', async () => {
        planOutline.mockResolvedValue({ title: 'T', summary: '', days: [{ theme: 'a', area: '博多', spots: [] }], guides: [] })
        planDay.mockRejectedValueOnce(new AiError('truncated', 'AI 這次寫太長被截斷了'))
        planDay.mockResolvedValueOnce({ events: [ev('屋台', '19:00')] })
        const w = await mountWizard()
        await answerAll(w, 1)
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        expect(planDay).toHaveBeenCalledTimes(2)
        expect(planDay.mock.calls[1][3].split).toBe(true)
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('屋台')
    })

    it('排到一半關掉，再打開可以接著排，排好的天不重排', async () => {
        planOutline.mockResolvedValue({
            title: '福岡 3 天', summary: '',
            days: [{ theme: 'a', area: '博多', spots: [] }, { theme: 'b', area: '天神', spots: [] }, { theme: 'c', area: '太宰府', spots: [] }],
            guides: [],
        })
        // 第 1 天排好；第 2、3 天卡住（等一下會被關掉中斷）
        planDay.mockImplementation((_a: unknown, _o: unknown, i: number, ctx: { signal?: AbortSignal }) => i === 0
            ? Promise.resolve({ events: [ev('屋台', '19:00')] })
            : new Promise((_, rej) => ctx.signal?.addEventListener('abort', () => rej(new AiError('aborted', '已取消')))))
        const w = await mountWizard()
        await answerAll(w, 3)
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="wizard-progress"]').text()).toContain('排好 1 / 3 天')
        expect([1, 2, 3].map(d => w.find(`[data-test="planning-day-${d}"]`).attributes('data-state'))).toEqual(['done', 'wait', 'wait'])
        await w.find('[data-test="wizard-adopt-0"]').trigger('click')
        await w.find('[aria-label="關閉"]').trigger('click')
        await flushPromises()
        expect(w.emitted('close')).toBeTruthy()
        await w.setProps({ isOpen: false })

        // 重新打開：提示接著排
        planDay.mockReset()
        planOutline.mockClear()
        planDay.mockImplementation(async (_a: unknown, _o: unknown, i: number) => ({ events: [ev(`第${i + 1}天`, '10:00')] }))
        await w.setProps({ isOpen: true })
        await flushPromises()
        expect(w.find('[data-test="wizard-resume"]').text()).toContain('已排好 1 / 3 天')
        await w.find('[data-test="wizard-resume-go"]').trigger('click')
        await flushPromises()
        expect(planOutline).not.toHaveBeenCalled()
        expect(planDay.mock.calls.map(c => c[2]).sort()).toEqual([1, 2])
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('屋台')
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('已採用')
        expect(w.find('[data-test="wizard-day-2"]').text()).toContain('第3天')

        // 建立後草稿清掉
        await w.find('[data-test="wizard-adopt-all"]').trigger('click')
        await w.find('[data-test="wizard-create"]').trigger('click')
        await flushPromises()
        expect(w.emitted('created')).toBeTruthy()
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="wizard-resume"]').exists()).toBe(false)
    })

    it('不想接著排可以重新開始', async () => {
        planOutline.mockResolvedValue({ title: 'T', summary: '', days: [{ theme: 'a', area: '博多', spots: [] }], guides: [] })
        planDay.mockResolvedValue({ events: [ev('屋台', '19:00')] })
        const w = await mountWizard()
        await answerAll(w, 1)
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        await w.find('[aria-label="關閉"]').trigger('click')
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        await w.find('[data-test="wizard-resume-discard"]').trigger('click')
        expect(w.find('[data-test="wizard-resume"]').exists()).toBe(false)
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="wizard-resume"]').exists()).toBe(false)
    })

    it('問完 4 題排出草稿，採用的天才寫進新行程', async () => {
        planOutline.mockResolvedValue({
            title: '福岡 2 天', summary: '博多出發',
            days: [{ theme: '博多', area: '博多', spots: [] }, { theme: '太宰府', area: '太宰府', spots: [] }],
            guides: [{ title: '太宰府天滿宮', desc: 'x', tags: [], highlights: [], tips: '', location: '太宰府', icon: 'fa-solid fa-torii-gate' }],
        })
        planDay.mockImplementation(async (_a: unknown, _o: unknown, i: number) => ({ events: i === 0 ? [ev('屋台', '19:00')] : [ev('天滿宮', '10:00')] }))

        const w = await mountWizard()
        await w.find('[data-test="wizard-city"]').setValue('福岡')
        await w.find('[data-test="wizard-start"]').setValue('2027-01-04')
        await w.find('[aria-label="少一天"]').trigger('click')
        await w.find('[aria-label="少一天"]').trigger('click')
        await w.find('[aria-label="少一天"]').trigger('click')
        expect(w.find('[data-test="wizard-days"]').text()).toBe('2 天')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click') // 已訂好的：略過
        await w.find('[data-test="wizard-companion-couple"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-pace-relaxed"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()

        const answers = planOutline.mock.calls[0][0]
        expect(answers.booked).toBeUndefined()
        expect(answers).toMatchObject({ days: 2, companion: 'couple', travelerCount: 2, pace: 'relaxed', currency: 'JPY', startDate: '2027-01-04' })
        expect(answers.place).toContain('福岡')
        expect(planDay).toHaveBeenCalledTimes(2)

        // 只採用第 2 天
        await w.find('[data-test="wizard-adopt-1"]').trigger('click')
        // 第 1 天換一個：會帶上已經看過的景點
        planDay.mockResolvedValueOnce({ events: [ev('中洲', '18:00')] })
        await w.find('[data-test="wizard-reroll-0"]').trigger('click')
        await flushPromises()
        expect(planDay.mock.calls[2][3].avoid).toContain('屋台')
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('中洲')
        expect(planDay.mock.calls[2][3].wish).toBeUndefined()

        // 先寫指示再重排：指示會送給 AI，按鈕變「照指示重排」，排好後顯示用了哪句指示
        await w.find('[data-test="wizard-wish-toggle-0"]').trigger('click')
        await w.find('[data-test="wizard-wish-0"]').setValue('這天主要想去柳川搭船')
        expect(w.find('[data-test="wizard-reroll-0"]').text()).toContain('照指示重排')
        planDay.mockResolvedValueOnce({ events: [ev('柳川遊船', '10:00')] })
        await w.find('[data-test="wizard-reroll-0"]').trigger('click')
        await flushPromises()
        expect(planDay.mock.calls[3][3].wish).toBe('這天主要想去柳川搭船')
        expect(planDay.mock.calls[3][3].avoid).toContain('中洲')
        expect(w.find('[data-test="wizard-wish-used-0"]').text()).toContain('柳川搭船')
        expect(w.find('[data-test="wizard-day-0"]').text()).toContain('柳川遊船')

        // 第 1 天沒採用：先提醒，確認後才建立
        expect(w.find('[data-test="wizard-unadopted-hint"]').text()).toContain('Day 1')
        await w.find('[data-test="wizard-create"]').trigger('click')
        await flushPromises()
        expect(w.emitted('created')).toBeFalsy()
        await w.findAll('button').find(b => b.text() === '照樣建立')!.trigger('click')
        await flushPromises()

        const store = useTripStore()
        expect(useTripListStore().activeTripId).toBe(store.id)
        expect(store.title).toBe('福岡 2 天')
        expect(store.startDate).toBe('2027-01-04')
        expect(store.days.map(d => d.events.map(e => e.title))).toEqual([[], ['天滿宮']])
        expect(store.attractionGuides['太宰府天滿宮'].status).toBe('want_to_go')
        expect(store.travelers).toHaveLength(2)
        expect(store.settings.destination?.id).toBe('jp')
        expect(w.emitted('created')).toBeTruthy()
        // 一併建立行前清單：規則清單＋AI 依景點補充
        const texts = store.checklists.flatMap(c => c.items.map(i => i.text))
        expect(texts.length).toBeGreaterThan(5)
        expect(suggestChecklist).toHaveBeenCalledTimes(1)
        expect(suggestChecklist.mock.calls[0][0].stops).toContain('天滿宮')
        expect(texts).toContain('天滿宮梅枝餅要現金')
    })

    it('第二輪追問：回答會帶進排程，沒回答的題目不送', async () => {
        askFollowUps.mockResolvedValue([
            { q: '住宿預算？', options: ['平價', '中等', '高級'], multi: false },
            { q: '想去哪些？', options: ['太宰府', '門司港', '柳川'], multi: true },
            { q: '要自駕嗎？', options: ['要', '不要'], multi: false },
        ])
        planOutline.mockResolvedValue({ title: 'T', summary: 'S', days: [{ theme: 'a', area: '', spots: [] }], guides: [] })
        planDay.mockResolvedValue({ events: [ev('屋台', '19:00')] })
        const w = await mountWizard()
        for (let i = 0; i < 4; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-more"]').trigger('click')
        await flushPromises()
        expect(askFollowUps).toHaveBeenCalledTimes(1)
        expect(w.find('[data-test="wizard-fu-start"]').text()).toContain('略過')
        const q0 = w.find('[data-test="wizard-fu-0"]')
        await q0.findAll('button').find(b => b.text() === '平價')!.trigger('click')
        await q0.findAll('button').find(b => b.text() === '中等')!.trigger('click')
        const q1 = w.find('[data-test="wizard-fu-1"]')
        await q1.findAll('button').find(b => b.text() === '太宰府')!.trigger('click')
        await q1.findAll('button').find(b => b.text() === '柳川')!.trigger('click')
        await q1.find('input').setValue('河豚')
        expect(w.find('[data-test="wizard-fu-start"]').text()).toContain('2 個回答')
        await w.find('[data-test="wizard-fu-start"]').trigger('click')
        await flushPromises()
        expect(planOutline.mock.calls[0][0].followUps).toEqual(['住宿預算？：中等', '想去哪些？：太宰府、柳川、河豚'])
    })

    it('已訂好的：貼訂單讓 AI 填，航班日期帶動出發日與天數，送進排程', async () => {
        parseBookings.mockResolvedValue({
            flights: [
                { flightNo: 'IT720', from: 'TPE', to: 'FUK', date: '2027-01-04', dep: '08:00', arr: '11:15' },
                { flightNo: 'IT721', from: 'FUK', to: 'TPE', date: '2027-01-08', dep: '16:10', arr: '17:30' },
            ],
            stays: [{ name: 'Hotel Hakata', checkIn: '2027-01-04', checkOut: '2027-01-08' }],
            other: '',
        })
        planOutline.mockResolvedValue({ title: 'T', summary: 'S', days: [], guides: [] })
        const w = await mountWizard()
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-paste-text"]').setValue('訂單內容…')
        await w.find('[data-test="wizard-paste-read"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="wizard-paste-msg"]').text()).toContain('2 個航班、1 間住宿')
        expect((w.find('[data-test="wizard-outbound-arr"]').element as HTMLInputElement).value).toBe('11:15')
        expect((w.find('[data-test="wizard-stay-name-0"]').element as HTMLInputElement).value).toBe('Hotel Hakata')
        for (let i = 0; i < 3; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        const a = planOutline.mock.calls[0][0]
        expect(a).toMatchObject({ startDate: '2027-01-04', days: 5 })
        expect(a.booked.inbound.flightNo).toBe('IT721')
        expect(a.booked.stays[0].name).toBe('Hotel Hakata')
    })

    it('匯入 PDF、行事曆檔：核對好的帶進航班、住宿、日期', async () => {
        const w = await mountWizard()
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-order-import"]').trigger('click')
        orderImport.planning!.take([
            { ...emptyOrder('flight', '2027-01-04'), flightNo: 'IT720', from: 'TPE', to: 'FUK', time: '08:00', endTime: '11:15' },
            { ...emptyOrder('flight', '2027-01-08'), flightNo: 'IT721', from: 'FUK', to: 'TPE', time: '16:10' },
            { ...emptyOrder('stay', '2027-01-04'), title: 'Hotel Hakata', endDate: '2027-01-08' },
        ])
        await flushPromises()
        expect((w.find('[data-test="wizard-outbound-arr"]').element as HTMLInputElement).value).toBe('11:15')
        expect((w.find('[data-test="wizard-stay-name-0"]').element as HTMLInputElement).value).toBe('Hotel Hakata')
        expect(w.find('[data-test="wizard-paste-msg"]').text()).toContain('3 筆')
        orderImport.open = false
    })

    it('還沒開通 AI 時提示去設定，不能開始排', async () => {
        Object.assign(aiAccess, { available: false, hasAccess: false })
        const w = await mountWizard()
        expect(w.find('[data-test="wizard-no-ai"]').exists()).toBe(true)
        for (let i = 0; i < 4; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        expect(w.find('[data-test="wizard-start-plan"]').attributes('disabled')).toBeDefined()
    })

    it('經驗回流：帶入上次沒去成的地方、參考過去的旅行（都可以取消）', async () => {
        passport.local = { old: pastTrip(), kr: pastTrip({ title: '首爾', country: 'kr', countryName: '韓國', wishlist: [{ name: '廣藏市場', desc: '', tags: [], must: false }] }) }
        planOutline.mockResolvedValue({ title: '再訪九州', summary: 'S', days: [{ theme: 'a', area: '', spots: [] }], guides: [] })
        planDay.mockResolvedValue({ events: [ev('屋台', '19:00')] })
        const w = await mountWizard()
        // 日本：列出九州沒去成的，一定要的先勾好；韓國的不列
        const card = w.find('[data-test="wizard-carry"]')
        expect(card.text()).toContain('上次沒去成的 2 個地方')
        expect(card.text()).not.toContain('廣藏市場')
        const boxes = card.findAll('input[type="checkbox"]')
        expect((boxes[0].element as HTMLInputElement).checked).toBe(true)
        expect((boxes[1].element as HTMLInputElement).checked).toBe(false)
        await boxes[1].setValue(true)
        // 換成韓國：換成首爾的
        await w.find('[data-test="wizard-dest-kr"]').trigger('click')
        expect(w.find('[data-test="wizard-carry"]').text()).toContain('廣藏市場')
        await w.find('[data-test="wizard-dest-jp"]').trigger('click')
        await w.find('[data-test="wizard-carry-all"]').trigger('click')
        for (let k = 5; k > 1; k--) await w.find('[aria-label="少一天"]').trigger('click')
        for (let i = 0; i < 3; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        // 喜歡什麼：參考過去的旅行，預設打勾
        const hist = w.find('[data-test="wizard-use-history"]')
        expect(hist.text()).toContain('2 趟')
        expect((hist.find('input').element as HTMLInputElement).checked).toBe(true)
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        let a = planOutline.mock.calls[0][0]
        expect(a.carryOver).toEqual(['門司港', '柳川遊船'])
        expect(a.history).toContain('踩雷過，不要再排：○○食堂')

        await w.find('[data-test="wizard-adopt-0"]').trigger('click')
        await w.find('[data-test="wizard-create"]').trigger('click')
        await flushPromises()
        const store = useTripStore()
        expect(store.attractionGuides['門司港']).toMatchObject({ status: 'want_to_go', user_notes: '上次「九州冬季 5 天」沒去成（當時標一定要）' })
        expect(store.attractionGuides['柳川遊船'].status).toBe('want_to_go')

        // 再開一次：取消「參考過去」、都不帶
        planOutline.mockClear()
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        await w.find('[data-test="wizard-carry-none"]').trigger('click')
        for (let i = 0; i < 3; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-use-history"] input').setValue(false)
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        a = planOutline.mock.calls[0][0]
        expect(a.carryOver).toEqual([])
        expect(a.history).toBe('')
    })

    it('經驗回流：設定裡關掉就完全不參考', async () => {
        passport.local = { old: pastTrip() }
        setUseHistory(false)
        planOutline.mockResolvedValue({ title: 'T', summary: 'S', days: [{ theme: 'a', area: '', spots: [] }], guides: [] })
        planDay.mockResolvedValue({ events: [] })
        const w = await mountWizard()
        expect(w.find('[data-test="wizard-carry"]').exists()).toBe(false)
        for (let i = 0; i < 3; i++) await w.find('[data-test="wizard-next"]').trigger('click')
        expect(w.find('[data-test="wizard-use-history"]').exists()).toBe(false)
        await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
        expect(planOutline.mock.calls[0][0].history).toBe('')
    })
})

describe('空白的天用 AI 生成行程（補排模式）', () => {
    /** 目前行程：3 天，第 2 天已經排好（含入住 2 晚） */
    const setupTrip = () => {
        const store = useTripStore()
        store.initBlankTrip('t1', '福岡行')
        store.startDate = '2027-01-04'
        store.setDestination({ id: 'jp', country: '日本', city: '福岡', language: 'ja-JP', languageName: '日語' })
        store.days = [
            { dateStr: '', events: [] },
            { dateStr: '', events: [ev('柳川遊船', '10:00') as any, { ...ev('博多站前飯店', '20:00'), category: 'stay', stayInfo: { startDate: '2027-01-05', endDate: '2027-01-07', checkIn: '15:00', checkOut: '11:00' } } as any] },
            { dateStr: '', events: [] },
        ]
        store.attractionGuides = { 太宰府天滿宮: { title: '太宰府天滿宮' } as any }
        return store
    }
    const mountFill = async () => {
        const w = mount(TripWizardModal, { props: { isOpen: false, fill: true }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await w.setProps({ isOpen: true })
        return w
    }
    const toResult = async (w: Awaited<ReturnType<typeof mountFill>>, from = 0) => {
        for (let k = from; k < 4; k++) await w.find('[data-test="wizard-next"]').trigger('click')
        await w.find('[data-test="wizard-start-plan"]').trigger('click')
        await flushPromises()
    }

    it('照目前行程預填，日期鎖住，只排空白的天，排好的天不動', async () => {
        const store = setupTrip()
        planOutline.mockResolvedValue({
            title: 'T', summary: '',
            days: [{ theme: 'a', area: '博多', spots: [] }, { theme: 'b', area: '柳川', spots: ['柳川遊船'] }, { theme: 'c', area: '太宰府', spots: [] }],
            guides: [
                { title: '太宰府天滿宮', desc: 'x', tags: [], highlights: [], tips: '', location: '太宰府', icon: 'fa-solid fa-torii-gate' },
                { title: '中洲屋台', desc: 'x', tags: [], highlights: [], tips: '', location: '博多', icon: 'fa-solid fa-utensils' },
            ],
        })
        planDay.mockImplementation(async (_a: unknown, _o: unknown, i: number) => ({ events: [ev(`第${i + 1}天`, '10:00')] }))
        const w = await mountFill()
        expect(w.find('[data-test="wizard-fill-info"]').text()).toContain('會補排 2 天：Day 1、Day 3')
        expect((w.find('[data-test="wizard-start"]').element as HTMLInputElement).disabled).toBe(true)
        expect(w.find('[data-test="wizard-days"]').text()).toBe('3 天')
        expect((w.find('[data-test="wizard-city"]').element as HTMLInputElement).value).toBe('福岡')
        await w.find('[data-test="wizard-next"]').trigger('click')
        expect(w.find('[data-test="wizard-fill-booked"]').exists()).toBe(true)
        await toResult(w, 1)

        const answers = planOutline.mock.calls[0][0]
        expect(answers.startDate).toBe('2027-01-04')
        expect(answers.kept).toEqual([{ day: 1, spots: ['柳川遊船', '博多站前飯店'] }])
        expect(answers.booked.stays[0]).toMatchObject({ name: '博多站前飯店', checkIn: '2027-01-05', checkOut: '2027-01-07' })
        expect(planDay.mock.calls.map(c => c[2]).sort()).toEqual([0, 2])
        expect(w.find('[data-test="wizard-kept-1"]').text()).toContain('柳川遊船')
        expect(w.find('[data-test="wizard-adopt-1"]').exists()).toBe(false)

        await w.find('[data-test="wizard-adopt-all"]').trigger('click')
        await w.find('[data-test="wizard-fill-apply"]').trigger('click')
        await flushPromises()
        expect(w.emitted('close')).toBeTruthy()
        expect(w.emitted('created')).toBeFalsy()
        expect(store.id).toBe('t1')
        expect(store.days.map(d => d.events.map(e => e.title))).toEqual([['第1天'], ['柳川遊船', '博多站前飯店'], ['第3天']])
        // 攻略卡：新的加進來，同名的不覆蓋
        expect(Object.keys(store.attractionGuides).sort()).toEqual(['中洲屋台', '太宰府天滿宮'])
        expect(store.attractionGuides['太宰府天滿宮']).toEqual({ title: '太宰府天滿宮' })
    })

    it('每一天都排好了就不能往下', async () => {
        const store = setupTrip()
        store.days = store.days.map((d, i) => ({ ...d, events: [ev(`x${i}`, '10:00') as any] }))
        const w = await mountFill()
        expect(w.find('[data-test="wizard-fill-none"]').exists()).toBe(true)
        expect(w.find('[data-test="wizard-next"]').attributes('disabled')).toBeDefined()
    })

    it('補進去前那天被加了東西，就跳過不蓋掉', async () => {
        const store = setupTrip()
        planOutline.mockResolvedValue({ title: 'T', summary: '', days: [{ theme: 'a', area: '', spots: [] }, { theme: 'b', area: '', spots: [] }, { theme: 'c', area: '', spots: [] }], guides: [] })
        planDay.mockImplementation(async (_a: unknown, _o: unknown, i: number) => ({ events: [ev(`第${i + 1}天`, '10:00')] }))
        const w = await mountFill()
        await toResult(w)
        await w.find('[data-test="wizard-adopt-all"]').trigger('click')
        store.days[2].events.push(ev('自己加的', '09:00') as any)
        await w.find('[data-test="wizard-fill-apply"]').trigger('click')
        await flushPromises()
        expect(store.days[0].events.map(e => e.title)).toEqual(['第1天'])
        expect(store.days[2].events.map(e => e.title)).toEqual(['自己加的'])
    })

    it('補排的草稿跟開新行程的草稿分開存', async () => {
        setupTrip()
        planOutline.mockResolvedValue({ title: 'T', summary: '', days: [{ theme: 'a', area: '', spots: [] }, { theme: 'b', area: '', spots: [] }, { theme: 'c', area: '', spots: [] }], guides: [] })
        planDay.mockResolvedValue({ events: [ev('屋台', '19:00')] })
        const w = await mountFill()
        await toResult(w)
        await w.find('[aria-label="關閉"]').trigger('click')
        expect(localStorage.getItem('easytrip_wizard_draft_v1:fill:t1')).toBeTruthy()
        expect(localStorage.getItem('easytrip_wizard_draft_v1')).toBeNull()
        await w.setProps({ isOpen: false })
        await w.setProps({ isOpen: true })
        expect(w.find('[data-test="wizard-resume"]').text()).toContain('已排好 2 / 2 天')
    })
})
