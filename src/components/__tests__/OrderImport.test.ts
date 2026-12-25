import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { openOrderImport, openOrderImportFor, orderImport } from '../../composables/useOrderImport'
import { forgetPending, normalizeOrders } from '../../services/orders'
import { useTripStore } from '../../stores/trip'
import OrderImportModal from '../orders/OrderImportModal.vue'

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: {} as unknown }))
vi.mock('../../services/geminiClient', async (load) => ({
    ...await load<object>(),
    generateJson: async (o: { prompt: string }) => { ai.prompts.push(o.prompt); return ai.reply },
}))

enableAutoUnmount(afterEach)

const t = (n: string) => `[data-test="${n}"]`
const ICS = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20270104T190000\nSUMMARY:壽司\nEND:VEVENT\nBEGIN:VEVENT\nDTSTART:20280104T190000\nSUMMARY:明年\nEND:VEVENT\nEND:VCALENDAR'
const icsFile = (s = ICS) => Object.assign(new File([s], 'a.ics', { type: 'text/calendar' }), { text: async () => s })

function setup() {
    const store = useTripStore()
    store.startDate = '2027-01-04'
    store.days = [{ dateStr: '1/4', events: [{ id: 'x', title: '午餐', location: '', category: 'food', time: '12:00', cost: 0 }] }, { dateStr: '1/5', events: [] }]
    return { store, w: mount(OrderImportModal, { global: { stubs: { 'font-awesome-icon': true, transition: false } } }) }
}

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    forgetPending()
    orderImport.open = false
    ai.prompts.length = 0
})

describe('匯入訂單', () => {
    it('行事曆檔：不用 AI，放進行程、復原', async () => {
        const { store, w } = setup()
        openOrderImport(icsFile())
        await flushPromises()
        expect(w.findAll(t('order-row'))).toHaveLength(1)
        expect(w.text()).toContain('另外 1 筆不在 1/4 到 1/5')
        await w.find(t('order-apply')).trigger('click')
        expect(store.days[0].events.map(e => e.title)).toEqual(['午餐', '壽司'])
        expect(w.find(t('order-done')).text()).toBe('新增 1 站')
        await w.find(t('order-undo')).trigger('click')
        expect(store.days[0].events.map(e => e.title)).toEqual(['午餐'])
        expect(w.findAll(t('order-row'))).toHaveLength(1)
        expect(ai.prompts).toEqual([])
    })

    it('建立行程時：不管日期全部列出來，交出去，不動目前的行程', async () => {
        const { store, w } = setup()
        const take = vi.fn()
        openOrderImportFor({ take, country: 'jp' })
        await flushPromises()
        const input = w.find(t('order-file'))
        Object.defineProperty(input.element, 'files', { value: [icsFile()], configurable: true })
        await input.trigger('change')
        await flushPromises()
        expect(w.findAll(t('order-row'))).toHaveLength(2)
        await w.find(t('order-apply')).trigger('click')
        expect(take.mock.calls[0][0].map((o: { title: string }) => o.title)).toEqual(['壽司', '明年'])
        expect(store.days[0].events).toHaveLength(1)
        expect(orderImport.open).toBe(false)
    })

    it('放好後又改過行程，就不能復原', async () => {
        const { store, w } = setup()
        openOrderImport(icsFile())
        await flushPromises()
        await w.find(t('order-apply')).trigger('click')
        store.days[1].events.push({ id: 'y', title: '新的', location: '', category: 'fun', time: '09:00', cost: 0 })
        await flushPromises()
        expect(w.find(t('order-undo')).exists()).toBe(false)
    })

    it('貼文字：給 AI 的是遮過的內容，按了才送；關掉再打開還在', async () => {
        const { store, w } = setup()
        store.settings.aiSettings = { apiKey: 'k', model: 'm' }
        ai.reply = { orders: [{ kind: 'stay', title: '博多飯店', date: '2027/1/4', endDate: '2027-01-05', code: 'H1' }] }
        openOrderImport()
        await flushPromises()
        await w.find(t('order-paste')).setValue('博多飯店 護照 312345678')
        await w.find(t('order-paste-go')).trigger('click')
        expect(w.find(t('order-read')).text()).toContain('遮掉 1 個')
        expect(ai.prompts).toEqual([])
        await w.find(t('order-ai')).trigger('click')
        await flushPromises()
        expect(ai.prompts[0]).toContain('博多飯店')
        expect(ai.prompts[0]).not.toContain('312345678')

        orderImport.open = false
        await flushPromises()
        openOrderImport()
        await flushPromises()
        await w.find(t('order-resume')).trigger('click')
        expect(w.find(t('order-row')).text()).toContain('博多飯店')
        expect(localStorage.getItem('easy_trip_pending_orders_v1')).toContain('H1')
    })

    it('沒開 AI：對著原文自己填，填好才能放', async () => {
        const { store, w } = setup()
        openOrderImport()
        await flushPromises()
        await w.find(t('order-paste')).setValue('水族館門票')
        await w.find(t('order-paste-go')).trigger('click')
        expect(w.find(t('order-ai')).exists()).toBe(false)
        await w.findAll('button').find(b => b.text() === '自己填')!.trigger('click')
        expect(w.find(t('order-source')).text()).toBe('水族館門票')
        expect(w.find(t('order-apply')).attributes('disabled')).toBeDefined()
        const field = async (k: string, v: string) => { const i = w.find(t(`order-${k}`)); (i.element as HTMLInputElement).value = v; await i.trigger('change') }
        await field('title', '水族館旅館')
        await field('endDate', '2027-01-05')
        await w.find(t('order-apply')).trigger('click')
        expect(store.days[0].events.map(e => e.title)).toContain('水族館旅館')
    })

    it('看不懂的檔案、不在日期內的有說明', async () => {
        const { w } = setup()
        openOrderImport(new File(['x'], 'a.docx', { type: 'application/msword' }))
        await flushPromises()
        expect(w.find(t('order-error')).text()).toContain('只能放 PDF')
        orderImport.open = false
        await flushPromises()
        openOrderImport(icsFile(ICS.replace('20270104', '20270601')))
        await flushPromises()
        expect(w.find(t('order-error')).text()).toContain('都不在這趟的日期')
    })
})

it('AI 回的格式不對時整理好或丟掉', () => {
    expect(normalizeOrders(null)).toEqual([])
    expect(normalizeOrders({ orders: [null, { kind: 'x' }, { kind: 'flight', flightNo: 'br 106', date: '2027/1/4', time: '8:05', endDate: '2027-01-05' }] })).toMatchObject([{ kind: 'flight', flightNo: 'BR106', date: '2027-01-04', time: '08:05', endDate: '' }])
})
