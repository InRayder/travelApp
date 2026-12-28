import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { calendarState, forgetCalendarLinks } from '../../services/calendarFeed'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import TakeoutView from '../TakeoutView.vue'

vi.mock('../../services/firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ auth: { currentUser: { getIdToken: async () => 'tok' } } }),
}))

const calls: { action: string; body: any }[] = []
let feeds: any[] = []
const show = () => mount(TakeoutView, { global: { stubs: { 'font-awesome-icon': true } } })
const t = (n: string) => `[data-test="${n}"]`

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    forgetCalendarLinks()
    calls.length = 0
    feeds = []
    vi.stubGlobal('fetch', async (url: string, init: any) => {
        const action = new URL(url, 'http://x').searchParams.get('action')!, body = JSON.parse(init.body)
        calls.push({ action, body })
        if (action === 'create') {
            const id = `f${calls.length}`
            feeds = [...(body.renew ? [] : feeds), { id, tripId: body.tripId, title: 'x', notes: body.notes, device: body.device, createdAt: 1, usedAt: 0 }]
            return { ok: true, json: async () => ({ id, key: `key-${id}` }) }
        }
        return { ok: true, json: async () => ({ feeds }) }
    })
})

function signIn() {
    const list = useTripListStore()
    list.trips = [{ id: 't1', title: 'x', cloud: true, role: 'owner' }] as any
    list.activeTripId = 't1'
    useAuthStore().user = { uid: 'amy', name: 'Amy' } as any
    return list.activeTripId
}

describe('帶出去', () => {
    it('沒登入：只能下載檔案，不會呼叫伺服器', async () => {
        const w = show()
        await flushPromises()
        expect(w.find(t('cal-download')).exists()).toBe(true)
        expect(w.find(t('cal-create')).exists()).toBe(false)
        expect(calls).toEqual([])
    })

    it('產生網址、改備註、換一條', async () => {
        const id = signIn()
        const w = show()
        await flushPromises()
        await w.find(t('cal-create')).trigger('click')
        await flushPromises()
        expect(calls.find(c => c.action === 'create')!.body).toMatchObject({ tripId: id, notes: false, renew: false })
        const first = calendarState.links[id].key
        expect(decodeURIComponent(w.find(t('cal-google')).attributes('href')!)).toContain(`webcal://${location.host}/api/calendar?key=${first}`)

        await w.find(t('cal-notes')).setValue(true)
        await flushPromises()
        expect(calls[calls.length - 1]).toMatchObject({ action: 'update', body: { notes: true } })

        await w.find(t('cal-renew')).trigger('click')
        await w.findAll('button').find(b => b.text() === '確認' || b.text() === '確定')!.trigger('click')
        await flushPromises()
        expect(calls.filter(c => c.action === 'create')[1].body).toMatchObject({ renew: true, notes: true })
        expect(calendarState.links[id].key).not.toBe(first)
    })

    it('在別台裝置中斷後，這台記的網址會拿掉', async () => {
        const id = signIn()
        calendarState.links[id] = { id: 'gone', key: 'old' }
        const w = show()
        await flushPromises()
        expect(calendarState.links[id]).toBeUndefined()
        expect(w.find(t('cal-create')).exists()).toBe(true)
    })

    it('有花費要結算才出現「結算結果」；換天，文字跟著換', async () => {
        const store = useTripStore()
        store.startDate = '2027-01-04'
        store.days = [{ dateStr: '1/4', events: [] }, { dateStr: '1/5', events: [] }]
        store.travelers = ['a', 'b']
        store.expenses = [{ id: 'e', title: 'x', amount: 1000, currency: 'JPY', category: 'food', date: '1/4', payer: 'a', split: [], splitMethod: 'average', involved: ['a', 'b'] }]
        const w = show()
        await w.find(t('takeout-day-1')).trigger('click')
        expect(w.find(t('line-text')).text()).toContain('第 2 天')
        await w.find(t('line-settle')).trigger('click')
        expect(w.find(t('line-text')).text()).toContain('b → a：JPY 500')
        store.expenses = []
        await flushPromises()
        expect(w.find(t('line-settle')).exists()).toBe(false)
    })

    it('結算後照鎖定的清單，已經轉的不再列', async () => {
        const store = useTripStore()
        store.travelers = ['a', 'b', 'c']
        store.expenses = [{ id: 'e', title: 'x', amount: 900, currency: 'JPY', category: 'food', date: '1/4', payer: 'a', split: [], splitMethod: 'average', involved: ['a', 'b', 'c'] }]
        store.settlement = { lockedAt: '2027-01-10T00:00:00Z', currency: 'JPY', transfers: [{ from: 'b', to: 'a', amount: 300 }, { from: 'c', to: 'a', amount: 300 }], paid: { 0: { at: 'x' } } } as any
        const w = show()
        await w.find(t('line-settle')).trigger('click')
        expect(w.find(t('line-text')).text()).toContain('c → a：JPY 300')
        expect(w.find(t('line-text')).text()).not.toContain('b → a')
    })
})
