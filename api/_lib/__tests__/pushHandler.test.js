import { describe, it, expect, vi, beforeEach } from 'vitest'

// 記憶體裡的簡易 Firestore：只實作 pushHandler 用到的部分
const store = new Map()
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)))
function docRef(path) {
    const id = path.split('/').pop()
    const ref = {
        id, path,
        get: async () => ({ id, exists: store.has(path), ref, data: () => clone(store.get(path)) }),
        set: async (data) => { store.set(path, clone(data)) },
        update: async (data) => { store.set(path, { ...store.get(path), ...clone(data) }) },
        delete: async () => { store.delete(path) },
    }
    return ref
}
function query(col, filters = [], max = Infinity) {
    return {
        where: (f, op, v) => query(col, [...filters, [f, op, v]], max),
        limit: (n) => query(col, filters, n),
        get: async () => {
            const docs = [...store.keys()]
                .filter(p => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/'))
                .filter(p => filters.every(([f, op, v]) => {
                    const x = store.get(p)[f]
                    return op === '==' ? x === v : op === '<=' ? x <= v : op === '!=' ? x !== v && x !== undefined : false
                }))
                .slice(0, max)
                .map(p => ({ id: docRef(p).id, ref: docRef(p), data: () => clone(store.get(p)) }))
            return { docs, empty: !docs.length, size: docs.length }
        },
    }
}
const db = {
    doc: docRef,
    collection: (p) => query(p),
    batch() {
        const ops = []
        return {
            set(r, d) { ops.push(() => r.set(d)) },
            delete(r) { ops.push(() => r.delete()) },
            async commit() { for (const o of ops) await o() },
        }
    },
}
const sent = []
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => ({ uid: t }) }) }))
vi.mock('web-push', () => ({ sendNotification: async (sub, payload) => { sent.push({ sub, payload: JSON.parse(payload) }) } }))
vi.mock('firebase-admin/firestore', () => ({ FieldValue: { serverTimestamp: () => 'ts' } }))

const handler = (await import('../pushHandler.js')).default

function call(action, { uid, body, secret } = {}) {
    return new Promise((resolve) => {
        const res = {
            headers: {}, statusCode: 0,
            setHeader() {},
            status(c) { this.statusCode = c; return this },
            json(b) { resolve({ status: this.statusCode, body: b }) },
        }
        handler({ method: 'POST', query: { action }, headers: { authorization: secret ? `Bearer ${secret}` : uid ? `Bearer ${uid}` : '' }, body }, res)
    })
}

const SUB = { endpoint: 'https://push.example.com/abcdefghijk', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }
const remindersOf = (uid) => [...store.entries()].filter(([p, d]) => p.startsWith('pushReminders/') && d.uid === uid).map(([, d]) => d)

beforeEach(() => {
    store.clear()
    sent.length = 0
    process.env.VAPID_PUBLIC_KEY = 'pub'
    process.env.VAPID_PRIVATE_KEY = 'priv'
    process.env.CRON_SECRET = 'cron'
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.UTC(2026, 11, 20))
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp' } }, memberIds: ['amy', 'ben'] })
    store.set('trips/t1/days/d000', { _i: 0, dateStr: '1/4', events: [{ title: '由布院之森', category: 'transport', time: '09:17' }] })
})

describe('旅途提醒：伺服器依雲端行程重排', () => {
    it('訂閱時存偏好；不是成員的行程不記', async () => {
        await call('subscribe', { uid: 'amy', body: { subscription: SUB, reminders: [], tripId: 't1', prefs: { recap: false }, homeZone: 'Asia/Taipei' } })
        expect(store.get('pushPrefs/amy')).toMatchObject({ tripId: 't1', homeZone: 'Asia/Taipei', prefs: { recap: false, morning: true } })
        await call('subscribe', { uid: 'zed', body: { subscription: { ...SUB, endpoint: SUB.endpoint + 'z' }, reminders: [], tripId: 't1' } })
        expect(store.get('pushPrefs/zed').tripId).toBeNull()
    })

    it('旅伴改了行程：替開了提醒的成員重排，不用等他打開 App', async () => {
        await call('subscribe', { uid: 'amy', body: { subscription: SUB, reminders: [], tripId: 't1', prefs: {} } })
        expect(remindersOf('amy')).toHaveLength(0)
        // Ben 把第一站改晚一小時
        store.set('trips/t1/days/d000', { _i: 0, dateStr: '1/4', events: [{ title: '由布院之森', category: 'transport', time: '10:17' }] })
        const r = await call('tripChanged', { uid: 'ben', body: { tripId: 't1' } })
        expect(r).toMatchObject({ status: 200, body: { users: 1 } })
        const leave = remindersOf('amy').find(x => x.kind === 'leave')
        expect(new Date(leave.at).toISOString()).toBe('2027-01-04T01:02:00.000Z')
        expect(remindersOf('amy').some(x => x.kind === 'recap' && x.body.includes('九州'))).toBe(true)
    })

    it('不是成員不能要求重排；被移出的人提醒會清掉', async () => {
        expect((await call('tripChanged', { uid: 'zed', body: { tripId: 't1' } })).status).toBe(403)
        await call('subscribe', { uid: 'amy', body: { subscription: SUB, reminders: [{ id: 'x', kind: 'leave', at: Date.now() + 60_000, title: 'a', body: 'b' }], tripId: 't1' } })
        store.set('trips/t1', { ...store.get('trips/t1'), memberIds: ['ben'] })
        await call('tripChanged', { uid: 'ben', body: { tripId: 't1' } })
        expect(remindersOf('amy')).toHaveLength(0)
        expect(store.get('pushPrefs/amy').tripId).toBeNull()
    })

    it('排程：4 分鐘內要到的先送；台灣 3 點順便全部重排一次', async () => {
        await call('subscribe', { uid: 'amy', body: { subscription: SUB, reminders: [], tripId: 't1' } })
        vi.setSystemTime(Date.UTC(2027, 0, 3, 19, 0)) // 台灣 1/4 03:00
        store.set('pushReminders/amy_soon', { uid: 'amy', id: 'soon', kind: 'leave', at: Date.now() + 3 * 60_000, title: '快出發', body: 'b', url: '/today' })
        store.set('pushReminders/amy_later', { uid: 'amy', id: 'later', kind: 'leave', at: Date.now() + 10 * 60_000, title: '還早', body: 'b', url: '/today' })
        const r = await call('tick', { secret: 'cron' })
        expect(r.body).toMatchObject({ sent: 1, recomputed: { trips: 1, users: 1 } })
        expect(sent.map(s => s.payload.title)).toEqual(['快出發'])
        expect(remindersOf('amy').some(x => x.kind === 'morning')).toBe(true)
        // 同一天不會再重排
        expect((await call('tick', { secret: 'cron' })).body.recomputed).toBeUndefined()
    })
})
