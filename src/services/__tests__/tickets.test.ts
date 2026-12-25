// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** 最小的 IndexedDB：票夾用到的 get、getAll、put、delete */
const stores: Record<string, Map<string, any>> = { tickets: new Map(), files: new Map() }
let failWith: { name: string } | null = null
const req = (result: unknown) => { const r: any = { result }; setTimeout(() => r.onsuccess?.()); return r }
const store = (n: string) => ({
    get: (k: string) => req(stores[n].get(k)),
    getAll: () => req([...stores[n].values()]),
    put: (v: any) => { if (!failWith) stores[n].set(v.id, v) },
    delete: (k: string) => { stores[n].delete(k) },
})
vi.stubGlobal('indexedDB', { open: () => req({ transaction: () => {
    const tx: any = { error: failWith, objectStore: store }
    setTimeout(() => (failWith ? tx.onabort?.() : tx.oncomplete?.()))
    return tx
} }) })
vi.mock('../../utils/ticketImage', () => ({ ticketImage: async (f: Blob) => {
    if (f.type === 'application/pdf') throw new Error('bad')
    return { blob: { type: f.type, arrayBuffer: async () => new ArrayBuffer(f.size) }, thumb: 'data:t' }
} }))

import { addTickets, canSee, deleteMyTickets, deleteTickets, hangTicket, moveTickets, removeTicket, ticketFile, tickets, ticketsOf } from '../tickets'

const png = () => new Blob(['1234'], { type: 'image/png' })
const usj = { id: 'e1', title: '環球影城' }
const row = (id: string, trip: string, uid?: string) => { stores.tickets.set(id, { id, trip, ...(uid ? { uid } : {}), event: 'e', title: '', thumb: '', createdAt: id }); stores.files.set(id, { id }) }

beforeEach(() => { stores.tickets.clear(); stores.files.clear(); failWith = null; Object.assign(tickets, { trip: 't1', uid: '', list: [] }) })

describe('票夾', () => {
    it('放兩張，照站找得到，原圖讀得回來', async () => {
        await addTickets(usj, [png(), png()])
        expect(ticketsOf('e1')).toHaveLength(2)
        expect(ticketsOf('e2')).toEqual([])
        expect(ticketsOf(undefined)).toEqual([])
        expect((await ticketFile(ticketsOf('e1')[0].id))?.type).toBe('image/png')
        expect(await ticketFile('沒有這張')).toBeNull()
    })
    it('PDF 打不開會說要先截圖，前面放好的留著', async () => {
        await expect(addTickets(usj, [png(), new Blob(['x'], { type: 'application/pdf' })])).rejects.toThrow('截圖')
        expect(ticketsOf('e1')).toHaveLength(1)
    })
    it('空間不夠：說清楚，而且不會顯示成已經放好', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        failWith = { name: 'QuotaExceededError' }
        await expect(addTickets(usj, [png()])).rejects.toThrow('空間不夠')
        expect(ticketsOf('e1')).toEqual([])
    })
    it('刪一張，小圖和原圖都不留', async () => {
        await addTickets(usj, [png()])
        await removeTicket(ticketsOf('e1')[0].id)
        expect(stores.tickets.size + stores.files.size).toBe(0)
        expect(ticketsOf('e1')).toEqual([])
    })
    it('站不見了，票可以改放到別站', async () => {
        await addTickets(usj, [png()])
        await hangTicket(ticketsOf('e1')[0].id, { id: 'e2', title: '海遊館' })
        expect(ticketsOf('e1')).toEqual([])
        expect(ticketsOf('e2')[0].title).toBe('海遊館')
        expect([...stores.tickets.values()][0].event).toBe('e2')
    })
    it('行程上傳換了 id，票跟著走並歸給這個帳號；別的帳號的不動', async () => {
        row('a', 'local'); row('b', 'local', '別人')
        await moveTickets('local', 'cloud', 'me')
        expect(stores.tickets.get('a')).toMatchObject({ trip: 'cloud', uid: 'me' })
        expect(stores.tickets.get('b')).toMatchObject({ trip: 'local', uid: '別人' })
    })
    it('刪行程只刪那一趟、自己的；刪帳號只刪那個帳號的', async () => {
        row('a', 't1', 'me'); row('b', 't2', 'me'); row('c', 't1', '別人'); row('d', 't2')
        await deleteTickets('t1', 'me')
        expect([...stores.files.keys()]).toEqual(['b', 'c', 'd'])
        await deleteMyTickets('me')
        expect([...stores.files.keys()]).toEqual(['c', 'd'])
    })
    it('同一台裝置換帳號看不到別人的；還不知道是誰時先打得開', () => {
        expect(canSee({ uid: 'a' }, 'b')).toBe(false)
        expect(canSee({ uid: 'a' }, 'a')).toBe(true)
        expect(canSee({ uid: 'a' }, '')).toBe(true)
        expect(canSee({}, 'b')).toBe(true)
    })
})
