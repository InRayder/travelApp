import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map()
const db = {
    doc: (path) => ({ get: async () => ({ exists: store.has(path), data: () => store.get(path) }) }),
    collection: (col) => ({ get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${col}/`)).map(p => ({ data: () => store.get(p) })) }) }),
}
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))
const { default: handler } = await import('../offlineHandler.js')

const run = (query, method = 'GET') => new Promise((resolve) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { resolve({ status: this.code, body: b, headers: this.headers }) } }
    void handler({ method, query, headers: {} }, res)
})
const inv = (o = {}) => ({ tripId: 't1', createdBy: 'amy', createdByName: '艾咪', offline: true, revoked: false, expiresAt: { toMillis: () => Date.now() + 1000 }, ...o })

beforeEach(() => {
    store.clear()
    limited = false
    store.set('invites/abc123', inv())
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', ownerId: 'amy', memberIds: ['amy'], members: { amy: { name: 'SECRET', payments: ['SECRET'] } }, travelers: ['SECRET'], travelerNames: { a: 'SECRET' }, settings: { currency: 'JPY', destination: { id: 'jp' }, budget: 'SECRET' }, backups: [{ id: 'b', title: '太宰府', notes: 'SECRET' }] })
    store.set('trips/t1/days/d001', { _i: 1, events: [{ title: '由布院' }] })
    store.set('trips/t1/days/d000', { _i: 0, lastTrain: 'SECRET', events: [{ id: 'e1', title: '旅館', notes: 'SECRET', bookingLink: 'SECRET', ticketLink: 'SECRET', booking: { code: 'SECRET' }, discounts: ['SECRET'], stayInfo: { startDate: '2027-01-04', endDate: '2027-01-05', code: 'SECRET' }, transports: [{ type: 'walk', note: 'SECRET' }] }] })
    store.set('trips/t1/guides/g', { _key: '旅館', id: 'g', desc: '好住', user_notes: 'SECRET', done: ['SECRET'] })
    store.set('trips/t1/passes/p', { id: 'p', name: 'JR', imageUrl: 'SECRET' })
    store.set('trips/t1/expenses/x', { item: 'SECRET' })
    store.set('trips/t1/checklists/c', { name: 'SECRET' })
})

describe('不登入拿離線版', () => {
    it('照順序給站和真的日期，私人的欄位都不給', async () => {
        const { status, body, headers } = await run({ code: 'abc123' })
        expect(status).toBe(200)
        expect(headers['Cache-Control']).toBe('no-store')
        expect(body.trip.startDate).toBe('2027-01-04')
        expect(body.trip.days.map(d => d.events[0].title)).toEqual(['旅館', '由布院'])
        expect(body.trip.guides['旅館'].desc).toBe('好住')
        expect(JSON.stringify(body)).not.toContain('SECRET')
    })
    it('只給交通票價，自己估的金額不給', async () => {
        store.set('trips/t1/days/d000', { _i: 0, events: [
            { title: '旅館', category: 'stay', cost: 9999 }, { title: '拉麵', category: 'food', cost: 1320, transports: [{ type: 'public', cost: 210 }] },
            { title: '特急', category: 'transport', cost: 4660 }, { title: '飛機', category: 'flight', cost: 20900 },
        ] })
        const { body } = await run({ code: 'abc123' })
        expect(body.trip.days[0].events.map(e => e.cost)).toEqual([undefined, undefined, 4660, 20900])
        expect(body.trip.days[0].events[1].transports[0].cost).toBe(210)
    })
    it('版本：內容改了才變，私人欄位、匯率、封面圖不算', async () => {
        const v = async () => (await run({ code: 'abc123', version: '1' })).body
        const first = await v()
        expect(first).toEqual({ tripId: 't1', title: '九州', by: '艾咪', version: expect.stringMatching(/^[a-f0-9]{16}$/) })
        expect((await run({ code: 'abc123' })).body.version).toBe(first.version)
        store.set('trips/t1', { ...store.get('trips/t1'), currencies: { JPY: { rate: 0.2 } }, travelers: ['x'] })
        store.set('trips/t1/guides/g', { thumbnail_url: 'https://a', user_notes: 'y', desc: '好住', id: 'g', _key: '旅館' })
        expect((await v()).version).toBe(first.version)
        store.set('trips/t1/days/d001', { _i: 1, events: [{ title: '別府' }] })
        expect((await v()).version).not.toBe(first.version)
    })
    it('peek 只給名稱和誰邀請的', async () => {
        expect((await run({ code: 'abc123', peek: '1' })).body).toEqual({ tripId: 't1', title: '九州', by: '艾咪' })
    })
    it.each([
        ['舊的邀請、關掉的', { offline: undefined }, 403], ['作廢', { revoked: true }, 404],
        ['過期', { expiresAt: { toMillis: () => Date.now() - 1 } }, 404], ['沒有期限', { expiresAt: undefined }, 404], ['不是擁有者做的', { createdBy: 'ben' }, 404],
    ])('%s不給，也不說行程名稱', async (_n, o, status) => {
        store.set('invites/abc123', inv(o))
        for (const peek of [undefined, '1']) {
            const r = await run({ code: 'abc123', peek })
            expect(r.status).toBe(status)
            expect(JSON.stringify(r.body)).not.toContain('九州')
        }
    })
    it('封存、亂打的碼、拿太多次、不是 GET 都擋', async () => {
        expect((await run({ code: '../trips/t1' })).status).toBe(404)
        expect((await run({ code: 'nope123' })).status).toBe(404)
        expect((await run({ code: 'abc123' }, 'POST')).status).toBe(405)
        limited = true
        expect((await run({ code: 'abc123' })).status).toBe(429)
        limited = false
        store.set('trips/t1', { ...store.get('trips/t1'), archivedAt: 'x' })
        expect((await run({ code: 'abc123' })).status).toBe(404)
    })
})
