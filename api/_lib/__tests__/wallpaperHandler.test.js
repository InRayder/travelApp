import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 記憶體裡的簡易 Firestore：只實作 wallpaperHandler 用到的部分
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
        return { ...list(), where: (f, op, v) => list(d => op === 'array-contains' ? (d[f] || []).includes(v) : d[f] === v) }
    },
}
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (t === 'bad') throw new Error('x'); return { uid: t } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))

const drawn = []
vi.mock('../wallpaperArt.js', () => ({ STYLES: ['collage', 'poster', 'railway'], renderWallpaper: async (o) => { drawn.push(o); return Buffer.from('jpg') } }))

const { default: handler, MAX_HITS, MAX_LINKS, sizeOf } = await import('../wallpaperHandler.js')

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
const fetchImage = (key) => run('GET', { key })
const links = () => [...store.keys()].filter(k => k.startsWith('wallpaperFeeds/'))
const day = (i, title) => ({ _i: i, dateStr: `1/${4 + i} (一)`, events: [{ id: `e${i}`, title, time: '10:00', category: 'fun', cost: 777, notes: '備註X' }] })

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T06:00:00+09:00') })
    store.clear()
    drawn.length = 0
    broken = limited = false
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp' } }, memberIds: ['amy', 'ben'] })
    ;['福岡塔', '門司港', '太宰府'].forEach((t, i) => store.set(`trips/t1/days/d${i}`, day(i, t)))
    store.set('trips/t2', { title: '首爾', startDate: '2027-03-01', settings: { destination: { id: 'kr' } }, memberIds: ['amy'] })
    store.set('trips/t2/days/d0', day(0, '景福宮'))
})
afterEach(() => { vi.useRealTimers() })

const titleAt = async (key, at) => { vi.setSystemTime(new Date(at)); drawn.length = 0; await fetchImage(key); return drawn[0]?.day.events[0].title }

describe('每天自動換的桌布', () => {
    it('抓到今天那一天，款式、大小和衣櫃都帶進去；資料庫只有雜湊', async () => {
        store.set('users/amy/collection/_wardrobe', { on: { hat: 'cap' } })
        const { body: { key, id } } = await post('create', 'amy', { style: 'railway', w: 1290, h: 2796 })
        expect(JSON.stringify([...store])).not.toContain(key)
        const res = await fetchImage(key)
        expect(res).toMatchObject({ status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } })
        expect(drawn[0]).toMatchObject({ style: 'railway', w: 1290, h: 2796, index: 1, wardrobe: { on: { hat: 'cap' } } })
        expect(drawn[0].day.events[0].title).toBe('門司港')
        expect(store.get(`wallpaperFeeds/${id}`).usedAt).toBeGreaterThan(0)
    })
    it('出發前放第一天，旅行中換天，結束後換下一趟', async () => {
        const { body: { key } } = await post('create', 'amy', {})
        expect(await titleAt(key, '2027-01-02T06:00:00+08:00')).toBe('福岡塔')
        expect(await titleAt(key, '2027-01-06T00:10:00+09:00')).toBe('太宰府')
        expect(await titleAt(key, '2027-01-07T06:00:00+08:00')).toBe('景福宮')
    })
    it('沒有下一趟就停在最後一天；退出行程馬上看不到', async () => {
        const { body: { key } } = await post('create', 'ben', {})
        expect(await titleAt(key, '2027-02-01T06:00:00+08:00')).toBe('太宰府')
        store.get('trips/t1').memberIds = ['amy']
        expect((await fetchImage(key)).status).toBe(404)
        expect(drawn).toHaveLength(1)
    })
    it('換款式網址不變，只能改自己的；亂填的用預設', async () => {
        const { body: { key, id } } = await post('create', 'amy', { style: 'x', w: 9, h: 'a' })
        expect((await post('update', 'ben', { id, style: 'poster' })).status).toBe(404)
        expect((await post('update', 'amy', { id, style: 'poster' })).status).toBe(200)
        await fetchImage(key)
        expect(drawn[0]).toMatchObject({ style: 'poster', w: 1206, h: 2622 })
        expect((await post('list', 'ben')).body.links).toEqual([])
        expect((await post('list', 'amy')).body.links).toMatchObject([{ id, style: 'poster' }])
    })
    it('換一條、中斷：舊的馬上失效，別人的不受影響', async () => {
        const first = (await post('create', 'amy', {})).body.key, other = (await post('create', 'ben', {})).body.key
        const next = (await post('create', 'amy', { renew: true })).body.key
        expect((await fetchImage(first)).status).toBe(404)
        expect((await fetchImage(next)).status).toBe(200)
        await post('revoke', 'amy')
        expect((await fetchImage(next)).status).toBe(404)
        expect((await fetchImage(other)).status).toBe(200)
    })
    it('有上限：每人幾條、一天建幾次、一天抓幾次', async () => {
        let key
        for (let i = 0; i < MAX_LINKS; i++) ({ key } = (await post('create', 'amy', {})).body)
        expect((await post('create', 'amy', {})).status).toBe(409)
        for (let i = 0; i < MAX_HITS; i++) await fetchImage(key)
        expect((await fetchImage(key)).status).toBe(429)
        vi.setSystemTime(new Date('2027-01-06T06:00:00+09:00'))
        expect((await fetchImage(key)).status).toBe(200)
        limited = true
        expect((await post('create', 'ben', {})).status).toBe(429)
        expect(links()).toHaveLength(MAX_LINKS)
    })
    it('沒登入不能建；亂的鑰匙 404；資料庫壞掉 503', async () => {
        expect((await post('create', '', {})).status).toBe(401)
        expect((await fetchImage('abc')).status).toBe(404)
        broken = true
        expect((await fetchImage('a'.repeat(43))).status).toBe(503)
    })
    it('只收直的手機大小', () => {
        expect(sizeOf(1082, 2402)).toEqual({ w: 1082, h: 2402 })
        for (const [w, h] of [[9000, 20000], [1206, 1300], [1206.5, 2622]]) expect(sizeOf(w, h)).toEqual({ w: 1206, h: 2622 })
    })
})
