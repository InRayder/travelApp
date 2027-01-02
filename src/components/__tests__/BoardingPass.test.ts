import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openTickets, ticketBox, ticketLabel, ticketShort } from '../../composables/useTickets'
import { tickets } from '../../services/tickets'
import { walletOf } from '../../utils/wallet'
import TicketBox from '../ticket/TicketBox.vue'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Mobile/15E148', PIXEL = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/140 Mobile Safari/537.36'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605', TAB = 'Mozilla/5.0 (Linux; Android 16; SM-X910) Chrome/140 Safari/537.36'
const shared = vi.hoisted(() => ({ share: vi.fn(async () => ''), download: vi.fn() }))
vi.mock('../../utils/shareFiles', () => ({ shareFiles: shared.share, downloadFiles: shared.download }))
vi.mock('../../services/tickets', async orig => ({ ...await orig<object>(), ticketFile: async (id: string) => id === 'gone' ? null : new Blob([id], { type: 'image/jpeg' }) }))

const flight = { id: 'f1', title: '抵達福岡機場', category: 'flight' }, hotel = { id: 'h1', title: 'Hotel Hakata', category: 'stay' }
const ticket = (event: string, id = event) => ({ id, trip: 't', event, title: '', thumb: 'data:t', createdAt: id })
const t = (n: string) => `[data-test="${n}"]`
async function show(ua: string, ev = flight) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
    const w = mount(TicketBox, { global: { stubs: { FontAwesomeIcon: true, ScopeMark: true, transition: false } } })
    openTickets(ev)
    await flushPromises()
    return w
}

describe('登機證', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        ticketBox.mode = ''
        tickets.list = []
        Element.prototype.scrollTo = vi.fn() as never
        URL.createObjectURL = () => 'blob:x'
        URL.revokeObjectURL = () => {}
    })
    afterEach(() => { vi.restoreAllMocks(); shared.share.mockClear(); shared.download.mockClear() })

    it('只有手機有錢包，平板和電腦沒有', () => {
        expect([IPHONE, PIXEL, IPAD, TAB, 'Mozilla/5.0 (Windows NT 10.0)'].map(walletOf)).toEqual(['Apple', 'Google', '', '', ''])
    })
    it('航班叫登機證，其他站還是票券', () => {
        expect([ticketShort(flight), ticketLabel(flight), ticketShort(hotel), ticketLabel(hotel)]).toEqual(['登機證', '放登機證截圖', '放票券', '放票券截圖'])
        tickets.list = [ticket('f1'), ticket('h1')]
        expect([ticketShort(flight), ticketLabel(flight), ticketShort(hotel), ticketLabel(hotel)]).toEqual(['登機證', '出示登機證', '票券', '出示票券'])
    })
    it('還沒放過：提醒先到航空公司 App 加錢包；飯店沒有這段', async () => {
        const w = await show(PIXEL)
        expect(w.text()).toContain('抵達福岡機場 的登機證')
        expect(w.text()).toContain('先到航空公司 App')
        openTickets(hotel)
        await flushPromises()
        expect(w.text()).not.toContain('航空公司')
    })
    it('Android：教 Google 錢包，存圖是下載', async () => {
        tickets.list = [ticket('f1')]
        const w = await show(PIXEL)
        await w.get(t('ticket-wallet')).trigger('click')
        await flushPromises()
        expect(w.get(t('wallet-sheet')).text()).toContain('加到 Google 錢包')
        await w.get(t('wallet-save')).trigger('click')
        expect((shared.download.mock.calls[0][0] as File[])[0].name).toBe('登機證.jpg')
        expect(shared.share).not.toHaveBeenCalled()
    })
    it('iPhone：教 Apple 錢包，存圖走分享選單', async () => {
        tickets.list = [ticket('f1')]
        const w = await show(IPHONE)
        await w.get(t('ticket-wallet')).trigger('click')
        await flushPromises()
        expect(w.get(t('wallet-sheet')).text()).toContain('iPhone 15 Pro')
        await w.get(t('wallet-save')).trigger('click')
        expect(shared.share).toHaveBeenCalledOnce()
        expect(shared.download).not.toHaveBeenCalled()
    })
    it('電腦、平板和其他站沒有加錢包的按鈕', async () => {
        tickets.list = [ticket('f1'), ticket('h1')]
        expect((await show(IPAD)).find(t('ticket-wallet')).exists()).toBe(false)
        ticketBox.mode = ''
        expect((await show(PIXEL, hotel)).find(t('ticket-wallet')).exists()).toBe(false)
    })
    it('圖讀不到就不能存，說清楚', async () => {
        tickets.list = [ticket('f1', 'gone')]
        const w = await show(PIXEL)
        await w.get(t('ticket-wallet')).trigger('click')
        await flushPromises()
        expect(w.get(t('wallet-save')).attributes('disabled')).toBeDefined()
        expect(w.get(t('wallet-message')).text()).toContain('讀不到')
    })
})
