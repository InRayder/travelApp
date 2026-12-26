import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// 記憶體裡的簡易 Firestore：只實作 lineHandler 用到的部分
const store = new Map()
const ref = (path) => ({
    id: path.split('/').pop(), path,
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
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
    runTransaction: (fn) => fn({ get: r => r.get(), set: (r, d) => { store.set(r.path, { ...d }) }, delete: r => { store.delete(r.path) } }),
}
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (t === 'bad') throw new Error('x'); return { uid: t, name: `帳號${t}`, email: `${t}@example.com` } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))

const { default: handler, KEEP_DAYS, MAX_ITEMS } = await import('../lineHandler.js')

const SECRET = 'channel-secret'
/** 回給 LINE 的訊息 */
let replies = []
let fileStatus = 200
const sign = (raw, secret = SECRET) => createHmac('sha256', secret).update(raw).digest('base64')
const hook = (body, headers) => {
    const raw = JSON.stringify(body)
    return handler(new Request('https://app.test/api/line', { method: 'POST', body: raw, headers: headers || { 'x-line-signature': sign(raw) } }))
}
let n = 0
const send = async (userId, message, more = {}) => {
    replies = []
    const res = await hook({ events: [{ type: 'message', replyToken: 'r', source: { type: 'user', userId }, message: { id: String(++n), ...message }, ...more }] })
    expect(res.status).toBe(200)
    return replies[0]
}
const type = (userId, text) => send(userId, { type: 'text', text })
const api = async (action, uid, body = {}) => {
    const res = await handler(new Request(`https://app.test/api/line?action=${action}`, { method: 'POST', body: JSON.stringify(body), headers: uid ? { authorization: `Bearer ${uid}` } : {} }))
    return { status: res.status, body: res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text() }
}
const link = async (uid, userId) => type(userId, `連接 ${(await api('code', uid)).body.code}`)

beforeEach(() => {
    store.clear()
    limited = false
    fileStatus = 200
    vi.useFakeTimers({ now: Date.parse('2027-01-04T09:30:00+09:00'), toFake: ['Date'] })
    vi.stubEnv('LINE_CHANNEL_SECRET', SECRET)
    vi.stubEnv('LINE_CHANNEL_ACCESS_TOKEN', 'token')
    vi.stubGlobal('fetch', async (url, init) => {
        expect(init.headers.Authorization).toBe('Bearer token')
        if (url.endsWith('/message/reply')) { replies.push(...JSON.parse(init.body).messages); return Response.json({}) }
        if (url.endsWith('/info')) return Response.json({ basicId: '@api' })
        if (url.includes('/profile/')) return Response.json({ displayName: '小美' })
        if (url.startsWith('https://api-data.line.me/')) return new Response('PDFDATA', { status: fileStatus })
        throw new Error(`沒預期的網址 ${url}`)
    })
    store.set('trips/t1', { title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp' } }, memberIds: ['amy'] })
    store.set('trips/t1/days/d0', { _i: 0, events: [
        { title: '早餐', time: '08:00', category: 'food' },
        { title: '門司港', location: '北九州市', time: '10:00', category: 'fun', cost: 777, notes: '備註X', booking: { code: 'CODE9' } },
        { title: '小倉飯店', time: '18:00', category: 'stay', stayInfo: { startDate: '2027-01-04', endDate: '2027-01-06', notes: '密碼77' } },
    ] })
    store.set('trips/t1/days/d1', { _i: 1, events: [{ title: '太宰府', time: '09:00', category: 'fun' }] })
})

describe('LINE 傳來的訊息', () => {
    it('簽章不對、沒簽章都拒絕；Verify 的空事件回 200', async () => {
        expect((await hook({ events: [] })).status).toBe(200)
        expect((await hook({ events: [] }, {})).status).toBe(401)
        expect((await hook({ events: [] }, { 'x-line-signature': sign('{"events":[]}', 'other') })).status).toBe(401)
        expect((await hook({ events: [] }, { 'x-line-signature': 'AAAA' })).status).toBe(401)
    })

    it('沒連接的人問不到任何行程，檔案也不收', async () => {
        for (const m of [{ type: 'text', text: '今天' }, { type: 'text', text: '下一站' }, { type: 'file', fileName: 'a.pdf' }]) {
            const r = await send('Uevil', m)
            expect(JSON.stringify(r)).not.toMatch(/九州|門司港/)
            expect(r.text).toContain('連接 LINE')
        }
        expect([...store.keys()].some(k => k.startsWith('lineInbox/'))).toBe(false)
    })

    it('連接後答得出今天、下一站、住哪；確認碼、花費、備註不會出去', async () => {
        const hi = await link('amy', 'U1')
        expect(hi.text).toContain('帳號amy')
        expect(hi.text).not.toContain('@example.com')
        const today = JSON.stringify(await type('U1', '今天'))
        expect(today).toMatch(/Day 1.*早餐.*門司港.*小倉飯店/)
        const next = JSON.stringify(await type('U1', '下一站呢？'))
        expect(next).toContain('門司港')
        expect(next).not.toContain('早餐')
        const stay = JSON.stringify(await type('U1', '住哪'))
        expect(stay).toContain('小倉飯店')
        expect(today + next + stay).not.toMatch(/777|備註X|CODE9|密碼77/)
        expect(JSON.stringify([...store])).not.toContain('"U1"')
    })

    it('退出行程後馬上問不到', async () => {
        await link('amy', 'U1')
        store.set('trips/t1', { ...store.get('trips/t1'), memberIds: ['ben'] })
        expect((await type('U1', '今天')).text).toContain('還沒有填好日期的行程')
    })

    it('換行程：選了就看那一趟，換回自動、退出或結束後自己挑', async () => {
        store.set('trips/t2', { title: '首爾', startDate: '2027-02-01', settings: { destination: { id: 'kr' } }, memberIds: ['amy'] })
        store.set('trips/t2/days/d0', { _i: 0, events: [{ title: '明洞', time: '10:00' }] })
        store.set('trips/t9', { title: '別人的', startDate: '2027-01-04', memberIds: ['ben'] })
        store.set('trips/t9/days/d0', { _i: 0, events: [] })
        const pick = (data) => { replies = []; return hook({ events: [{ type: 'postback', replyToken: 'r', source: { type: 'user', userId: 'U1' }, postback: { data } }] }).then(() => replies[0]) }
        expect((await pick('trip=t2')).text).toContain('還沒連到')
        await link('amy', 'U1')
        const menu = JSON.stringify(await type('U1', '換行程'))
        expect(menu).toMatch(/1\/4 九州.*2\/1 首爾.*✓ 自動/)
        expect(menu).not.toContain('別人的')
        expect((await pick('trip=t9')).text).toContain('不在裡面')
        expect((await pick('trip=t2')).text).toContain('首爾')
        expect(JSON.stringify(await type('U1', '今天'))).toContain('明洞')
        expect(JSON.stringify(await type('U1', '換行程'))).toContain('✓ 2/1 首爾')
        await pick('trip=')
        expect(JSON.stringify(await type('U1', '今天'))).toContain('門司港')
        await pick('trip=t2')
        store.set('trips/t2', { ...store.get('trips/t2'), memberIds: ['ben'] })
        expect(JSON.stringify(await type('U1', '今天'))).toContain('門司港')
    })

    it('代碼只能用一次、10 分鐘過期、換新的舊的就失效', async () => {
        const first = (await api('code', 'amy')).body.code
        const second = (await api('code', 'amy')).body.code
        expect(JSON.stringify([...store])).not.toContain(second.replace('-', ''))
        expect((await type('U1', first)).text).toContain('不對')
        expect((await type('U1', second.toLowerCase())).text).toContain('連好了')
        expect((await type('U2', second)).text).toContain('不對')
        const late = (await api('code', 'amy')).body.code
        vi.setSystemTime(Date.now() + 10 * 60_000 + 1)
        expect((await type('U3', late)).text).toContain('過期')
    })

    it('LINE 已經連著別的帳號時，不會被一個代碼換掉', async () => {
        await link('amy', 'U1')
        expect((await link('mallory', 'U1')).text).toContain('已經連著另一個')
        expect(JSON.stringify(await type('U1', '今天'))).toContain('九州')
    })

    it('換一個 LINE 連接，舊的就失效', async () => {
        await link('amy', 'U1')
        await link('amy', 'U2')
        expect((await type('U1', '今天')).text).toContain('還沒連到')
        expect((await api('status', 'amy')).body.link.name).toBe('小美')
    })

    it('傳「中斷」或封鎖，連結和傳來的東西都清掉', async () => {
        for (const stop of [() => type('U1', '中斷'), () => hook({ events: [{ type: 'unfollow', source: { type: 'user', userId: 'U1' } }] })]) {
            await link('amy', 'U1')
            await send('U1', { type: 'image' })
            await stop()
            expect((await api('status', 'amy')).body).toMatchObject({ link: null, items: [] })
        }
    })

    it('群組裡不回答', async () => {
        await link('amy', 'U1')
        expect(await send('U1', { type: 'text', text: '今天' }, { source: { type: 'group', groupId: 'G', userId: 'U1' } })).toBeUndefined()
    })

    it('超過每日上限就停', async () => {
        await link('amy', 'U1')
        limited = true
        expect((await type('U1', '今天')).text).toContain('太多次')
    })
})

describe('傳給阿琵的東西', () => {
    beforeEach(() => link('amy', 'U1'))

    it('PDF、圖片、連結記到待確認；LINE 重送不會多一筆', async () => {
        const r = await send('U1', { id: '900', type: 'file', fileName: '機票.pdf', fileSize: 1000 })
        expect(r.altText).toContain('機票.pdf')
        expect(r.template.actions[0].uri).toBe('https://app.test/share?openExternalBrowser=1')
        await send('U1', { id: '900', type: 'file', fileName: '機票.pdf', fileSize: 1000 })
        await type('U1', '這間好吃 https://example.com/a?b=1')
        const { items } = (await api('status', 'amy')).body
        expect(items).toHaveLength(2)
        expect(items.find(i => i.kind === 'link')).toMatchObject({ url: 'https://example.com/a?b=1', text: '這間好吃', seen: false })
        expect(items[0].uid).toBeUndefined()
    })

    it('不認得的檔案、太大的不收', async () => {
        expect((await send('U1', { type: 'file', fileName: 'a.exe', fileSize: 1 })).text).toContain('只收')
        expect((await send('U1', { type: 'file', fileName: 'a.pdf', fileSize: 20e6 })).text).toContain('太大')
    })

    it('一次傳三張圖只回一次', async () => {
        const got = []
        for (const index of [1, 2, 3]) got.push(await send('U1', { type: 'image', imageSet: { id: 's', index, total: 3 } }))
        expect(got.filter(Boolean)).toHaveLength(1)
        expect((await api('status', 'amy')).body.items).toHaveLength(3)
    })

    it('只有本人拿得到檔案、刪得掉', async () => {
        await send('U1', { id: '901', type: 'file', fileName: 'a.pdf' })
        for (const action of ['file', 'seen', 'remove']) expect((await api(action, 'ben', { id: '901' })).status).toBe(404)
        expect(await api('file', 'amy', { id: '901' })).toEqual({ status: 200, body: 'PDFDATA' })
        await api('seen', 'amy', { id: '901' })
        expect((await api('status', 'amy')).body.items[0].seen).toBe(true)
        fileStatus = 404
        expect((await api('file', 'amy', { id: '901' })).body.message).toContain('再傳一次')
        await api('remove', 'amy', { id: '901' })
        expect((await api('status', 'amy')).body.items).toEqual([])
    })

    it('滿了會說；放太久的自動清掉', async () => {
        for (let i = 0; i < MAX_ITEMS; i++) await send('U1', { type: 'image' })
        expect((await send('U1', { type: 'image' })).text).toContain('等你看')
        vi.setSystemTime(Date.now() + (KEEP_DAYS + 1) * 86400_000)
        expect((await api('status', 'amy')).body.items).toEqual([])
        await send('U1', { type: 'image' })
        expect([...store.keys()].filter(k => k.startsWith('lineInbox/'))).toHaveLength(1)
    })
})

describe('App 來問的', () => {
    it('沒登入不行；亂填的動作 404', async () => {
        expect((await api('status', '')).status).toBe(401)
        expect((await api('status', 'bad')).status).toBe(401)
        expect((await api('nope', 'amy')).status).toBe(404)
        expect((await api('file', 'amy', { id: '../trips/t1' })).status).toBe(400)
    })

    it('沒設定金鑰：不顯示入口，但還是能中斷', async () => {
        await link('amy', 'U1')
        vi.stubEnv('LINE_CHANNEL_SECRET', '')
        expect((await api('status', 'amy')).body).toEqual({ ready: false, link: null, items: [] })
        expect((await api('code', 'amy')).status).toBe(503)
        expect((await hook({ events: [] })).status).toBe(503)
        expect((await api('unlink', 'amy')).status).toBe(200)
        expect([...store.keys()].some(k => k.startsWith('line'))).toBe(false)
    })
})
