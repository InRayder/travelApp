import { beforeEach, describe, expect, it, vi } from 'vitest'

// 記憶體裡的簡易 Firestore：只實作 calendarHandler 用到的部分
const store = new Map()
let broken = false
const ref = (path) => ({
    id: path.split('/').pop(),
    get: async () => {
        if (broken) throw new Error('unavailable')
        return { exists: store.has(path), data: () => store.get(path) }
    },
    set: async (d) => { store.set(path, { ...d }) },
    update: async (d) => {
        if (!store.has(path)) throw new Error('not found')
        store.set(path, { ...store.get(path), ...d })
    },
    delete: async () => { store.delete(path) },
})
const db = {
    doc: ref,
    collection: (col) => {
        const list = (ok = () => true) => ({
            get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes('/') && ok(store.get(p))).map(p => ({ id: ref(p).id, ref: ref(p), data: () => store.get(p) })) }),
        })
        return { ...list(), where: (f, _op, v) => list(d => d[f] === v) }
    },
}
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (t === 'bad') throw new Error('x'); return { uid: t } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))

const { default: handler, MAX_PER_TRIP } = await import('../calendarHandler.js')

const run = (method, query, uid, body) => new Promise((resolve) => {
    const res = {
        headers: {}, code: 0,
        setHeader(k, v) { this.headers[k] = v },
        status(c) { this.code = c; return this },
        json(b) { resolve({ status: this.code, body: b, headers: this.headers }) },
        send(b) { resolve({ status: this.code, body: b, headers: this.headers }) },
    }
    void handler({ method, query, headers: { authorization: uid ? `Bearer ${uid}` : '' }, body }, res)
})
const post = (action, uid, body) => run('POST', { action }, uid, body)
const fetchFeed = (key) => run('GET', { key })
const feeds = () => [...store.keys()].filter(k => k.startsWith('calendarFeeds/'))

beforeEach(() => {
    store.clear()
    broken = limited = false
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp' } }, memberIds: ['amy', 'ben'] })
    store.set('trips/t1/days/d0', { _i: 0, events: [{ id: 'e1', title: '門司港', time: '10:00', category: 'fun', cost: 777, notes: '備註X', booking: { code: 'CODE9' } }] })
})

describe('行事曆訂閱', () => {
    it('建好就讀得到，改行程後同一筆更新；資料庫只有雜湊', async () => {
        const { body: { key, id } } = await post('create', 'amy', { tripId: 't1', device: 'iphone' })
        expect(JSON.stringify([...store])).not.toContain(key)
        const first = await fetchFeed(key)
        expect(first).toMatchObject({ status: 200, headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } })
        expect(first.body).toContain('DTSTART:20270104T010000Z')
        expect(first.body).not.toMatch(/CODE9|777|備註X/)
        expect(store.get(`calendarFeeds/${id}`).usedAt).toBeGreaterThan(0)

        store.set('trips/t1/days/d0', { _i: 0, events: [{ id: 'e1', title: '門司港', time: '14:00', category: 'fun' }] })
        const next = (await fetchFeed(key)).body
        expect(next).toContain('DTSTART:20270104T050000Z')
        expect(next.match(/UID:.+/g)).toEqual(first.body.match(/UID:.+/g))
    })

    it('沒設定目的地的台灣行程用台灣時間，不當成日本', async () => {
        store.set('trips/t1', { title: '花蓮自駕', startDate: '2027-01-04', settings: { currency: 'JPY' }, memberIds: ['amy'] })
        const { body: { key } } = await post('create', 'amy', { tripId: 't1' })
        expect((await fetchFeed(key)).body).toContain('DTSTART:20270104T020000Z')
    })

    it('退出行程或行程刪掉後失效；再加回來也不會復活', async () => {
        const { body: { key } } = await post('create', 'ben', { tripId: 't1' })
        store.set('trips/t1', { ...store.get('trips/t1'), memberIds: ['amy'] })
        expect((await fetchFeed(key)).status).toBe(404)
        store.set('trips/t1', { ...store.get('trips/t1'), memberIds: ['amy', 'ben'] })
        expect((await fetchFeed(key)).status).toBe(404)
    })

    it('在回收桶時抓不到，還原後同一條網址還能用', async () => {
        const { body: { key } } = await post('create', 'ben', { tripId: 't1' }), main = store.get('trips/t1')
        store.set('trips/t1', { ...main, memberIds: ['amy'], trashed: { at: 'x', memberIds: ['amy', 'ben'] } })
        expect((await fetchFeed(key)).status).toBe(404)
        store.set('trips/t1', main)
        expect((await fetchFeed(key)).status).toBe(200)
    })

    it('亂猜的鑰匙 404；資料庫壞掉回 503，不讓行事曆以為被刪了', async () => {
        for (const k of ['', '../trips/t1', 'a'.repeat(43)]) expect((await fetchFeed(k)).status).toBe(404)
        const { body: { key } } = await post('create', 'amy', { tripId: 't1' })
        vi.spyOn(console, 'error').mockImplementation(() => {})
        broken = true
        expect((await fetchFeed(key)).status).toBe(503)
        broken = false
        expect((await fetchFeed(key)).status).toBe(200)
    })

    it('沒登入、不是成員、次數太多都不能建', async () => {
        expect((await post('create', '', { tripId: 't1' })).status).toBe(401)
        expect((await post('create', 'bad', { tripId: 't1' })).status).toBe(401)
        expect((await post('create', 'zed', { tripId: 't1' })).status).toBe(403)
        expect((await post('create', 'amy', { tripId: 't1/days/d0' })).status).toBe(403)
        limited = true
        expect((await post('create', 'amy', { tripId: 't1' })).status).toBe(429)
        expect(feeds()).toEqual([])
    })

    it('換一條：這趟舊的全部失效，別人的不動；一趟有上限', async () => {
        const ben = (await post('create', 'ben', { tripId: 't1' })).body.key
        const old = []
        for (let i = 0; i < MAX_PER_TRIP; i++) old.push((await post('create', 'amy', { tripId: 't1' })).body.key)
        expect((await post('create', 'amy', { tripId: 't1' })).status).toBe(409)
        const fresh = (await post('create', 'amy', { tripId: 't1', renew: true })).body.key
        for (const k of old) expect((await fetchFeed(k)).status).toBe(404)
        for (const k of [ben, fresh]) expect((await fetchFeed(k)).status).toBe(200)
    })

    it('清單、改備註、中斷都只能動自己的', async () => {
        const { key, id } = (await post('create', 'amy', { tripId: 't1' })).body
        expect((await post('list', 'ben')).body.feeds).toEqual([])
        const mine = (await post('list', 'amy')).body.feeds
        expect(mine).toMatchObject([{ id, tripId: 't1', title: '九州', notes: false, usedAt: 0 }])
        expect(JSON.stringify(mine)).not.toContain(key)

        expect((await post('update', 'ben', { id, notes: true })).status).toBe(404)
        await post('update', 'amy', { id, notes: true })
        expect((await fetchFeed(key)).body).toContain('備註X')

        expect((await post('revoke', 'ben', { id })).body.revoked).toBe(0)
        expect((await post('revoke', 'amy', {})).status).toBe(400)
        expect((await post('revoke', 'amy', { tripId: 't1' })).body.revoked).toBe(1)
        expect((await fetchFeed(key)).status).toBe(404)
    })
    it('刪除帳號：全部中斷；GET 不能拿來做動作', async () => {
        await post('create', 'amy', { tripId: 't1' })
        expect((await run('GET', { action: 'revoke' }, 'amy', { all: true })).status).toBe(404)
        expect(feeds()).toHaveLength(1)
        await post('revoke', 'amy', { all: true })
        expect(feeds()).toEqual([])
    })
})
