import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map(), DEL = Symbol('del')
const read = (path) => ({ exists: store.has(path), id: path.split('/').pop(), data: () => structuredClone(store.get(path)) })
const write = (path, v, merge) => {
    const next = { ...(merge ? store.get(path) : {}), ...v }
    for (const k of Object.keys(next)) if (next[k] === DEL) delete next[k]
    store.set(path, next)
}
const ref = (path) => ({ path, get: async () => read(path), set: async (v, o) => write(path, v, o?.merge), delete: async () => { store.delete(path) } })
const db = {
    doc: ref,
    collection: (col) => ({ get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes('/')).map(read) }) }),
    runTransaction: async (fn) => fn({ get: async (r) => read(r.path), set: (r, v, o) => write(r.path, v, o?.merge) }),
}
vi.mock('firebase-admin/firestore', () => ({ FieldValue: { delete: () => DEL } }))
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (!/^tok_/.test(t)) throw new Error('bad'); return { uid: t.slice(4) } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))
const { default: handler } = await import('../voteHandler.js')

const run = (method, { query = {}, body, uid } = {}) => new Promise((resolve) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { resolve({ status: this.code, body: b }) } }
    void handler({ method, query, body, headers: uid ? { authorization: `Bearer tok_${uid}` } : {} }, res)
})
const get = (c, who) => run('GET', { query: { c, ...(who ? { who } : {}) } })
const post = (body, uid) => run('POST', { body, uid })
const link = async (ask = true) => (await post({ action: 'open', tripId: 't1', ask }, 'amy')).body.code
const round = () => store.get('trips/t1/votes/round')

beforeEach(() => {
    store.clear()
    limited = false
    store.set('trips/t1', { title: '九州', ownerId: 'amy', memberIds: ['amy', 'ben'], members: { amy: { name: 'Amy', travelerId: 'a' }, ben: { name: 'Ben', canEdit: false, payments: ['SECRET'] } }, travelers: ['a', 'k', 'm'], travelerNames: { a: '小美', k: '阿凱', m: '阿德' }, settings: { budget: 'SECRET' } })
    store.set('trips/t1/days/d0', { _i: 0, events: [{ title: '由布院', notes: 'SECRET' }] })
    store.set('trips/t1/guides/g1', { _key: '糸島', _o: 1, id: 'g1', highlights: ['夫婦岩'], user_notes: 'SECRET', by: '小美' })
    store.set('trips/t1/guides/g2', { _key: '柳川', _o: 0, id: 'g2', location: { name: '福岡' } })
    store.set('trips/t1/guides/g3', { _key: '由布院', _o: 2, id: 'g3' })
    store.set('trips/t1/guides/g4', { _key: '太宰府', _o: 3, id: 'g4', status: 'visited' })
})

describe('投票連結', () => {
    it('只給還要投的地方和名字；備註、筆記、帳號代號都不給', async () => {
        const c = await link(), { status, body } = await get(c)
        expect(status).toBe(200)
        expect(body).toMatchObject({ title: '九州', by: '小美', days: 1 })
        expect(body.places.map(p => p.name)).toEqual(['柳川', '糸島'])
        expect(body.people.map(p => [p.name, p.left])).toEqual([['小美', 2], ['Ben', 2], ['阿凱', 2], ['阿德', 2]])
        const text = JSON.stringify(body)
        for (const bad of ['SECRET', 'amy', 'ben"', c.split('.')[1]]) expect(text).not.toContain(bad)
    })
    it('不登入選名字就能投，只改送來的；選了名字才看得到票和誰想去', async () => {
        const c = await link(), kai = (await get(c)).body.people[2].id, de = (await get(c)).body.people[3].id
        expect((await post({ action: 'vote', c, who: kai, picks: { g1: 'must', g2: 'no' } })).status).toBe(200)
        await post({ action: 'vote', c, who: kai, picks: { g2: 'ok' } })
        expect((await get(c, kai)).body).toMatchObject({ picks: { g1: 'must', g2: 'ok' }, wants: {} })
        expect((await get(c, de)).body.wants).toEqual({ g1: ['阿凱'] })
        expect((await get(c)).body).not.toHaveProperty('picks')
        const saved = [...store].filter(([k]) => k.includes('/guest_'))
        expect(saved).toHaveLength(1)
        expect(saved[0][1]).toMatchObject({ tid: 'k', name: '阿凱', picks: { g1: 'must', g2: 'ok' } })
    })
    it('有帳號的人從連結投，存在他自己那份，欄位剛好符合規則', async () => {
        store.set('trips/t1/votes/ben', { picks: { g1: 'love' }, updatedAt: 'x' })
        const c = await link(), ben = (await get(c)).body.people[1].id
        await post({ action: 'vote', c, who: ben, picks: { g2: 'no' } })
        expect(Object.keys(store.get('trips/t1/votes/ben')).sort()).toEqual(['picks', 'updatedAt'])
        expect(store.get('trips/t1/votes/ben').picks).toEqual({ g1: 'love', g2: 'no' })
    })
    it('名單上沒有的人打名字；打的跟名單一樣就算那個人', async () => {
        const c = await link()
        await post({ action: 'vote', c, name: '阿凱', picks: { g1: 'no' } })
        await post({ action: 'vote', c, name: '表妹', picks: { g1: 'love' } })
        expect((await get(c)).body.people.map(p => [p.name, p.left])).toEqual([['小美', 2], ['Ben', 2], ['阿凱', 1], ['阿德', 2], ['表妹', 1]])
    })
    it('加地點：大家都看得到是誰提的，同名的不收', async () => {
        const c = await link(), kai = (await get(c)).body.people[2].id
        const r = await post({ action: 'add', c, who: kai, place: ' 河內藤園\n' })
        expect(r.body.name).toBe('河內藤園')
        expect((await get(c)).body.places.at(-1)).toMatchObject({ id: r.body.id, name: '河內藤園', by: '阿凱' })
        expect((await post({ action: 'add', c, who: kai, place: '河內藤園' })).status).toBe(409)
        expect((await post({ action: 'add', c, who: kai, place: '糸島' })).status).toBe(409)
        // 收進攻略之後不會出現兩次
        store.set('trips/t1/guides/n', { _key: '河內藤園', _o: 9, id: r.body.id })
        expect((await get(c)).body.places.filter(p => p.name === '河內藤園')).toHaveLength(1)
        expect((await post({ action: 'took', tripId: 't1', id: r.body.id }, 'amy')).status).toBe(200)
        expect([...store.keys()].some(k => k.includes('/add_'))).toBe(false)
    })
    it.each([
        ['作廢', async () => { await post({ action: 'close', tripId: 't1' }, 'amy') }],
        ['過期', () => { round().expiresAt = Date.now() - 1 }],
        ['封存', () => { store.get('trips/t1').archivedAt = 'x' }],
        ['進回收桶', () => { store.get('trips/t1').trashed = { at: 'x' } }],
    ])('%s就不能看也不能投', async (_n, act) => {
        const c = await link()
        await act()
        expect((await get(c)).status).toBe(404)
        expect((await post({ action: 'vote', c, name: '路人', picks: { g1: 'love' } })).status).toBe(404)
    })
    it('亂猜的碼、亂送的票都不收', async () => {
        const c = await link()
        for (const x of ['', 't1', 't1.', `t1.${'a'.repeat(24)}`, `${c}.x`, '../t1.abc']) expect((await get(x)).status).toBe(404)
        for (const picks of [undefined, {}, { g1: 'yes' }, { 'a/b': 'love' }]) expect((await post({ action: 'vote', c, name: '阿凱', picks })).status).toBe(400)
        expect((await post({ action: 'vote', c, picks: { g1: 'love' } })).status).toBe(400)
        expect((await post({ action: 'toString', c })).status).toBe(400)
        limited = true
        expect((await get(c)).status).toBe(429)
    })
    it('同一個連結重複用，作廢後會換新的碼；只看不算開始', async () => {
        const a = await link(false)
        expect(round().at).toBeUndefined()
        expect(await link()).toBe(a)
        expect(round()).toMatchObject({ by: 'amy', last: { t: 'ask', by: 'amy' } })
        await post({ action: 'close', tripId: 't1' }, 'amy')
        expect(round().code).toBeUndefined()
        expect(await link()).not.toBe(a)
        expect((await get(a)).status).toBe(404)
    })
})

describe('要登入的', () => {
    it('沒登入、不是成員、只能看的都不能開連結或決定', async () => {
        for (const action of ['open', 'close', 'round', 'took']) {
            expect((await post({ action, tripId: 't1' })).status).toBe(401)
            expect((await post({ action, tripId: 't1' }, 'eve')).status).toBe(403)
            expect((await post({ action, tripId: 't1' }, 'ben')).status).toBe(403)
        }
        expect((await post({ action: 'suggest', tripId: 't1', place: 'x' }, 'eve')).status).toBe(403)
        expect((await post({ action: 'suggest', tripId: 't1', place: '別府' }, 'ben')).body.name).toBe('別府')
    })
    it('決定之後：不去的不再請人投，連結還看得到去哪', async () => {
        const c = await link()
        await post({ action: 'round', tripId: 't1', done: [{ id: 'g1', name: '糸島', date: '1/5', evil: 1 }], closed: ['g2'], last: { t: 'done' } }, 'amy')
        expect(round().done).toEqual([{ id: 'g1', name: '糸島', date: '1/5' }])
        const { body } = await get(c)
        expect(body.places.map(p => p.id)).toEqual(['g1'])
        expect(body.done).toEqual([{ name: '糸島', date: '1/5' }])
    })
})
