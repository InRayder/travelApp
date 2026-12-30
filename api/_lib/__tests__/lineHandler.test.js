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
        store.set(path, Object.fromEntries(Object.entries({ ...store.get(path), ...d }).filter(([, v]) => v !== GONE)))
    },
    delete: async () => { store.delete(path) },
})
const db = {
    doc: ref,
    collection: (col) => {
        const list = (ok = () => true) => ({
            get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes('/') && ok(store.get(p))).map(p => ({ id: ref(p).id, ref: ref(p), data: () => store.get(p) })) }),
        })
        return { ...list(), where: (f, op, v) => list(d => op === 'array-contains' ? (d[f] || []).includes(v) : op === 'in' ? v.includes(d[f]) : d[f] === v) }
    },
    runTransaction: (fn) => fn({ get: r => r.get(), set: (r, d) => { store.set(r.path, { ...d }) }, delete: r => { store.delete(r.path) } }),
}
const GONE = Symbol('delete')
vi.mock('firebase-admin/firestore', () => ({ FieldValue: { delete: () => GONE, increment: n => n } }))
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (t === 'bad') throw new Error('x'); return { uid: t, name: `帳號${t}`, email: `${t}@example.com` } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))

const pushed = []
vi.mock('../pushHandler.js', () => ({ pushSender: () => () => 1 }))
vi.mock('../pushActivity.js', async (real) => ({ ...await real(), notifyActivity: async (_, what) => { pushed.push(what) } }))

const { default: handler, KEEP_DAYS, MAX_ITEMS } = await import('../lineHandler.js')

const SECRET = 'channel-secret'
/** 回給 LINE 的訊息 */
let replies = []
let fileStatus = 200
let loading = []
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
    loading = []
    pushed.length = 0
    vi.useFakeTimers({ now: Date.parse('2027-01-04T09:30:00+09:00'), toFake: ['Date'] })
    vi.stubEnv('LINE_CHANNEL_SECRET', SECRET)
    vi.stubEnv('LINE_CHANNEL_ACCESS_TOKEN', 'token')
    vi.stubGlobal('fetch', async (url, init) => {
        expect(init.headers.Authorization).toBe('Bearer token')
        if (url.endsWith('/message/reply')) { replies.push(...JSON.parse(init.body).messages); return Response.json({}) }
        if (url.endsWith('/chat/loading/start')) { loading.push(JSON.parse(init.body)); return Response.json({}, { status: 202 }) }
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

    it('一對一先顯示讀取動畫；群組、收檔案不顯示', async () => {
        await type('U1', '今天')
        expect(loading).toEqual([{ chatId: 'U1', loadingSeconds: 10 }])
        await send('U1', { type: 'image' })
        await send('U1', { type: 'text', text: '阿琵 今天' }, { source: { type: 'group', groupId: 'G', userId: 'U1' } })
        expect(loading).toHaveLength(1)
    })

    it('退出行程後馬上問不到', async () => {
        await link('amy', 'U1')
        store.set('trips/t1', { ...store.get('trips/t1'), memberIds: ['ben'] })
        expect((await type('U1', '今天')).text).toContain('還沒有填好日期的行程')
    })

    it('擁有者把行程丟進回收桶後問不到', async () => {
        await link('amy', 'U1')
        store.set('trips/t1', { ...store.get('trips/t1'), ownerId: 'amy', trashed: { at: 'x', memberIds: ['amy'] } })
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
        expect(menu).toContain('{"type":"message","label":"給 LINE 群組看","text":"群組"}')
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

    it('超過每日上限就停', async () => {
        await link('amy', 'U1')
        limited = true
        expect((await type('U1', '今天')).text).toContain('太多次')
    })
})

describe('在 LINE 記帳', () => {
    const tap = (data, userId = 'U1') => { replies = []; return hook({ events: [{ type: 'postback', replyToken: 'r', source: { type: 'user', userId }, postback: { data } }] }).then(() => replies[0]) }
    const datas = (r) => [...JSON.stringify(r).matchAll(/"data":"((?:save|show):.*?\])"/g)].map(m => JSON.parse(`"${m[1]}"`))
    const spent = () => [...store.keys()].filter(k => k.includes('/expenses/')).map(k => store.get(k))
    const setup = (more = {}) => store.set('trips/t1', {
        ...store.get('trips/t1'), ownerId: 'amy', memberIds: ['amy'], settlement: null, travelers: ['ta', 'tb'], travelerNames: { ta: '小美', tb: '阿本' },
        settings: { currency: 'JPY', destination: { id: 'jp' } }, currencies: { JPY: { symbol: '¥', rate: 1 }, TWD: { symbol: 'NT$', rate: 0.2 } },
        members: { amy: { role: 'owner', name: 'Amy', travelerId: 'ta' } }, ...more,
    })
    beforeEach(async () => { setup(); await link('amy', 'U1') })

    it('先給確認卡片、不寫；按了才記一筆，按兩次也只有一筆', async () => {
        const r = await type('U1', '拉麵 1200')
        expect(JSON.stringify(r)).toMatch(/¥1,200.*美食.*1\/4.*小美.*2 人平分.*還沒記/)
        expect(spent()).toEqual([])
        const [save, , twd] = datas(r)
        expect(save.length).toBeLessThan(300)
        expect((await tap(save)).text).toContain('記好了')
        expect(spent()).toMatchObject([{ title: '拉麵', amount: 1200, currency: 'JPY', category: 'food', date: '1/4', payer: 'ta', splitMethod: 'average', involved: ['ta', 'tb'], createdBy: 'amy' }])
        expect(spent()[0].id).toBe([...store.keys()].find(k => k.includes('/expenses/')).split('/').pop())
        expect((await tap(save)).text).toContain('已經記過')
        expect((await tap(twd)).text).toContain('已經記過')
        expect(spent()).toHaveLength(1)
    })

    it('改幣別只換卡片；復原會刪掉，在 App 改過的不刪', async () => {
        const card = await tap(datas(await type('U1', '1200 藥妝'))[2])
        expect(JSON.stringify(card)).toMatch(/NT\$1,200.*購物/)
        expect(spent()).toEqual([])
        const undoOf = (r) => r.quickReply.items[0].action.data
        const undo = undoOf(await tap(datas(card)[0]))
        expect(spent()[0].currency).toBe('TWD')
        expect((await tap(undo)).text).toContain('復原了')
        expect(spent()).toEqual([])
        const again = undoOf(await tap(datas(card)[0])), key = [...store.keys()].find(k => k.includes('/expenses/'))
        store.set(key, { ...store.get(key), amount: 5, updatedAt: '2027-01-04T05:00:00.000Z' })
        expect((await tap(again)).text).toContain('App 改過')
        expect(spent()).toHaveLength(1)
    })

    it('沒有權限、已經結算、離開行程、沒這個幣別都不記；按的當下重新檢查', async () => {
        const [save] = datas(await type('U1', '拉麵 1200'))
        setup({ settlement: { lockedAt: 'x' } })
        expect((await tap(save)).text).toContain('結算')
        expect((await type('U1', '拉麵 1200')).text).toContain('結算')
        setup({ archivedAt: '2027-02-01T00:00:00.000Z' })
        expect((await tap(save)).text).toContain('已經封存')
        setup({ archivedAt: null, ownerId: 'ben', members: { amy: { canEdit: true } } })
        expect((await tap(save)).text).toContain('不能記帳')
        setup({ ownerId: 'ben', memberIds: ['ben'] })
        expect((await tap(save)).text).toContain('不在這趟')
        setup()
        expect((await type('U1', '泡菜 9000韓元')).text).toContain('KRW')
        expect(spent()).toEqual([])
        setup({ ownerId: 'ben', members: { amy: { canExpense: true, travelerId: 'tb' } } })
        expect((await tap(save)).text).toContain('記好了')
    })

    it('沒連接的人按別人的按鈕沒有用；不能復原別人的', async () => {
        const [save] = datas(await type('U1', '拉麵 1200'))
        expect((await tap(save, 'Uevil')).text).toContain('還沒連到')
        const undo = (await tap(save)).quickReply.items[0].action.data
        setup({ memberIds: ['amy', 'ben'], members: { ben: { canExpense: true } } })
        await link('ben', 'U2')
        expect((await tap(undo, 'U2')).text).toContain('不在了')
        expect(spent()).toHaveLength(1)
    })

    it('認不出是哪位旅伴就讓他選誰付的', async () => {
        setup({ members: { amy: { name: 'Amy' } } })
        const r = await type('U1', '拉麵 1200')
        expect(JSON.stringify(r)).toMatch(/誰付的.*小美.*阿本/)
        expect(r.contents.footer.contents[0].contents).toHaveLength(2)
        await tap(datas(r)[1])
        expect(spent()[0].payer).toBe('tb')
    })

    it('預設名單的「我」就是擁有者；可以換人付', async () => {
        setup({ travelers: ['ta', 'tb', 'tc'], travelerNames: { ta: '我', tb: '旅伴2', tc: '旅伴3' }, members: { amy: { name: 'Amy' } } })
        const r = await type('U1', '拉麵 1200')
        expect(JSON.stringify(r)).not.toContain('旅伴2')
        const pick = await tap(datas(r)[1])
        expect(JSON.stringify(pick)).toMatch(/誰付的.*我.*旅伴2.*旅伴3/)
        expect(spent()).toEqual([])
        await tap(datas(pick)[1])
        expect(spent()[0].payer).toBe('tb')
        // 別的成員問的時候，「我」不是他
        setup({ ownerId: 'ben', travelerNames: { ta: '我', tb: '旅伴2' }, members: { amy: { name: 'Amy', canExpense: true } } })
        expect(JSON.stringify(await type('U1', '咖啡 300'))).toContain('誰付的')
    })

    it('小美付、不含誰：卡片寫清楚，記進去只分給那幾位；名單改過就不記', async () => {
        setup({ travelers: ['ta', 'tb', 'tc'], travelerNames: { ta: '小美', tb: '阿本', tc: '阿凱' } })
        const r = await type('U1', '阿本付 水炊鍋 9600 不含阿凱')
        expect(JSON.stringify(r)).toMatch(/水炊鍋.*¥9,600.*阿本.*小美、阿本，每人 ¥4,800/)
        const [save, pick] = datas(r)
        expect(save.length).toBeLessThan(300)
        // 換人付之後，分給誰還在
        const [byMe] = datas(await tap(pick))
        setup({ travelers: ['tc', 'ta', 'tb'], travelerNames: { ta: '小美', tb: '阿本', tc: '阿凱' } })
        expect((await tap(save)).text).toContain('名單改過')
        setup({ travelers: ['ta', 'tb', 'tc'], travelerNames: { ta: '小美', tb: '阿本', tc: '阿凱' } })
        expect((await tap(save)).text).toContain('阿本付，小美、阿本分')
        expect(spent()).toMatchObject([{ payer: 'tb', involved: ['ta', 'tb'], splitMethod: 'average' }])
        expect((await tap(byMe)).text).toContain('已經記過')
        expect((await type('U1', '鍋 900 小華付')).text).toContain('找不到「小華」')
    })

    it('今天花多少：換算、算我的份、還款不算；別人看不到', async () => {
        const e = (id, more) => store.set(`trips/t1/expenses/${id}`, { id, title: id, amount: 1000, currency: 'JPY', date: '1/4', payer: 'tb', splitMethod: 'average', involved: ['ta', 'tb'], ...more })
        e('烏龍麵'); e('計程車', { amount: 200, currency: 'TWD' }); e('阿本的', { involved: ['tb'] }); e('還款', { kind: 'settlement', amount: 99999 }); e('昨晚', { date: '1/5', amount: 500 })
        const today = JSON.stringify(await type('U1', '今天花多少'))
        expect(today).toMatch(/今天 ¥3,000.*你的份 ¥1,000.*NT\$200/)
        expect(today).not.toMatch(/還款|昨晚/)
        expect(JSON.stringify(await type('U1', '總共花多少'))).toMatch(/整趟 ¥3,500.*你的份 ¥1,250.*一共 4 筆/)
        expect((await type('U1', '昨天花多少')).text).toContain('不在')
    })

    const undoData = (r) => r.quickReply.items[0].action.data
    it('日記：寫進今天、接在後面、可以復原；App 寫的照片和心情不動', async () => {
        const key = 'trips/t1/diary/2027-01-04_amy'
        const first = await type('U1', '日記 門司港風好大，明天 17:30 大廳集合')
        expect(first.text).toContain('寫進 1/4 的日記')
        expect(store.get(key)).toEqual({ date: '2027-01-04', uid: 'amy', name: '小美', text: '門司港風好大，明天 17:30 大廳集合', mood: '', ratings: {}, photos: [], updatedAt: '2027-01-04T00:30:00.000Z' })
        expect(pushed).toEqual([{ tripId: 't1', uid: 'amy', kind: 'diary', id: '2027-01-04_amy' }])
        await tap(undoData(first))
        expect(store.has(key)).toBe(false)

        store.set(key, { date: '2027-01-04', uid: 'amy', name: '小美', text: '早上', mood: 'good', ratings: { x: 'up' }, photos: [{ url: 'p' }], updatedAt: 'x' })
        const more = await type('U1', '日記：下午也很好')
        expect(store.get(key)).toMatchObject({ text: '早上\n下午也很好', mood: 'good', photos: [{ url: 'p' }] })
        expect(pushed).toHaveLength(1)
        expect((await type('U1', `日記 ${'好'.repeat(195)}`)).text).toContain('沒有寫進去')
        await tap(undoData(more))
        expect(store.get(key).text).toBe('早上')
        const again = await type('U1', '日記 晚上')
        store.set(key, { ...store.get(key), updatedAt: 'y' })
        expect((await tap(undoData(again))).text).toContain('改過')
        // 半夜寫的算前一天；出發前不寫
        vi.setSystemTime(Date.parse('2027-01-05T01:00:00+09:00'))
        expect((await type('U1', '日記 睡不著')).text).toContain('1/4')
        vi.setSystemTime(Date.parse('2027-01-02T12:00:00+09:00'))
        expect((await type('U1', '日記 收行李')).text).toContain('還沒出發')
        expect((await type('U1', '日記')).text).toContain('這樣寫')
    })

    it('清單分成兩份的人：要買的放進自己的那一份，行程裡的不動；沒有編輯權限也可以', async () => {
        setup({ ownerId: 'ben', members: { amy: { canExpense: true } } })
        store.set('trips/t1/checklists/shop', { id: 'shop', name: '購物清單', items: [{ id: 'x', text: '旅伴的', checked: false }], _o: 0 })
        const mine = { v: 1, lists: [{ id: 'pre-trip', name: '行前準備', items: [] }], handled: ['sim'], seeds: ['shop'], updatedAt: '' }
        store.set('users/amy/lists/t1', mine)
        const r = await type('U1', '買 合利他命')
        const doc = () => store.get('users/amy/lists/t1')
        expect(doc()).toMatchObject({ handled: ['sim'], seeds: ['shop'], lists: [{ id: 'pre-trip' }, { name: '購物清單', mine: true, items: [{ text: '合利他命', checked: false }] }] })
        await type('U1', '買 眼藥水')
        expect(doc().lists).toHaveLength(2)
        const all = JSON.stringify(await type('U1', '要買什麼'))
        expect(all).toMatch(/還有 2 樣沒買.*合利他命.*眼藥水/)
        expect(all).not.toContain('旅伴的')
        expect((await tap(undoData(r))).text).toContain('合利他命')
        expect(doc().lists[1].items.map(i => i.text)).toEqual(['眼藥水'])
        expect(store.get('trips/t1/checklists/shop').items).toHaveLength(1)
        setup({ archivedAt: 'x' })
        expect((await type('U1', '買 襪子')).text).toContain('封存')
    })

    it('要買的：加進購物清單、不重複、重送不多加、可以復原；不能編輯的不行', async () => {
        store.set('trips/t1/checklists/c0', { id: 'c0', name: '證件', items: [], _o: 0 })
        const r = await type('U1', '買 合利他命、明太子，合利他命')
        expect(JSON.stringify(r)).toMatch(/加了 2 樣.*合利他命.*明太子/)
        const key = [...store.keys()].find(k => k.includes('/checklists/line-'))
        expect(store.get(key)).toMatchObject({ name: '購物清單', _o: 1, updatedBy: 'amy', items: [{ text: '合利他命', checked: false }, { text: '明太子', checked: false }] })
        expect(store.get(key).id).toBe(key.split('/').pop())
        expect((await type('U1', '買 明太子')).text).toContain('已經在清單')
        const two = await type('U1', '買 眼藥水')
        expect(JSON.stringify(two)).toContain('之前還有 2 樣沒買')
        expect(JSON.stringify(await type('U1', '要買什麼'))).toMatch(/還有 3 樣沒買.*合利他命.*明太子.*眼藥水/)
        expect((await tap(undoData(two))).text).toContain('眼藥水')
        expect(store.get(key).items).toHaveLength(2)
        // 有寫價錢的是記帳
        expect(JSON.stringify(await type('U1', '買 明太子 1200'))).toContain('還沒記')
        setup({ ownerId: 'ben', members: { amy: { canExpense: true } } })
        expect((await type('U1', '買 襪子')).text).toContain('不能改清單')
        expect((await tap(undoData(r))).text).toContain('不能改清單')
        setup({ archivedAt: 'x' })
        expect((await type('U1', '買 襪子')).text).toContain('封存')
        setup({ memberIds: ['ben'], ownerId: 'ben' })
        expect((await tap(undoData(r))).text).toContain('不在這趟')
    })

    it('打「記帳」教怎麼打；問行程照舊', async () => {
        expect((await type('U1', '記帳')).text).toContain('拉麵 1200')
        expect(JSON.stringify(await type('U1', '今天'))).toContain('門司港')
    })
})

describe('LINE 群組', () => {
    it('集合、抽籤：群組問得到，按鈕帶名字；備註和花費不會出去', async () => {
        await bind()
        expect((await said('Ux', '阿琵 集合')).text).toContain('現在沒有約集合')
        store.set('trips/t1/meet/_main', { v: 1, id: 'm1', place: '一樓鋼彈前面', at: Date.parse('2027-01-04T10:00:00+09:00'), tz: 'Asia/Tokyo', by: 'amy', off: false })
        store.set('trips/t1/meet/amy', { v: 1, meet: 'm1', s: 'here', min: 0 })
        store.set('trips/t1/meet/ben', { v: 1, meet: '上一次', s: 'here', min: 0 })
        const m = JSON.stringify(await said('Ux', '阿琵 在哪集合'))
        for (const x of ['10:00 集合', '一樓鋼彈前面', '還有 30 分鐘', '小美：到了', '阿本：還沒回']) expect(m).toContain(x)
        store.set('trips/t1/meet/_main', { ...store.get('trips/t1/meet/_main'), off: true })
        expect((await said('Ux', '阿琵 集合')).text).toContain('現在沒有約集合')

        expect((await said('Ux', '阿琵 抽晚餐')).text).toContain('籤筒裡沒有吃的')
        store.set('trips/t1/guides/g1', { _key: '一蘭拉麵', id: 'g1', icon: 'fa-solid fa-bowl-food', status: 'want_to_go', user_notes: '備註X', location: { name: '博多' } })
        const lot = JSON.stringify(await said('Ux', '阿琵 抽晚餐'))
        for (const x of ['一蘭拉麵', '博多', '"label":"再抽一次","text":"阿琵 抽吃的"']) expect(lot).toContain(x)
        expect(lot).not.toContain('備註X')
        expect(JSON.stringify(await said('Ux', '阿琵 抽吃的'))).toContain('一蘭拉麵')
        expect((await said('Ux', '阿琵 抽咖啡')).text).toContain('籤筒裡沒有咖啡甜點')
        expect(JSON.stringify(await type('U1', '抽籤'))).toContain('"text":"抽吃的"')
    })

    const G = { type: 'group', groupId: 'G' }
    const said = (userId, text, more = {}, source = G) => send(userId, { type: 'text', text, ...more }, { source: { ...source, ...(userId ? { userId } : {}) } })
    const event = async (ev) => { replies = []; await hook({ events: [{ replyToken: 'r', ...ev }] }); return replies[0] }
    /** 群組裡按按鈕：LINE 不保證帶 userId，一律不帶 */
    const tapG = (data, source = G) => event({ type: 'postback', source, postback: { data } })
    const pick = (data, userId = 'U1') => event({ type: 'postback', source: { type: 'user', userId }, postback: { data } })
    const words = (r) => decodeURIComponent(r.contents.footer.contents[0].action.uri.split('text=')[1])
    const datas = (r) => [...JSON.stringify(r).matchAll(/"data":("(?:[^"\\]|\\.)*")/g)].map(m => JSON.parse(m[1])).filter(d => /^g(save|show|undo):/.test(d))
    const spent = () => [...store.keys()].filter(k => k.includes('/expenses/')).map(k => store.get(k))
    const has = (col) => [...store.keys()].some(k => k.startsWith(`${col}/`))
    const setTrip = (more) => store.set('trips/t1', { ...store.get('trips/t1'), ...more })
    const bind = async () => said('U1', words(await pick('group=t1')))
    beforeEach(async () => {
        setTrip({
            ownerId: 'amy', settlement: null, travelers: ['ta', 'tb'], travelerNames: { ta: '小美', tb: '阿本' }, memberIds: ['amy', 'ben'],
            settings: { currency: 'JPY', destination: { id: 'jp' } }, currencies: { JPY: { symbol: '¥', rate: 1 }, TWD: { symbol: 'NT$', rate: 0.2 } },
            members: { amy: { role: 'owner', travelerId: 'ta' }, ben: { canExpense: true, travelerId: 'tb' } },
        })
        await link('amy', 'U1')
    })

    it('群組約集合：按鈕替他傳一句話，認得出是誰；沒連接、不是成員的不行', async () => {
        await bind()
        const main = () => store.get('trips/t1/meet/_main')
        expect((await said('Ux', '阿琵 17:30 鋼彈前面集合')).text).toContain('要先認得你')
        expect((await said('', '阿琵 17:30 鋼彈前面集合')).text).toContain('看不出是誰')
        await link('zoe', 'U3')
        expect((await said('U3', '阿琵 17:30 鋼彈前面集合')).text).toContain('不在這趟行程')
        expect(main()).toBeUndefined()

        const c = JSON.stringify(await said('U1', '阿琵 17:30 鋼彈前面集合'))
        for (const x of ['17:30 集合', '鋼彈前面', '小美：還沒回', '"text":"阿琵 我到了"', '"text":"阿琵 會晚到"', '時間是當地時間']) expect(c).toContain(x)
        expect(main()).toMatchObject({ v: 1, place: '鋼彈前面', at: Date.parse('2027-01-04T17:30:00+09:00'), tz: 'Asia/Tokyo', by: 'amy', off: false })
        expect(Object.keys(main()).sort()).toEqual(['at', 'by', 'id', 'off', 'place', 'tz', 'v'])
        expect(pushed).toEqual([{ tripId: 't1', uid: 'amy', kind: 'meet' }])

        await link('ben', 'U2')
        const late = JSON.stringify(await said('U2', '阿琵 會晚到'))
        expect(late).toContain('"text":"阿琵 會晚 20 分"')
        expect(JSON.stringify(await said('U2', '阿琵 會晚 20 分'))).toContain('阿本：會晚 20 分')
        expect(store.get('trips/t1/meet/ben')).toEqual({ v: 1, meet: main().id, s: 'late', min: 20 })
        expect(JSON.stringify(await said('U1', '阿琵 我到了'))).toMatch(/小美：到了.*阿本：會晚 20 分/)

        // 只改時間：地點留著，之前回的不算
        const again = JSON.stringify(await said('U1', '阿琵 改 18:00 集合'))
        expect(again).toMatch(/18:00 集合.*鋼彈前面.*小美：還沒回.*阿本：還沒回/)
        expect((await said('U2', '阿琵 取消集合')).text).toContain('原本是 18:00')
        expect(main()).toMatchObject({ off: true, by: 'ben' })
        expect(pushed.map(p => p.kind)).toEqual(['meet', 'meetlate', 'meet', 'meet'])
        expect((await said('U1', '阿琵 我到了')).text).toContain('現在沒有約集合')
        expect(await said('U1', '17:30 鋼彈前面集合')).toBeUndefined()
        setTrip({ archivedAt: '2027-01-04' })
        expect((await said('U1', '阿琵 17:30 大廳集合')).text).toContain('封存')
    })

    it('天氣、回飯店、給司機看：群組問得到，確認碼和備註不會出去；附近只在一對一', async () => {
        await bind()
        store.set('trips/t1/days/d0', { ...store.get('trips/t1/days/d0'), lastTrain: { time: '00:12', line: '機場線', from: '天神', note: '備註X' } })
        const back = JSON.stringify(await said('Ux', '阿琵 回飯店'))
        for (const x of ['小倉飯店', '末班車 00:12', '機場線・天神上車', '還有 14 小時 42 分鐘', '"text":"阿琵 給司機看"']) expect(back).toContain(x)
        expect(JSON.stringify(await said('Ux', '阿琵 給司機看'))).toContain('還沒有當地文字的地址')
        const d0 = store.get('trips/t1/days/d0')
        d0.events[2].local = { name: '小倉ホテル', addr: '福岡県北九州市1-1' }
        const taxi = JSON.stringify(await said('Ux', '阿琵 給司機看'))
        for (const x of ['すみません、ここまでお願いします。', '小倉ホテル', '福岡県北九州市1-1']) expect(taxi).toContain(x)
        expect(back + taxi).not.toMatch(/備註X|密碼77|CODE9/)
        expect((await said('Ux', '阿琵 天氣')).text).toContain('還沒有地圖位置')
        expect((await said('U1', '阿琵 附近')).text).toContain('一對一')
    })

    it('傳位置：只在一對一回，列近的、可以抽，位置不存', async () => {
        const at = (lat, lng) => ({ type: 'location', latitude: lat, longitude: lng, address: '祕密地址' })
        const guide = (k, lat, lng) => store.set(`trips/t1/guides/${k}`, { _key: k, id: k, icon: 'fa-solid fa-mug-hot', status: 'want_to_go', location: { name: '博多', coordinates: [lat, lng] } })
        expect(JSON.stringify(await type('U1', '附近'))).toContain('"action":{"type":"location","label":"傳我的位置"}')
        expect((await send('U1', at(33.5931, 130.4106))).text).toContain('沒有還沒排的')
        guide('近的', 33.5952, 130.4141)
        guide('遠的', 33.2665, 131.369)
        const only = await send('U1', at(33.5931, 130.4106))
        const c = JSON.stringify(only)
        expect(c).toMatch(/離你最近的 1 個.*近的.*約 400 公尺/)
        expect(c).not.toContain('遠的')
        guide('也近', 33.594, 130.411)
        const data = /near:[^"]+/.exec(JSON.stringify(await send('U1', at(33.5931, 130.4106))))[0]
        expect(data).toBe('near:33.593,130.411')
        expect(JSON.stringify(await pick(data))).toMatch(/阿琵抽到：(近的|也近)/)
        expect(JSON.stringify(await send('U1', at(35, 135)))).toContain('3 公里內沒有')
        expect(await send('U1', at(33.5931, 130.4106), { source: { ...G, userId: 'U1' } })).toBeUndefined()
        expect(JSON.stringify([...store])).not.toMatch(/祕密地址|33\.5931/)
    })

    it('花多少、日記、要買的不在群組講', async () => {
        await bind()
        for (const t of ['今天花多少', '日記 好累', '買 襪子', '要買什麼']) expect((await said('U1', `阿琵 ${t}`)).text, t).toContain('一對一')
        expect([...store.keys()].some(k => /diary|checklists/.test(k))).toBe(false)
    })

    it('群組早報：能編輯的人才開得了，誰都能關；開著才存群組編號', async () => {
        await bind()
        const group = () => [...store].find(([k]) => k.startsWith('lineGroups/'))[1]
        expect((await said('U1', '阿琵 開早報')).text).toContain('還沒開通')
        for (const k of ['CRON_SECRET', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY']) vi.stubEnv(k, 'x')
        expect((await said('Ux', '阿琵 開早報')).text).toContain('要先認得你')
        await link('ben', 'U2')
        const main = store.get('trips/t1')
        store.set('trips/t1', { ...main, memberIds: [...new Set([...main.memberIds, 'ben'])], members: { ...main.members, ben: { canEdit: false } } })
        expect((await said('U2', '阿琵 開早報')).text).toContain('要能編輯')
        expect(group().chatId).toBeUndefined()
        expect((await said('U1', '阿琵 開早報')).text).toContain('從 1/5 開始')
        expect(group()).toMatchObject({ morning: true, chatId: 'G', morningSent: '2027-01-04' })
        expect((await said('Ux', '阿琵 早報')).text).toContain('早報開著')
        expect((await api('status', 'amy')).body.groups[0].morning).toBe(true)
        expect((await said('Ux', '阿琵 關早報')).text).toContain('關掉了')
        expect(Object.keys(group())).not.toEqual(expect.arrayContaining(['chatId']))
        expect(group().morning).toBeUndefined()
    })

    it('沒指定行程前什麼都問不到，連指定的人也一樣；沒叫到就不出聲', async () => {
        expect((await event({ type: 'join', source: G })).text).toMatch(/一對一.*群組[\s\S]*之後加進來/)
        const r = await said('U1', '阿琵 今天')
        expect(r.text).toContain('還沒選行程')
        expect(await said('U1', '今天')).toBeUndefined()
        expect(has('lineGroups')).toBe(false)
    })

    it('一對一選行程 → 自己傳到群組 → 沒連接的人也能問，私人的欄位不會出去', async () => {
        expect(JSON.stringify(await type('U1', '群組'))).toContain('group=t1')
        const offer = await pick('group=t1')
        expect(JSON.stringify(offer)).toContain('之後加進來的人也可以')
        expect(words(offer)).toMatch(/^阿琵 看這趟 .{4}-.{4}$/)
        expect((await said('U1', words(offer))).text).toContain('現在看「九州」')
        const all = [await said('Ustranger', '阿琵 今天'), await said('Ustranger', '@Easy Trip 阿琵 住哪', { mention: { mentionees: [{ index: 0, length: 13, type: 'user', isSelf: true }] } }), await said('', '阿琵，下一站')].map(r => JSON.stringify(r))
        expect(all[0]).toContain('門司港')
        expect(all[1]).toContain('小倉飯店')
        expect(all[2]).toContain('門司港')
        expect(all.join()).not.toMatch(/777|備註X|CODE9|密碼77|換行程/)
        expect(all[0]).toContain('"text":"阿琵 今天"')
        expect(JSON.stringify([...store])).not.toContain('"G"')
        // 另一個群組還是問不到
        expect((await said('U1', '阿琵 今天', {}, { type: 'group', groupId: 'H' })).text).toContain('還沒選')
    })

    it('一般聊天、聽不懂的、@ 別人、檔案都不插嘴；特地叫我才給說明', async () => {
        await bind()
        for (const t of ['今天好累', '拉麵 1200', '阿琵好可愛', '我跟阿琵 今天']) expect(await said('U1', t)).toBeUndefined()
        expect(await said('U1', '@小明 今天', { mention: { mentionees: [{ index: 0, length: 3, type: 'user', userId: 'x' }] } })).toBeUndefined()
        expect(await said('U1', '@All 今天', { mention: { mentionees: [{ index: 0, length: 4, type: 'all' }] } })).toBeUndefined()
        expect(await send('U1', { type: 'image' }, { source: { ...G, userId: 'U1' } })).toBeUndefined()
        expect(has('lineInbox')).toBe(false)
        expect((await said('U1', '阿琵')).text).toContain('阿琵 今天')
    })

    it('那句話只有本人能用、只能用一次、會過期，也不能拿去連帳號', async () => {
        const w = words(await pick('group=t1')), code = w.slice(-9)
        expect((await said('Uevil', w)).text).toContain('自己傳')
        expect((await said('', w)).text).toContain('手機')
        expect((await type('Uevil', `連接 ${code}`)).text).toContain('不對')
        expect((await said('U1', w)).text).toContain('現在看')
        expect((await said('U1', w, {}, { type: 'room', roomId: 'R' })).text).toContain('用過')
        const late = words(await pick('group=t1'))
        vi.setSystemTime(Date.now() + 10 * 60_000 + 1)
        expect((await said('U1', late)).text).toContain('過期')
    })

    it('不能編輯的人選不到；選好後才失去權限也不行', async () => {
        await link('ben', 'U2')
        expect((await type('U2', '群組')).text).toContain('沒有你能編輯')
        expect((await pick('group=t1', 'U2')).text).toContain('不能編輯')
        setTrip({ members: { ...store.get('trips/t1').members, ben: { canEdit: true } } })
        const w = words(await pick('group=t1', 'U2'))
        setTrip({ members: { ...store.get('trips/t1').members, ben: {} } })
        expect((await said('U2', w)).text).toContain('不能編輯')
        expect(has('lineGroups')).toBe(false)
    })

    it('指定的人不能編輯了、行程刪了，群組馬上問不到', async () => {
        await bind()
        setTrip({ ownerId: 'ben', memberIds: ['ben'] })
        expect((await said('U9', '阿琵 今天')).text).toContain('還沒選')
        expect(has('lineGroups')).toBe(false)
    })

    it('取消：成員可以，不認識的不行；移出群組、中斷也會清掉', async () => {
        await bind()
        expect((await said('U9', '阿琵 取消')).text).toContain('成員')
        await link('ben', 'U2')
        expect((await said('U2', '阿琵 取消')).text).toContain('看不到')
        expect((await said('U1', '阿琵 今天')).text).toContain('還沒選')
        for (const stop of [() => event({ type: 'leave', source: G }), () => type('U1', '中斷'), () => api('unlink', 'amy')]) {
            await link('amy', 'U1')
            await bind()
            expect(has('lineGroups')).toBe(true)
            await stop()
            expect(has('lineGroups')).toBe(false)
        }
    })

    it('App 看得到指定過的群組，自己能取消，其他旅伴不行', async () => {
        await bind()
        const { groups } = (await api('status', 'amy')).body
        expect(groups).toMatchObject([{ trip: '九州' }])
        expect((await api('status', 'ben')).body.groups).toEqual([])
        expect((await api('ungroup', 'ben', { id: groups[0].id })).status).toBe(404)
        expect((await api('ungroup', 'amy', { id: '../trips/t1' })).status).toBe(404)
        expect((await api('ungroup', 'amy', { id: groups[0].id })).status).toBe(200)
        expect((await said('U1', '阿琵 今天')).text).toContain('還沒選')
    })

    it('不存群組名稱；以前存過的，App 打開或群組問一次就清掉', async () => {
        await bind()
        const path = [...store.keys()].find(p => p.startsWith('lineGroups/'))
        for (const look of [() => api('status', 'amy'), () => said('U1', '阿琵 今天')]) {
            expect(store.get(path)).not.toHaveProperty('name')
            store.set(path, { ...store.get(path), name: '舊名字' })
            await look()
        }
        expect(store.get(path)).toMatchObject({ uid: 'amy', tripId: 't1' })
        expect(store.get(path)).not.toHaveProperty('name')
    })

    it('旅伴把我的行程開給群組：擁有者看得到是誰開的，也能取消；別人的行程不會列', async () => {
        setTrip({ members: { amy: { role: 'owner' }, ben: { canEdit: true, name: '阿本' }, cat: { canEdit: true } }, memberIds: ['amy', 'ben', 'cat'] })
        await link('ben', 'U2')
        await said('U2', words(await pick('group=t1', 'U2')))
        // 擁有者不用連 LINE 也看得到
        await api('unlink', 'amy')
        const { link: linked, groups } = (await api('status', 'amy')).body
        expect(linked).toBeNull()
        expect(groups).toMatchObject([{ trip: '九州', by: '阿本' }])
        expect((await api('status', 'ben')).body.groups).toMatchObject([{ by: '' }])
        expect((await api('status', 'cat')).body.groups).toEqual([])
        expect((await api('ungroup', 'cat', { id: groups[0].id })).status).toBe(404)
        expect((await api('ungroup', 'amy', { id: groups[0].id })).status).toBe(200)
        expect((await said('U2', '阿琵 今天')).text).toContain('還沒選')

        await said('U2', words(await pick('group=t1', 'U2')))
        setTrip({ members: { amy: { role: 'owner' }, ben: { canEdit: false } } })
        expect((await api('status', 'amy')).body.groups).toEqual([])
    })

    it('群組記帳：記成提的人，按鈕不靠是誰按的；可以換人付、改幣別、復原', async () => {
        await bind()
        await link('ben', 'U2')
        const r = await said('U2', '阿琵 拉麵 1200')
        expect(JSON.stringify(r)).toMatch(/¥1,200.*阿本.*2 人平分/)
        expect(JSON.stringify(r)).not.toContain('t1')
        expect(spent()).toEqual([])
        const twd = await tapG(datas(r).find(d => d.includes('TWD')))
        const who = await tapG(datas(twd).find(d => d.startsWith('gshow') && d.includes('""')))
        const saved = await tapG(datas(who).find(d => d.includes('"ta"')))
        expect(saved.text).toContain('記好了')
        expect(spent()).toMatchObject([{ title: '拉麵', amount: 1200, currency: 'TWD', payer: 'ta', createdBy: 'ben' }])
        expect((await tapG(datas(r)[0])).text).toContain('已經記過')
        expect((await tapG(datas(saved)[0])).text).toContain('復原了')
        expect(spent()).toEqual([])
    })

    it('群組記帳：沒連接、沒權限的不行；卡片換群組、取消、隔天都不能按', async () => {
        await bind()
        expect((await said('U9', '阿琵 拉麵 1200')).text).toContain('認得你')
        await link('eve', 'U5')
        expect((await said('U5', '阿琵 拉麵 1200')).text).toContain('不能記帳')
        const [save] = datas(await said('U1', '阿琵 拉麵 1200'))
        expect((await tapG(save, { type: 'group', groupId: 'H' })).text).toContain('不能用了')
        expect(await tapG('save:["1","t1","x",1,"JPY","1/4","ta"]')).toBeUndefined()
        const [old] = datas(await said('U1', '阿琵 咖啡 300'))
        vi.setSystemTime(Date.now() + 86400_000 + 1)
        expect((await tapG(old)).text).toContain('不能用了')
        const [next] = datas(await said('U1', '阿琵 咖啡 300'))
        expect([...store.keys()].filter(k => k.startsWith('lineDrafts/'))).toHaveLength(1)
        await said('U1', '阿琵 取消')
        expect((await tapG(next)).text).toContain('不能用了')
        expect(spent()).toEqual([])
    })

    it('超過每日上限就停', async () => {
        await bind()
        limited = true
        expect((await said('U9', '阿琵 今天')).text).toContain('太多次')
        expect(await said('U9', '今天')).toBeUndefined()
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
        expect((await api('status', 'amy')).body).toEqual({ ready: false, link: null, groups: [], items: [] })
        expect((await api('code', 'amy')).status).toBe(503)
        expect((await hook({ events: [] })).status).toBe(503)
        expect((await api('unlink', 'amy')).status).toBe(200)
        expect([...store.keys()].some(k => k.startsWith('line'))).toBe(false)
    })
})
