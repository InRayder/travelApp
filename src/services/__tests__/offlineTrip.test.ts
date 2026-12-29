import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { fetchInvite, tickets } = vi.hoisted(() => ({ fetchInvite: vi.fn(), tickets: { has: false } }))
vi.mock('../cloudSync', async () => {
    const { useTripListStore } = await import('../../stores/tripList')
    return { deleteTrip: vi.fn(async (id: string) => useTripListStore().deleteTrip(id)), getCloudUser: () => null, syncState: {} }
})
vi.mock('../members', () => ({ fetchInvite: (c: string) => fetchInvite(c), inviteState: (i: { state: string }) => i.state }))
vi.mock('../journal', () => ({ hasLocalJournal: async () => false }))
vi.mock('../tickets', () => ({ hasTickets: async () => tickets.has }))

import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { tidyPreTrip } from '../../utils/preTrip'
import { pendingInvite } from '../inviteLink'
import { checkNewer, leftover, newer, offerOriginal, offlineOf, offlineOffer, refreshOffline, skipNewer, resolveLeftover, settleOffline, takeOffline, tidyOffline } from '../offlineTrip'

const trip = { title: '九州', startDate: '2027-01-04', currency: 'JPY', days: [{ events: [{ title: '門司港', time: '10:00', category: 'fun', notes: '不該有', transports: [{ type: 'public', trainNumber: 'のぞみ1', dep: 'A', arr: 'B' }] }] }, { events: [] }], backups: [], passes: [], guides: { 門司港: { id: 'g', desc: '港口' } }, currencies: {} }
const reply = (ok: boolean, body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })))
const get = (id: string) => useTripListStore().trips.find(t => t.id === id)

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useTripListStore().loadIndex()
    pendingInvite.code = ''
    leftover.ids = []
    tickets.has = false
    fetchInvite.mockReset()
    reply(true, { tripId: 't1', title: '九州', by: '艾咪', trip })
})

describe('離線版', () => {
    it('拿到的是自己的一趟：日期照原本的，班次不標重查，備註洗掉', async () => {
        const id = await takeOffline('abc123'), store = useTripStore()
        expect(store.id).toBe(id)
        expect(store.startDate).toBe('2027-01-04')
        expect(store.days).toHaveLength(2)
        expect(store.currencies.JPY?.rate).toBeGreaterThan(0)
        const e = store.days[0].events[0]
        expect(e).toMatchObject({ title: '門司港' })
        expect(e.id).toBeTruthy()
        expect(e.notes || '').toBe('')
        expect(e.transports![0].note || '').toBe('')
        expect(get(id)).toMatchObject({ offline: { code: 'abc123', tripId: 't1' } })
        expect(get(id)!.cloud).toBeFalsy()
    })
    it('不能拿時說原因，不會多一趟空的', async () => {
        reply(false, { message: '這個邀請要登入才能看' })
        const n = useTripListStore().trips.length
        await expect(takeOffline('abc123')).rejects.toThrow('要登入')
        expect(await offlineOffer('abc123')).toBeNull()
        expect(useTripListStore().trips).toHaveLength(n)
    })
    it('加入後沒動過就收掉', async () => {
        const id = await takeOffline('abc123')
        const s = useTripStore()
        s.loadData(id)
        // 打開今天頁、攻略頁就會自己補的
        s.setPreTrip(tidyPreTrip({ items: [], handled: [] }, 'jp')!)
        s.setGuideImages({ 門司港: { url: 'https://upload.wikimedia.org/a.jpg', credit: 'x', page: 'y' } })
        expect(s.checklists[0].items.length).toBeGreaterThan(3)
        expect(await tidyOffline('t1')).toBe(false)
        expect(get(id)).toBeUndefined()
    })
    it.each([
        ['改了行程', () => { const s = useTripStore(); s.days[0].events[0].title = '別的'; s.saveData() }],
        ['勾了行前準備', () => { const s = useTripStore(); s.setPreTrip(tidyPreTrip({ items: [], handled: [] }, 'jp')!); s.toggleChecklistItem('pre-trip', s.checklists[0].items[0].id) }],
        ['按過到了', (id: string) => localStorage.setItem(`easy_trip_actual_v1:me:${id}`, '{"e":{"at":"1"}}')],
        ['放過票券', () => { tickets.has = true }],
    ])('%s就不收，問過才決定', async (_n, change) => {
        const id = await takeOffline('abc123')
        change(id)
        expect(await tidyOffline('t1')).toBe(true)
        expect(leftover.ids).toEqual([id])
        await resolveLeftover(true)
        expect(get(id)?.offline).toBeUndefined()
        expect(get(id)).toBeTruthy()
    })
    it('選不要才刪', async () => {
        const id = await takeOffline('abc123')
        tickets.has = true
        await tidyOffline('t1')
        await resolveLeftover(false)
        expect(get(id)).toBeUndefined()
    })
    it('重新拿：沒動過的換掉，動過的留著', async () => {
        const a = await takeOffline('abc123'), b = await takeOffline('abc123')
        expect(get(a)).toBeUndefined()
        useTripStore().title = '我改的'
        useTripStore().saveData()
        const c = await takeOffline('abc123')
        expect(get(b)).toBeTruthy()
        expect(get(c)!.title).toContain('拿的')
    })
    it('雲端是別的版本才提醒，說先不用就不再提醒同一版', async () => {
        reply(true, { tripId: 't1', title: '九州', by: '艾咪', trip, version: 'v1' })
        const id = await takeOffline('abc123')
        expect(get(id)!.offline).toMatchObject({ version: 'v1' })
        expect(await refreshOffline(id)).toBe(false)
        reply(true, { title: '九州', version: 'v2', tripId: 't1', trip })
        await checkNewer(id)
        expect(newer.id).toBe(id)
        skipNewer()
        expect(get(id)!.offline!.seen).toBe('v2')
        vi.useFakeTimers({ now: Date.now() + 3600_000 })
        await checkNewer(id)
        vi.useRealTimers()
        expect(newer.id).toBe('')
        expect(await refreshOffline(id)).toBe(true)
        expect(offlineOf('abc123')!.offline!.version).toBe('v2')
    })
    it('登入後：邀請能用就問，說過不要就不再問', async () => {
        await takeOffline('abc123')
        fetchInvite.mockResolvedValue({ state: 'ok' })
        await offerOriginal()
        expect(pendingInvite.code).toBe('abc123')
        pendingInvite.code = ''
        settleOffline('abc123')
        await offerOriginal()
        expect(pendingInvite.code).toBe('')
    })
    it('邀請過期就變成自己的一趟；沒網路先不動', async () => {
        const id = await takeOffline('abc123')
        fetchInvite.mockRejectedValueOnce(new Error('offline'))
        await offerOriginal()
        expect(get(id)!.offline).toBeTruthy()
        fetchInvite.mockResolvedValue({ state: 'expired' })
        await offerOriginal()
        expect(get(id)!.offline).toBeUndefined()
        expect(pendingInvite.code).toBe('')
    })
})
