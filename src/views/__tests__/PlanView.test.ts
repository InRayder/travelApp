import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const uploadLocalTrip = vi.fn(async () => 'cloud-id')
vi.mock('../../services/cloudSync', () => ({ uploadLocalTrip: (...a: unknown[]) => uploadLocalTrip(...(a as [])), deleteTrip: vi.fn() }))

const sortPlaces = vi.fn()
vi.mock('../../services/planSort', () => ({ sortPlaces: (...a: unknown[]) => sortPlaces(...a) }))

const fillPlan = vi.fn()
vi.mock('../../services/planFill', async o => ({ ...(await o<object>()), fillPlan: (...a: unknown[]) => fillPlan(...a) }))

import PlanView from '../PlanView.vue'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import { orderImport } from '../../composables/useOrderImport'
import { forgetPending, pendingOrders } from '../../services/orders'
import { emptyOrder } from '../../utils/orders'
import { useTripListStore } from '../../stores/tripList'

enableAutoUnmount(afterEach)
const Blank = { template: '<div />' }
const open = async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Blank }, { path: '/plan', component: PlanView }, { path: '/checklist', component: Blank }] })
    await router.push('/plan')
    const w = mount(PlanView, { global: { plugins: [router], stubs: { 'font-awesome-icon': true, PlanMap: true, FlightScene: true, MapScene: true, TripWizardModal: true, transition: false } } })
    const el = (n: string) => w.find(`[data-test="${n}"]`)
    const tap = async (n: string) => { await el(n).trigger('click'); await flushPromises() }
    return { w, router, el, tap, step: () => el('plan-view').attributes('data-step') }
}
const blank = async (p: Awaited<ReturnType<typeof open>>, title: string, sync?: boolean) => {
    await p.tap('plan-blank')
    if (sync !== undefined) await p.el('sync-new-trip').setValue(sync)
    await p.w.find('input[placeholder="輸入行程名稱"]').setValue(title)
    await p.w.findAll('button').find(b => b.text() === '建立')!.trigger('click')
    await flushPromises()
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    uploadLocalTrip.mockClear()
})

describe('五步規劃', () => {
    it('從頭走到尾，建立行程、清單，草稿清掉', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-next')
        expect(p.step()).toBe('pick')
        expect(p.el('plan-next').attributes('disabled')).toBeDefined()
        for (const id of ['f-hakata1', 'f-dazaifu1', 'f-dazaifu2']) await p.tap(`plan-spot-${id}`)
        await p.tap('plan-next')
        expect(p.step()).toBe('days')
        await p.tap('plan-next')
        await p.tap('plan-next')
        expect(p.step()).toBe('check')
        await p.tap('plan-next')
        expect(p.step()).toBe('done')
        const store = useTripStore()
        expect(store.days).toHaveLength(4)
        expect(store.days.flatMap(d => d.events).filter(e => e.title.includes('太宰府') || e.title.includes('運河城'))).toHaveLength(2)
        expect(store.checklists.length).toBeGreaterThan(0)
        expect(useTripListStore().trips.some(t => t.title === '福岡 4 天')).toBe(true)
        expect(localStorage.getItem('easytrip_plan_draft_v1')).toBeNull()
        expect(uploadLocalTrip).not.toHaveBeenCalled()
    })
    const order = (kind: 'flight' | 'stay' | 'other', date: string, x: object) => ({ ...emptyOrder(kind, date), ...x })
    const TRIP = [
        order('flight', '2027-01-04', { flightNo: 'IT240', from: 'TPE', to: 'KIX', time: '08:00', endTime: '11:30', code: 'ABC123' }),
        order('flight', '2027-01-07', { flightNo: 'IT241', from: 'KIX', to: 'TPE', time: '16:00', endTime: '18:10' }),
        order('stay', '2027-01-04', { title: '難波飯店', endDate: '2027-01-06', place: '大阪市中央區 1-1', code: 'H1' }),
        order('stay', '2027-01-06', { title: '梅田旅館', endDate: '2027-01-07' }),
        order('other', '2027-01-05', { title: '相撲早餐秀', time: '10:00', code: 'T9' }),
    ]
    it('匯入訂單：日期、班機、住宿、城市自動填，建立後每筆只有一站、有確認碼', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-order-import')
        orderImport.planning!.take(TRIP)
        await flushPromises()
        expect((p.el('plan-start-date').element as HTMLInputElement).value).toBe('2027-01-04')
        expect(p.el('plan-days').text()).toBe('4 天')
        expect(p.el('plan-city-osaka').attributes('aria-pressed')).toBe('true')
        expect((p.el('plan-hotel').element as HTMLInputElement).value).toBe('難波飯店')
        expect(p.w.findAll('[data-test="plan-order"]')).toHaveLength(5)
        for (let i = 0; i < 5; i++) await p.tap('plan-next')
        expect(p.step()).toBe('done')
        const store = useTripStore(), on = (i: number, c: string) => store.days[i].events.filter(e => e.category === c)
        expect(store.days.map((_, i) => on(i, 'flight').length)).toEqual([1, 0, 0, 1])
        expect(on(0, 'flight')[0]).toMatchObject({ booking: { code: 'ABC123' }, transports: [{ flightNo: 'IT240' }] })
        expect(store.days.flatMap(d => d.events).filter(e => e.category === 'stay').map(e => [e.title, e.stayInfo?.endDate, e.booking?.code || ''])).toEqual([['難波飯店', '2027-01-06', 'H1'], ['梅田旅館', '2027-01-07', '']])
        expect(store.days.flatMap(d => d.events).filter(e => e.title === '相撲早餐秀')).toMatchObject([{ time: '10:00', booking: { code: 'T9' } }])
        expect(store.days[1].events.some(e => e.title === '相撲早餐秀')).toBe(true)
        expect(pendingOrders.value).toEqual({})
    })
    it('匯入後改了日期：放不進去的訂單留著，不會不見', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-order-import')
        orderImport.planning!.take(TRIP)
        await flushPromises()
        await p.el('plan-start-date').setValue('2027-02-04')
        for (let i = 0; i < 5; i++) await p.tap('plan-next')
        expect(pendingOrders.value[useTripStore().id]).toHaveLength(5)
        forgetPending()
    })
    it('拿掉訂單，票券那一站也拿掉', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-order-import')
        orderImport.planning!.take([TRIP[4]])
        await flushPromises()
        await p.tap('plan-next')
        expect(p.el('plan-meter').text()).toContain('1 個')
        await p.tap('plan-step-dates')
        await p.w.find('[aria-label="拿掉 相撲早餐秀"]').trigger('click')
        await p.tap('plan-next')
        expect(p.el('plan-meter').text()).toContain('0 個')
    })
    it('換天可以復原', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-next')
        for (const id of ['f-hakata1', 'f-dazaifu1']) await p.tap(`plan-spot-${id}`)
        await p.tap('plan-next')
        const before = p.w.findAll('[data-test^="plan-day-"]').map(d => d.text())
        const from = p.w.findAll('[data-test^="plan-day-"]').findIndex(d => d.find('[data-test^="plan-swap-"]').exists())
        await p.tap(`plan-swap-${from}`)
        const to = document.querySelector(`[data-test="plan-to-${from === 3 ? 0 : 3}"]`) as HTMLElement
        to.click()
        await flushPromises()
        expect(p.w.findAll('[data-test^="plan-day-"]').map(d => d.text())).not.toEqual(before)
        await p.tap('plan-undo')
        expect(p.w.findAll('[data-test^="plan-day-"]').map(d => d.text())).toEqual(before)
    })
    it('排到一半離開，下次可以接著排', async () => {
        const a = await open()
        await a.tap('plan-begin')
        await a.tap('plan-next')
        await a.tap('plan-spot-f-hakata1')
        await a.tap('plan-leave')
        expect(a.router.currentRoute.value.path).toBe('/')
        const b = await open()
        expect(b.el('plan-resume').text()).toContain('挑了 1 個地方')
        await b.tap('plan-resume')
        expect(b.step()).toBe('days')
    })
    const choose = async (p: Awaited<ReturnType<typeof open>>, files: File[]) => {
        const input = p.el('plan-import-file')
        Object.defineProperty(input.element, 'files', { value: files, configurable: true })
        await input.trigger('change')
        await vi.waitFor(() => { if (!p.el('plan-import-add').exists() && !p.el('plan-import-error').exists()) throw new Error('還在讀') })
    }
    const pin = (name: string, lat: number, lng: number) => `${name},,"https://www.google.com/maps/search/${lat},${lng}",,\n`
    it('匯入 Google 地圖清單：同一帶全部加，太遠的和飯店先不加', async () => {
        const p = await open()
        await p.tap('plan-import')
        await choose(p, [new File([pin('博多運河城', 33.59, 130.411) + pin('小店甲', 33.6, 130.4) + pin('小店乙', 33.58, 130.39) + pin('某某飯店', 33.59, 130.42) + pin('東京的店', 35.68, 139.76) + '沒位置的店,,https://maps.google.com/?cid=9,,\n'], '福岡.csv')])
        expect(p.el('plan-import-add').text()).toContain('4 個')
        expect(p.el('plan-import-far').text()).toContain('東京的店')
        await p.tap('plan-import-add')
        expect(p.step()).toBe('dates')
        await p.tap('plan-next')
        // 熱門景點裡有的用原本那筆
        expect(p.el('plan-spot-f-hakata1').text()).toContain('想去')
        expect(p.el('plan-meter').text()).toContain('4 個')
        await p.tap('plan-next')
        expect(p.step()).toBe('days')
    })
    it('清單在沒整理過的城市，換過去；從挑選匯入會回到挑選，可以復原', async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-next')
        await p.tap('plan-pick-import')
        await choose(p, [new File([pin('寺廟甲', 35.01, 135.77) + pin('寺廟乙', 35.02, 135.75)], '京都.csv')])
        await p.tap('plan-import-add')
        expect(p.step()).toBe('pick')
        expect(p.w.text()).toContain('京都 4 天')
        expect(p.el('plan-meter').text()).toContain('2 個')
        await p.tap('plan-undo')
        expect(p.el('plan-meter').text()).toContain('0 個')
    })
    it('看不出類型的可以一次改；AI 分類不動自己改過的', async () => {
        useTripStore().settings.aiSettings = { apiKey: 'k' } as never
        sortPlaces.mockResolvedValueOnce(['shop', 'shop', null])
        const p = await open()
        await p.tap('plan-import')
        await choose(p, [new File([pin('蔦', 33.59, 130.41) + pin('Path', 33.6, 130.41) + pin('櫛田神社', 33.593, 130.41)], '東京.csv')])
        const unsure = () => p.el('plan-import-unsure')
        expect(unsure().findAll('[data-test="plan-import-row"]')).toHaveLength(2)
        await unsure().findAll('[data-test="plan-import-row"]')[0].findAll('button')[1].trigger('click')
        await p.tap('plan-import-sort')
        expect(sortPlaces).toHaveBeenCalledTimes(1)
        expect(unsure().exists()).toBe(false)
        const row = (n: string) => p.w.findAll('[data-test="plan-import-row"]').find(r => r.text().includes(n))!.text()
        expect(row('蔦')).toContain('吃')
        expect(row('Path')).toContain('逛街')
        expect(row('櫛田神社')).toContain('景點')
    })
    it('檔案裡有很多清單，可以只選一張', async () => {
        const p = await open()
        await p.tap('plan-import')
        await choose(p, [new File([pin('福岡的店', 33.59, 130.41) + pin('福岡的店二', 33.6, 130.41)], '福岡.csv'), new File([pin('東京的店', 35.68, 139.76)], '東京.csv')])
        expect(p.el('plan-import-add').attributes('disabled')).toBeDefined()
        const lists = () => p.w.findAll('[data-test="plan-import-list"]')
        await lists().find(b => b.text().startsWith('東京'))!.trigger('click')
        expect(p.el('plan-import-add').text()).toContain('1 個')
        expect(p.w.findAll('[data-test="plan-import-city"]').map(b => b.text())).toEqual(['東京 1'])
        await p.tap('plan-import-all-lists')
        expect(p.w.findAll('[data-test="plan-import-row"]')).toHaveLength(3)
        await p.tap('plan-import-all-lists')
        expect(p.el('plan-import-empty').exists()).toBe(true)
    })
    it('讀不到地點會說原因；城市還沒填就先加的，填好城市後還在', async () => {
        const p = await open()
        await p.tap('plan-import')
        await choose(p, [new File(['標題,附註,網址\n'], '空.csv')])
        expect(p.el('plan-import-error').text()).toContain('沒有找到')
        await choose(p, [new File([pin('冰島的瀑布', 64.3, -20.1)], '冰島.csv')])
        await p.tap('plan-import-add')
        const name = p.el('plan-other-city')
        ;(name.element as HTMLInputElement).value = '雷克雅維克'
        await name.trigger('change')
        await p.tap('plan-next')
        expect(p.w.text()).toContain('冰島的瀑布')
    })
    it('沒有開始過，直接打開中間的步驟會回到開始', async () => {
        const p = await open()
        await p.router.push('/plan?step=check')
        await flushPromises()
        expect(p.step()).toBe('start')
    })
})

describe('空白行程', () => {
    it('未登入時不顯示同步選項，也不上傳', async () => {
        const p = await open()
        await p.tap('plan-blank')
        expect(p.el('sync-new-trip').exists()).toBe(false)
        await blank(p, '京都')
        expect(uploadLocalTrip).not.toHaveBeenCalled()
        expect(p.router.currentRoute.value.path).toBe('/')
    })
    it('登入後預設同步到雲端', async () => {
        useAuthStore().user = { uid: 'u1' } as never
        await blank(await open(), '大阪')
        expect(uploadLocalTrip).toHaveBeenCalledTimes(1)
    })
    it('取消勾選後只留在這台裝置', async () => {
        useAuthStore().user = { uid: 'u1' } as never
        await blank(await open(), '沖繩', false)
        expect(uploadLocalTrip).not.toHaveBeenCalled()
        const trip = useTripListStore().trips.find(t => t.title === '沖繩')
        expect(trip).toBeTruthy()
        expect(trip!.cloud).toBeFalsy()
    })
})

describe('剩下的請 AI 補', () => {
    beforeEach(() => { localStorage.clear(); fillPlan.mockReset(); setActivePinia(createPinia()) })
    const q = (n: string) => document.querySelector<HTMLElement>(`[data-test="${n}"]`)
    const click = async (n: string) => { q(n)!.click(); await flushPromises() }
    const toDays = async () => {
        const p = await open()
        await p.tap('plan-begin')
        await p.tap('plan-next')
        for (let i = 0; i < 2; i++) await p.tap('plan-spot-f-dazaifu1')
        await p.tap('plan-next')
        return p
    }
    const stop = (id: string) => ({ id, name: id, lat: 33.52, lng: 130.53, min: 60, category: 'fun' })

    it('沒開通 AI 就沒有按鈕', async () => {
        const p = await toDays()
        expect(p.el('plan-fill-open').exists()).toBe(false)
    })
    it('看過再加：必去的留在原本那天，沒勾的不加，可以復原', async () => {
        useTripStore().settings.aiSettings = { apiKey: 'k' } as never
        const p = await toDays()
        const day = p.w.findAll('section[data-test^="plan-day-"]').find(s => s.find('[data-test="plan-card-f-dazaifu1"]').exists())!.attributes('data-test')!
        const n = Number(day.slice(9))
        fillPlan.mockResolvedValue([{ day: n, stop: stop('x-甲'), why: '走路就到' }, { day: n, stop: stop('x-乙'), why: '' }])
        await p.tap('plan-fill-open')
        await click('plan-fill-ask')
        expect(fillPlan).toHaveBeenCalledTimes(1)
        expect(p.el('plan-card-x-甲').exists()).toBe(false)
        q('plan-fill-item-x-乙')!.querySelector('input')!.click()
        await flushPromises()
        await click('plan-fill-apply')
        const cards = p.w.find(`[data-test="${day}"]`)
        expect(cards.find('[data-test="plan-card-f-dazaifu1"]').exists()).toBe(true)
        expect(cards.find('[data-test="plan-card-x-甲"]').exists()).toBe(true)
        expect(p.el('plan-card-x-乙').exists()).toBe(false)
        await p.tap('plan-undo')
        expect(p.el('plan-card-x-甲').exists()).toBe(false)
        expect(p.el('plan-card-f-dazaifu1').exists()).toBe(true)
    })
})
