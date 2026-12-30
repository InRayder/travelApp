import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PLACE_KINDS } from '../../../src/data/placeKinds'
import LONG_BOOK from '../../../src/utils/__tests__/fixtures/longBook.json'
import { CRIME_BOOK, TRUTH_BOOK } from '../../../src/utils/__tests__/fixtures/scriptBooks'

// 記憶體裡的簡易 Firestore：只實作連接器用到的部分
const store = new Map()
const copy = (v) => v === undefined ? undefined : structuredClone(v)
const ref = (path) => ({
    id: path.split('/').pop(), path,
    get: async () => ({ data: () => copy(store.get(path)) }),
    set: async (d) => { store.set(path, copy(d)) },
    update: async (d) => {
        if (!store.has(path)) throw new Error('not found')
        store.set(path, { ...store.get(path), ...copy(d) })
    },
    delete: async () => { store.delete(path) },
})
const db = {
    doc: ref,
    collection: (col) => {
        const list = (ok = () => true) => {
            const docs = () => [...store.keys()].filter(p => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes('/') && ok(store.get(p))).map(p => ({ id: ref(p).id, ref: ref(p), data: () => copy(store.get(p)) }))
            return { get: async () => ({ docs: docs() }), listDocuments: async () => docs().map(d => d.ref), count: () => ({ get: async () => ({ data: () => ({ count: docs().length }) }) }) }
        }
        return { ...list(), where: (f, op, v) => list(d => op === 'array-contains' ? (d[f] || []).includes(v) : d[f] === v) }
    },
    runTransaction: (fn) => fn({ get: r => r.get(), set: (r, d) => { store.set(r.path, copy(d)) }, delete: r => { store.delete(r.path) } }),
}
vi.mock('../firebaseAdmin.js', () => ({ getAdmin: () => ({ db, verifyIdToken: async (t) => { if (t === 'bad') throw new Error('x'); return { uid: t } } }) }))
let limited = false
vi.mock('../dailyLimit.js', () => ({ overLimit: async () => limited }))

const { default: oauth, ACCESS_MS, CODE_MS, GRANT_MS, REUSE_GRACE_MS } = await import('../oauthHandler.js')
const { default: mcp } = await import('../mcpHandler.js')
const { KINDS } = await import('../mcpTools.js')
const { KEEP_DAYS, MAX_PROPOSALS } = await import('../proposals.js')

const ORIGIN = 'https://app.test', CLIENT = 'https://claude.ai/oauth/mcp-oauth-client-metadata', BACK = 'https://claude.ai/api/mcp/auth_callback'
const VERIFIER = 'v'.repeat(50), CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url')
const query = (more = {}) => ({ response_type: 'code', client_id: CLIENT, redirect_uri: BACK, code_challenge: CHALLENGE, code_challenge_method: 'S256', state: 's1', resource: `${ORIGIN}/api/mcp`, ...more })

const app = async (handler, path, uid, body = {}) => {
    const res = await handler(new Request(ORIGIN + path, { method: 'POST', body: JSON.stringify(body), headers: uid ? { authorization: `Bearer ${uid}` } : {} }))
    return { status: res.status, body: await res.json() }
}
const allow = (uid, body = {}) => app(oauth, '/api/oauth?action=authorize', uid, { request: query(), notes: false, homeZone: 'Asia/Taipei', ...body })
const token = async (params) => {
    const res = await oauth(new Request(`${ORIGIN}/api/oauth/token`, { method: 'POST', body: new URLSearchParams(params) }))
    return { status: res.status, body: await res.json() }
}
const useCode = (code, more = {}) => token({ grant_type: 'authorization_code', code, client_id: CLIENT, redirect_uri: BACK, code_verifier: VERIFIER, ...more })
const refresh = (refresh_token, more = {}) => token({ grant_type: 'refresh_token', refresh_token, client_id: CLIENT, ...more })
/** Claude Code：在自己電腦上開的網址 */
const CODE = { redirect_uri: 'http://localhost:51234/callback' }
const codeOf = (r) => new URL(r.body.redirect).searchParams.get('code')
const connect = async (uid, body) => (await useCode(codeOf(await allow(uid, body)))).body

const rpc = (access, method, params = {}) => mcp(new Request(`${ORIGIN}/api/mcp`, {
    method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    headers: { ...(access ? { authorization: `Bearer ${access}` } : {}), 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
}))
const result = async (res) => {
    const text = await res.text()
    return JSON.parse(text.startsWith('{') ? text : text.split('\n').find(l => l.startsWith('data: {')).slice(6)).result
}
const call = async (access, name, args = {}) => {
    const r = await result(await rpc(access, 'tools/call', { name, arguments: args }))
    return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text)
}
const propose = (access, changes, more = {}) => call(access, 'propose_changes', { trip_id: 't1', reason: '排鬆一點', changes, ...more })
const at = (ms) => vi.setSystemTime(Date.now() + ms)

beforeEach(() => {
    store.clear()
    limited = false
    vi.useFakeTimers({ now: Date.parse('2027-01-04T09:30:00+09:00'), toFake: ['Date'] })
    store.set('trips/t1', {
        title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp', country: '日本', city: '福岡' } },
        ownerId: 'amy', memberIds: ['amy', 'bob'], members: { amy: { role: 'owner' }, bob: { canEdit: false } },
        backups: [{ id: 'b1', title: '水族館', category: 'fun', cost: 55501 }],
    })
    store.set('trips/t1/days/d000', { _i: 0, events: [
        { id: 'f1', title: '去程', time: '07:00', category: 'flight' },
        { id: 'e1', title: '門司港', location: '北九州市', time: '10:00', endTime: '11:30', category: 'fun', cost: 55502, notes: '備註X', booking: { code: 'CODE9' } },
    ] })
    store.set('trips/t1/days/d001', { _i: 1, events: [{ title: '太宰府', time: '09:00', category: 'fun' }] })
    store.set('trips/t2', { title: '別人的', ownerId: 'eve', memberIds: ['eve'] })
})

describe('讓聊天 App 連接', () => {
    it('只有 Claude 能連：別的網站、別的回呼網址、別的連接器網址都不行', async () => {
        for (const bad of [
            { client_id: 'https://evil.test/x' }, { client_id: 'https://claude.ai.evil.test/x' }, { redirect_uri: 'https://evil.test/cb' },
            { redirect_uri: `${BACK}?x=1` }, 
            { client_id: 'https://chatgpt.com/oauth/client.json', redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect' }, { client_id: 'grok', redirect_uri: 'https://grok.com/connectors-oauth-exchange-code/' },
            { client_id: 'grokbot', redirect_uri: 'https://www.cursor.com/agents/mcp/oauth/callback' }, { redirect_uri: 'https://www.cursor.com/agents/mcp/oauth/callback' },
            { redirect_uri: 'http://localhost.evil.test/callback' }, { resource: 'https://evil.test/api/mcp' }, { resource: '' }, { resource: undefined },
            { code_challenge_method: 'plain' }, { code_challenge: '' }, { response_type: 'token' },
        ]) expect((await allow('amy', { request: query(bad) })).status, JSON.stringify(bad)).toBe(400)
        expect((await allow('amy', { request: query(CODE) })).status).toBe(200)
        // 多要不認得的權限也接得上，只給名單上有的
        expect((await connect('amy', { request: query({ scope: 'trips:read trips:propose offline_access' }) })).scope).toBe('trips:read trips:propose')
    })

    it('沒登入不能授權；次數滿了會說', async () => {
        expect((await allow('')).status).toBe(401)
        expect((await allow('bad')).status).toBe(401)
        limited = true
        expect((await allow('amy')).status).toBe(429)
    })

    it('回到 Claude 的網址帶 code、state、iss', async () => {
        const url = new URL((await allow('amy')).body.redirect)
        expect(url.origin + url.pathname).toBe(BACK)
        expect(url.searchParams.get('state')).toBe('s1')
        expect(url.searchParams.get('iss')).toBe(ORIGIN)
    })

    it('授權碼只能用一次，拿錯的試過也作廢，過期不能用', async () => {
        const code = codeOf(await allow('amy'))
        expect((await useCode(code)).status).toBe(200)
        expect((await useCode(code)).status).toBe(400)

        const second = codeOf(await allow('amy'))
        expect((await useCode(second, { code_verifier: 'x'.repeat(50) })).status).toBe(400)
        expect((await useCode(second)).status).toBe(400)

        const third = codeOf(await allow('amy'))
        at(CODE_MS + 1)
        expect((await useCode(third)).status).toBe(400)
    })

    it('換新鑰匙後舊的過一下就不能再用；再用就整個中斷', async () => {
        const first = await connect('amy'), next = (await refresh(first.refresh_token)).body
        // 網路斷掉重送，短時間內還可以
        expect((await refresh(first.refresh_token)).status).toBe(200)
        at(REUSE_GRACE_MS + 1)
        expect((await rpc(next.access_token, 'tools/list')).status).toBe(200)
        expect((await refresh(first.refresh_token)).status).toBe(400)
        expect((await rpc(next.access_token, 'tools/list')).status).toBe(401)
    })

    it('鑰匙會過期；太久沒用要重新連接；資料庫沒有存鑰匙本身', async () => {
        const t = await connect('amy')
        expect(JSON.stringify([...store])).not.toContain(t.access_token)
        expect(JSON.stringify([...store])).not.toContain(t.refresh_token)
        at(ACCESS_MS + 1)
        expect((await rpc(t.access_token, 'tools/list')).status).toBe(401)
        expect((await rpc(t.refresh_token, 'tools/list')).status).toBe(401)
        at(GRANT_MS)
        expect((await refresh(t.refresh_token)).status).toBe(400)
    })

    it('Claude 和 Claude Code 可以同時連；中斷一個不影響另一個', async () => {
        const claude = await connect('amy')
        const code = (await useCode(codeOf(await allow('amy', { request: query(CODE) })), CODE)).body
        const { grants } = (await app(oauth, '/api/oauth?action=status', 'amy')).body
        expect(grants.map(g => g.kind).sort()).toEqual(['claude', 'code'])
        // 別的 App 拿到更新鑰匙也不能用
        expect((await refresh(code.refresh_token, { client_id: 'https://claude.ai/other' })).status).toBe(400)
        await propose(code.access_token, [{ type: 'remove', stop_id: 'e1' }])
        await propose(claude.access_token, [{ type: 'update', stop_id: 'e1', time: '11:00' }])
        const waiting = async () => (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals.map(p => p.app).sort()
        expect(await waiting()).toEqual(['claude', 'code'])
        await app(oauth, '/api/oauth?action=revoke', 'amy', { id: grants.find(g => g.kind === 'code').id })
        expect((await rpc(code.access_token, 'tools/list')).status).toBe(401)
        expect((await rpc(claude.access_token, 'tools/list')).status).toBe(200)
        expect(await waiting()).toEqual(['claude'])
    })

    it('從名單拿掉的 App：連好的馬上失效，提過的修改也不再出現', async () => {
        const t = await connect('amy')
        await propose(t.access_token, [{ type: 'remove', stop_id: 'e1' }])
        for (const [k, v] of store) {
            if (k.startsWith('oauthGrants/')) store.set(k, { ...v, kind: 'grokbot' })
            if (k.startsWith('tripProposals/')) store.set(k, { ...v, app: 'grokbot' })
        }
        expect((await rpc(t.access_token, 'tools/list')).status).toBe(401)
        expect((await refresh(t.refresh_token)).status).toBe(400)
        expect((await app(oauth, '/api/oauth?action=status', 'amy')).body).toEqual({ grants: [], proposals: 0 })
        expect((await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals).toEqual([])
        expect([...store.keys()].some(k => /^(oauthGrants|tripProposals)\//.test(k))).toBe(false)
    })

    it('重新連接會換掉舊的；中斷只能中斷自己的', async () => {
        const old = await connect('amy'), now = await connect('amy')
        expect((await rpc(old.access_token, 'tools/list')).status).toBe(401)
        const { body } = await app(oauth, '/api/oauth?action=status', 'amy')
        expect(body.grants).toHaveLength(1)
        await app(oauth, '/api/oauth?action=revoke', 'bob', { id: body.grants[0].id })
        expect((await rpc(now.access_token, 'tools/list')).status).toBe(200)
        await app(oauth, '/api/oauth?action=revoke', 'amy', { id: body.grants[0].id })
        expect((await rpc(now.access_token, 'tools/list')).status).toBe(401)
    })
})

describe('Claude 能用的工具', () => {
    it('沒有鑰匙回 401，告訴 Claude 去哪裡授權', async () => {
        const res = await rpc('', 'tools/list')
        expect(res.status).toBe(401)
        expect(res.headers.get('www-authenticate')).toContain(`${ORIGIN}/.well-known/oauth-protected-resource/api/mcp`)
    })

    it('只看得到自己有參加的行程，看不到花費、確認碼；備註要同意才有', async () => {
        const { access_token } = await connect('amy')
        expect((await call(access_token, 'list_trips')).trips).toEqual([expect.objectContaining({ id: 't1', days: 2, end_date: '2027-01-05', can_propose: true })])
        const trip = await call(access_token, 'get_trip', { trip_id: 't1' }), raw = JSON.stringify(trip)
        expect(trip.today_is_day).toBe(1)
        expect(trip.backup_ideas).toEqual([{ title: '水族館', category: 'fun' }])
        for (const secret of ['5550', 'CODE9', '備註X']) expect(raw).not.toContain(secret)
        expect((await call(access_token, 'get_trip', { trip_id: 't2' })).error).toContain('找不到')
        const open = await connect('amy', { notes: true })
        expect(JSON.stringify(await call(open.access_token, 'get_trip', { trip_id: 't1' }))).toContain('備註X')
    })

    it('在回收桶的行程看不到', async () => {
        const { access_token } = await connect('amy')
        store.set('trips/t1', { ...store.get('trips/t1'), trashed: { at: 'x', memberIds: ['amy'] } })
        expect((await call(access_token, 'list_trips')).trips).toEqual([])
        expect((await call(access_token, 'get_trip', { trip_id: 't1' })).error).toContain('找不到')
    })

    it('不給提修改的權限：看不到那個工具，硬用會要求再同意', async () => {
        const { access_token } = await connect('amy', { without: ['trips:propose', 'trips:read', 'pages:draft'] })
        expect((await result(await rpc(access_token, 'tools/list'))).tools.map(t => t.name)).toEqual(['list_trips', 'get_trip'])
        const res = await rpc(access_token, 'tools/call', { name: 'propose_changes', arguments: {} })
        expect(res.status).toBe(403)
        expect(res.headers.get('www-authenticate')).toContain('scope="trips:read trips:propose"')
    })

    const page = (body = '第一版', needs = ['trip']) => `<!doctype html><html><head><script type="application/json" id="easy-trip">${JSON.stringify({ format: 1, name: '集章', icon: 'stamp', needs })}</script></head><body>${body}</body></html>`
    const metaOf = (id, uid = 'amy') => JSON.parse(store.get(`users/${uid}/pages/${id}`).body)
    const codes = (id) => [...store].filter(([k, v]) => k.startsWith(`users/amy/pages/${id}.`) && v.body).length

    it('做頁面只會存成草稿，格式和 App 一樣；再送一次會換掉還沒啟用的', async () => {
        const { access_token } = await connect('amy')
        expect((await call(access_token, 'get_page_spec')).spec).toContain('ET.get')
        const r = await call(access_token, 'save_page_draft', { html: '```html\n' + page() + '\n```' })
        expect(r).toMatchObject({ status: 'waiting_for_user', name: '集章', review_url: `${ORIGIN}/pages/${r.page_id}/draft` })
        const hash = createHash('sha256').update(page()).digest('hex').slice(0, 32)
        expect(metaOf(r.page_id)).toMatchObject({ on: false, allow: [], cur: null, old: [], draft: { hash, source: 'claude', needs: ['trip'] } })
        expect(store.get(`users/amy/pages/${r.page_id}.${hash}`)).toMatchObject({ v: 1, body: page() })
        expect((await call(access_token, 'save_page_draft', { html: page('改好了'), page_id: r.page_id })).page_id).toBe(r.page_id)
        expect(codes(r.page_id)).toBe(1)
        expect((await call(access_token, 'list_pages')).pages).toEqual([expect.objectContaining({ page_id: r.page_id, name: '集章', in_use: false, has_draft: true })])
        expect((await call(access_token, 'get_page', { page_id: r.page_id })).html).toBe(page('改好了'))
    })

    it('改使用中的頁面：現在這版、使用者取的名字和同意的資料都不動，時間一定比 App 那次晚', async () => {
        const { access_token } = await connect('amy'), id = 'p_abc1234567', cur = { hash: 'a'.repeat(32), at: '2026-01-01', needs: ['trip'] }
        const later = '2027-01-04T01:00:00.000Z'
        store.set(`users/amy/pages/${id}`, { v: 1, at: later, body: JSON.stringify({ name: '我的集章', icon: 'star', color: '#fff', on: true, allow: ['trip'], cur, old: [], draft: null }) })
        store.set(`users/amy/pages/${id}.${cur.hash}`, { v: 1, at: later, body: page('用著的') })
        store.set(`users/amy/pages/${id}.data`, { v: 1, at: later, body: '"我記的東西"' })
        expect(await call(access_token, 'get_page', { page_id: id })).toEqual({ page_id: id, name: '我的集章', html: page('用著的') })
        await call(access_token, 'save_page_draft', { html: page('新版', ['trip', 'cost']), page_id: id })
        expect(metaOf(id)).toMatchObject({ name: '我的集章', on: true, allow: ['trip'], cur })
        expect(store.get(`users/amy/pages/${id}`).at > later).toBe(true)
        expect(store.get(`users/amy/pages/${id}.data`).body).toBe('"我記的東西"')
    })

    it('不合規格、滿 20 頁、別人的頁面都不行；取消勾選就沒有做頁面的工具', async () => {
        const { access_token } = await connect('amy'), save = (html, page_id) => call(access_token, 'save_page_draft', { html, ...(page_id ? { page_id } : {}) })
        expect((await save('你好')).error).toContain('不是網頁')
        expect((await save('<p>沒有說明區塊</p>')).should_fix[0]).toContain('頁面說明')
        expect((await save(page(), 'p_notmine000')).error).toContain('找不到')
        const bob = await call((await connect('bob')).access_token, 'save_page_draft', { html: page() })
        expect((await call(access_token, 'get_page', { page_id: bob.page_id })).error).toContain('找不到')
        for (let i = 1; i < 20; i++) expect((await save(page(`第 ${i} 頁`))).page_id).toBeTruthy()
        expect((await save(page('多的'))).error).toContain('20 頁')
        const off = await connect('amy', { without: ['pages:draft'] })
        expect((await result(await rpc(off.access_token, 'tools/list'))).tools.map(t => t.name)).toEqual(['list_trips', 'get_trip', 'propose_changes', 'propose_trip', 'propose_guides', 'propose_checklists', 'propose_expenses', 'propose_tickets', 'propose_phrases'])
        expect((await rpc(off.access_token, 'tools/call', { name: 'save_page_draft', arguments: {} })).status).toBe(403)
    })

    it('口袋書的一頁也只存草稿；要是那趟的成員，別趟、別人的頁都碰不到', async () => {
        const { access_token } = await connect('amy'), page = (text = '找貓') => ({ name: '尋寶', blocks: [{ type: 'text', text }] })
        const save = (more) => call(access_token, 'save_booklet_page', { trip_id: 't1', page: page(), ...more })
        const r = await save()
        expect(r).toMatchObject({ status: 'waiting_for_user', name: '尋寶', review_url: `${ORIGIN}/booklet?draft=${r.page_id}&trip=t1` })
        const doc = () => store.get(`users/amy/pages/${r.page_id}`)
        expect(doc()).toMatchObject({ v: 1 })
        expect(JSON.parse(doc().body)).toMatchObject({ trip: 't1', cur: null, draft: { source: 'claude', page: { title: '', blocks: [{ type: 'text', text: '找貓' }] } } })
        // 使用者放進書裡以後再改：現在用的不動，時間一定比上次晚
        const cur = JSON.parse(doc().body).draft, later = '2099-01-01T00:00:00.000Z'
        store.set(`users/amy/pages/${r.page_id}`, { v: 1, at: later, body: JSON.stringify({ trip: 't1', cur, draft: null }) })
        expect((await save({ page_id: r.page_id })).error).toContain('一模一樣')
        expect((await save({ page_id: r.page_id, page: page('找狗') })).page_id).toBe(r.page_id)
        expect(JSON.parse(doc().body)).toMatchObject({ cur, draft: { page: { blocks: [{ text: '找狗' }] } } })
        expect(doc().at > later).toBe(true)
        const book = await call(access_token, 'get_booklet', { trip_id: 't1' })
        expect(book.pages).toEqual([{ page_id: r.page_id, name: '尋寶', in_use: true, has_draft: true }])
        expect(book.spec).toContain('"type":"svg"')
        expect((await call(access_token, 'get_booklet', { trip_id: 't1', page_id: r.page_id })).page.blocks[0].text).toBe('找狗')
        // 不會混進「我的頁面」
        expect((await call(access_token, 'list_pages')).pages).toEqual([])
        expect((await save({ page: { name: 'x', blocks: [{ type: 'lines', count: 14 }, { type: 'draw', height: 300 }] } })).error).toContain('一頁放不下')
        expect((await save({ trip_id: 'nope' })).error).toContain('找不到這趟')
        const bob = await connect('bob')
        expect((await call(bob.access_token, 'get_booklet', { trip_id: 't1' })).pages).toEqual([])
        expect((await call(bob.access_token, 'save_booklet_page', { trip_id: 't1', page: page(), page_id: r.page_id })).error).toContain('沒有這一頁')
        for (let i = 1; i < 12; i++) await save({ page: page(`${i}`) })
        expect((await save({ page: page('多的') })).error).toContain('12 頁')
    })

    it('劇本殺：檢查過才存，退回來會寫哪裡要改；只回名稱和難度，不洩漏劇情', async () => {
        const { access_token } = await connect('amy'), want = { kind: 'truth', players: 3, mood: '溫馨', level: '普通' }
        const rules = await call(access_token, 'get_script_rules', { kind: 'crime' })
        expect(rules.rules).toContain('給 4 個人玩')
        expect(rules.rules).toContain('save_script')
        expect((await call(access_token, 'get_script_rules', {})).rules).toContain('給 3 個人玩')
        const save = (book, more) => call(access_token, 'save_script', { ...want, ...more, book })
        const r = await save({ ...TRUTH_BOOK, extra: 'x' })
        expect(r).toMatchObject({ status: 'saved', title: '第十三下鐘聲' })
        expect(JSON.stringify(r)).not.toContain('送報')
        const id = new URL(r.open_url).searchParams.get('book'), body = JSON.parse(store.get(`users/amy/pages/${id}`).body)
        expect(body).toMatchObject({ source: 'claude', book: { title: '第十三下鐘聲' } })
        expect(body.book.extra).toBeUndefined()
        expect((await save(TRUTH_BOOK, { level: '困難' })).error).toContain('難度算出來')
        expect((await save(TRUTH_BOOK, { players: 4 })).error).toContain('要 4 個角色')
        expect((await save({ title: '空的' })).error).toContain('還不能玩')
        expect((await save(CRIME_BOOK, { kind: 'crime' })).status).toBe('saved')
        // 不會混進「我的頁面」和口袋書
        expect((await call(access_token, 'list_pages')).pages).toEqual([])
        expect((await call(access_token, 'get_booklet', { trip_id: 't1' })).pages).toEqual([])
        for (let i = 2; i < 20; i++) await save(TRUTH_BOOK)
        expect((await save(TRUTH_BOOK)).error).toContain('20 本')
    })

    it('長篇劇本殺：規則帶著景點，貼合景點才存；連結直接打開那一本', async () => {
        const { access_token } = await connect('amy'), spots = [['櫛田神社', '中洲屋台街'], ['太宰府天滿宮', '九州國立博物館'], ['門司港車站'], ['福岡塔']], want = { kind: 'long', mood: '搞笑', level: '普通', size: '短一點', spots }
        const { rules } = await call(access_token, 'get_script_rules', want)
        expect(rules).toContain('第一章：櫛田神社')
        expect(rules).toContain('save_script')
        expect((await call(access_token, 'get_script_rules', { ...want, spots: [['a'], ['b']] })).error).toContain('3 到 6 天')
        const r = await call(access_token, 'save_script', { ...want, book: LONG_BOOK }), q = new URL(r.open_url).searchParams
        expect(r).toMatchObject({ status: 'saved', title: '今天誰是大福貓', difficulty: '50 分（滿分 100）' })
        expect(q.get('long')).toBe('1')
        expect(JSON.parse(store.get(`users/amy/pages/${q.get('book')}`).body).book.kind).toBe('long')
        expect((await call(access_token, 'save_script', { ...want, spots: undefined, book: LONG_BOOK })).error).toContain('place')
        expect((await call(access_token, 'save_script', { ...want, book: { title: '空的' } })).error).toContain('還不能玩')
    })

    it('提修改不會改到行程；重送只有一份；處理一次就沒了', async () => {
        const { access_token } = await connect('amy'), before = JSON.stringify(store.get('trips/t1/days/d000'))
        const changes = [
            { type: 'update', stop_id: 'e1', time: '11:00', move_to_day: 2 },
            { type: 'add', day: 2, title: '一蘭', time: '12:30', category: 'food' },
            { type: 'remove', stop_id: '#2-1' },
        ]
        const first = await propose(access_token, changes)
        expect(await propose(access_token, changes)).toEqual(first)
        expect(JSON.stringify(store.get('trips/t1/days/d000'))).toBe(before)

        const { proposals } = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body
        expect(proposals).toHaveLength(1)
        expect(first.review_url).toBe(`${ORIGIN}/connect?p=${proposals[0].id}`)
        expect(proposals[0].changes).toEqual([
            { type: 'update', day: 0, to: 1, id: 'e1', before: expect.objectContaining({ title: '門司港', notes: '備註X' }), set: { time: '11:00', endTime: '12:30' } },
            { type: 'add', day: 1, id: '', set: { title: '一蘭', time: '12:30', category: 'food' } },
            { type: 'remove', day: 1, id: '', before: { title: '太宰府', time: '09:00', category: 'fun' } },
        ])
        // 別人拿不到，也不能替他處理
        expect((await app(mcp, '/api/mcp?action=proposals', 'bob')).body.proposals).toEqual([])
        expect((await app(mcp, '/api/mcp?action=take', 'bob', { id: proposals[0].id })).status).toBe(404)
        expect((await app(mcp, '/api/mcp?action=take', 'amy', { id: proposals[0].id })).status).toBe(200)
        expect((await app(mcp, '/api/mcp?action=take', 'amy', { id: proposals[0].id })).status).toBe(404)
    })

    it('封存的行程看得到，不能提修改', async () => {
        store.set('trips/t1', { ...store.get('trips/t1'), archivedAt: '2027-02-01T00:00:00.000Z' })
        const { access_token } = await connect('amy')
        expect((await call(access_token, 'get_trip', { trip_id: 't1' })).can_propose).toBe(false)
        expect((await propose(access_token, [{ type: 'remove', stop_id: 'e1' }])).error).toContain('已經封存')
    })

    it('不能提的會說原因：只能檢視、航班、沒有那天、看不到的備註、沒寫要改什麼', async () => {
        const { access_token } = await connect('amy'), bob = await connect('bob')
        const say = async (c) => (await propose(access_token, [c])).error
        expect((await propose(bob.access_token, [{ type: 'remove', stop_id: 'e1' }])).error).toContain('只能檢視')
        expect(await say({ type: 'update', stop_id: 'f1', time: '08:00' })).toContain('航班')
        expect(await say({ type: 'add', day: 9, title: 'x', time: '08:00' })).toContain('沒有第 9 天')
        expect(await say({ type: 'update', stop_id: 'e1', notes: '新的' })).toContain('備註')
        expect(await say({ type: 'update', stop_id: 'e1' })).toContain('沒有寫要改什麼')
        expect(await say({ type: 'remove', stop_id: 'nope' })).toContain('找不到')
    })

    it('補圖釘：存成 lat、lng；換地點沒給座標會提醒；舊寫法 pin 也收；給一半、超出範圍、看不懂的欄位不收', async () => {
        const { access_token } = await connect('amy'), pin = { lat: 33.9450001234, lng: 130.96 }
        const day = store.get('trips/t1/days/d000')
        store.set('trips/t1/days/d000', { ...day, events: day.events.map(e => e.id === 'e1' ? { ...e, lat: 33.9, lng: 130.9 } : e) })
        const ok = await propose(access_token, [{ type: 'update', stop_id: 'e1', location: '門司港站', ...pin }, { type: 'update', stop_id: '#2-1', pin }])
        expect(ok).not.toHaveProperty('pins_removed')
        const [p] = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals
        expect(p.changes.map(c => c.set)).toEqual([{ location: '門司港站', lat: 33.945, lng: 130.96 }, { lat: 33.945, lng: 130.96 }])
        expect(p.changes[0].before).toMatchObject({ lat: 33.9, lng: 130.9 })

        const lost = await propose(access_token, [{ type: 'update', stop_id: 'e1', location: '門司港站' }])
        expect(lost).toMatchObject({ pins_removed: ['門司港'], message: expect.stringContaining('行程還沒有改') })
        for (const bad of [{ lat: 33.9 }, { lat: 130.9, lng: 33.9 }, { pin: { lat: 33.9 } }, { coords: '33.9,130.9', time: '11:00' }]) {
            const res = await rpc(access_token, 'tools/call', { name: 'propose_changes', arguments: { trip_id: 't1', reason: '壞的', changes: [{ type: 'update', stop_id: 'e1', ...bad }] } })
            expect((await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals.map(x => x.reason)).not.toContain('壞的')
            if (bad.coords) expect(await res.text()).toContain('coords')
        }
    })

    it('航班只能改機場的地點和圖釘，混了別的也不行', async () => {
        const { access_token } = await connect('amy'), pin = { lat: 32.837, lng: 130.855 }
        const flight = (more, type = 'update') => propose(access_token, [{ type, stop_id: 'f1', ...more }])
        expect((await flight({ location: '熊本機場', ...pin })).status).toBe('waiting_for_user')
        expect((await flight({ pin })).status).toBe('waiting_for_user')
        for (const more of [{ time: '08:00' }, { ...pin, time: '08:00' }, { ...pin, move_to_day: 2 }, { transports: [] }, { title: 'x' }, { notes: 'x' }, { kind: 'port' }]) {
            expect((await flight(more)).error, JSON.stringify(more)).toContain('航班')
        }
        expect((await flight({}, 'remove')).error).toContain('航班')
    })

    it('訂單、優惠、類型：確認碼只進不出，不會拿給 Claude 看', async () => {
        const { access_token } = await connect('amy')
        const ok = await propose(access_token, [
            { type: 'update', stop_id: 'e1', kind: 'port', booking: { status: 'booked', code: 'NEW77', free_cancel_until: '2027-01-02' }, discounts: [{ name: '一日券九折', source: 'https://example.com/a', until: '2027-03-31' }] },
            { type: 'add', day: 2, title: '小倉飯店', time: '15:00', category: 'stay', stay: { check_in: '2027-01-05', check_out: '2027-01-07' } },
            { type: 'update', stop_id: 'f1', booking: { status: 'booked', code: 'PNR001' } },
        ])
        expect(ok.status).toBe('waiting_for_user')
        const [p] = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals
        expect(p.changes.map(c => c.set)).toEqual([
            { kind: 'port', booking: { status: 'booked', code: 'NEW77', freeCancelUntil: '2027-01-02' }, discounts: [{ name: '一日券九折', url: 'https://example.com/a', until: '2027-03-31', checkedAt: '2027-01-04' }] },
            { title: '小倉飯店', time: '15:00', category: 'stay', stayInfo: { startDate: '2027-01-05', endDate: '2027-01-07' } },
            { booking: { status: 'booked', code: 'PNR001' } },
        ])
        expect(JSON.stringify(p.changes[0].before)).not.toContain('CODE9')
        expect(JSON.stringify([ok, await call(access_token, 'get_trip', { trip_id: 't1' })])).not.toMatch(/CODE9|NEW77/)
        expect(KINDS).toEqual(Object.fromEntries(PLACE_KINDS.map(k => [k.id, k.name])))
    })

    it('訂單填錯會退回去：日期反了、放錯天、不是住宿、網址不是 https', async () => {
        const { access_token } = await connect('amy')
        const stay = (check_in, check_out, more) => ({ type: 'add', day: 2, title: '飯店', time: '15:00', category: 'stay', stay: { check_in, check_out }, ...more })
        const say = async (c) => (await propose(access_token, [c])).error
        expect(await say(stay('2027-01-05', '2027-01-05'))).toContain('退房日')
        expect(await say(stay('2027-01-04', '2027-01-06'))).toContain('入住那天')
        expect(await say(stay('2027-01-05', '2027-01-06', { category: 'fun' }))).toContain('stay')
        expect(await say({ type: 'update', stop_id: 'e1', stay: { check_in: '2027-01-04', check_out: '2027-01-05' } })).toContain('stay')
        for (const c of [
            { type: 'update', stop_id: 'e1', discounts: [{ name: 'x', source: 'javascript:alert(1)' }] },
            { type: 'last_train', day: 1, time: '23:41', source: 'http://example.com/' },
            { type: 'last_train', day: 1, time: '23:41' },
        ]) expect((await result(await rpc(access_token, 'tools/call', { name: 'propose_changes', arguments: { trip_id: 't1', reason: '壞的', changes: [c] } })).catch(() => ({ isError: true }))).isError).toBe(true)
        expect((await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals).toEqual([])
    })

    it('加航班：長得跟匯入訂單一樣；同一班不會加兩次', async () => {
        const { access_token } = await connect('amy')
        const br = { type: 'add_flight', day: 2, flight_no: 'br 0105', from: 'FUK', to: 'TPE', dep: '19:20', arr: '20:50', booking: { status: 'booked', code: 'PNR001' } }
        expect((await propose(access_token, [br])).status).toBe('waiting_for_user')
        const [p] = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals
        expect(p.changes).toEqual([{ type: 'add', day: 1, id: '', set: {
            category: 'flight', title: '搭機返程（TPE）', location: 'FUK 機場', time: '19:20', endTime: '20:50', booking: { status: 'booked', code: 'PNR001' },
            transports: [{ type: 'flight', flightNo: 'BR105', depAirport: 'FUK', arrAirport: 'TPE', dep: '19:20', arr: '20:50' }],
        } }])
        expect((await propose(access_token, [br, br])).error).toContain('兩次')
        store.set('trips/t1/days/d001', { _i: 1, events: [{ id: 'f2', title: '回程', time: '19:20', category: 'flight', transports: [{ type: 'flight', flightNo: 'BR105' }] }] })
        expect((await propose(access_token, [br])).error).toContain('f2')
    })

    it('末班車：跟著那一天；看得到設過的時間，看不到備註', async () => {
        const { access_token } = await connect('amy'), train = { type: 'last_train', day: 1, time: '23:41', line: '鹿兒島本線', from: '門司港', source: 'https://www.jrkyushu.co.jp/x' }
        expect((await propose(access_token, [train])).status).toBe('waiting_for_user')
        const [p] = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals
        expect(p.changes[0]).toMatchObject({ type: 'lastTrain', day: 0, set: { time: '23:41', line: '鹿兒島本線', from: '門司港', source: train.source } })
        expect((await propose(access_token, [train, train])).error).toContain('兩次')
        expect((await propose(access_token, [{ ...train, day: 5 }])).error).toContain('沒有第 5 天')
        store.set('trips/t1/days/d000', { ...store.get('trips/t1/days/d000'), lastTrain: { time: '23:00', line: '本線', note: '秘密' } })
        const trip = await call(access_token, 'get_trip', { trip_id: 't1' })
        expect(trip.days[0].last_train).toEqual({ time: '23:00', line: '本線' })
        expect(JSON.stringify(trip)).not.toContain('秘密')
    })

    // ---- 攻略和清單 ----
    const ALSO = { also: ['guides:read', 'checklists:read'] }
    const lists = () => {
        const guide = (name, more = {}) => ({ id: `g-${name}`, _key: name, _o: 0, desc: '', tags: [], highlights: [], tips: '', icon: 'fa-solid fa-utensils', location: { name: '' }, status: 'want_to_go', ...more })
        store.set('trips/t1/guides/g1', guide('一蘭', { desc: '拉麵', tips: '早上去', user_notes: '筆記Y', original_url: 'javascript:alert(1)', location: { name: '博多', coordinates: [33.5, 130.4] } }))
        store.set('trips/t1/guides/g2', guide('太宰府', { _o: 1, icon: 'fa-solid fa-torii-gate' }))
        store.set('trips/t1/votes/amy', { picks: { 'g-一蘭': 'must' } })
        store.set('trips/t1/votes/bob', { picks: { 'g-一蘭': 'love' } })
        store.set('trips/t1/comments/c1', { guideId: 'g-一蘭', uid: 'bob', name: '阿寶', text: '留言Z' })
        store.set('trips/t1/checklists/pre-trip', { id: 'pre-trip', _o: 0, name: '行前準備', items: [{ id: '1', text: '護照', checked: true, owner: 'bob' }] })
        store.set('trips/t1/checklists/checkout', { id: 'checkout', _o: 1, name: '退房前', items: [{ id: '1', text: '充電器', checked: false }] })
    }
    const offer = (access, kind, changes) => call(access, `propose_${kind}`, { trip_id: 't1', reason: '補上', changes })
    const saved = () => [...store].filter(([k]) => k.startsWith('tripProposals/')).map(([, v]) => v.changes)

    it('攻略、清單要明白同意才給：舊的授權頁沒寫到，就不會給出去', async () => {
        lists()
        const { access_token, scope } = await connect('amy')
        expect(scope).not.toMatch(/guides|checklists/)
        for (const name of ['get_guides', 'get_checklists']) expect((await rpc(access_token, 'tools/call', { name, arguments: { trip_id: 't1' } })).status).toBe(403)
        // 看不到也能加新的，但不能改，錯誤訊息也不會說有沒有
        expect((await offer(access_token, 'guides', [{ type: 'add', name: '一蘭' }])).status).toBe('waiting_for_user')
        expect((await offer(access_token, 'guides', [{ type: 'update', name: '一蘭', desc: 'x' }])).error).toContain('沒有開放')
        expect((await offer(access_token, 'checklists', [{ type: 'remove', item_id: 'checkout/1' }])).error).toContain('沒有開放')
        const some = await connect('amy', { also: ['guides:read'] })
        expect((await call(some.access_token, 'get_guides', { trip_id: 't1' })).guides).toHaveLength(2)
        expect((await rpc(some.access_token, 'tools/call', { name: 'get_checklists', arguments: { trip_id: 't1' } })).status).toBe(403)
    })

    it('看攻略：排在第幾天、票數合計；看不到誰投的、留言，筆記要同意備註才有', async () => {
        lists()
        const { access_token } = await connect('amy', ALSO), args = { trip_id: 't1' }
        const all = await call(access_token, 'get_guides', args)
        expect(all.guides).toEqual([
            { name: '一蘭', place: '博多', lat: 33.5, lng: 130.4, category: 'food', visited: false, on_days: [], votes: { must: 1, want: 1 }, about: '拉麵', missing: ['highlights'] },
            { name: '太宰府', category: 'fun', visited: false, on_days: [2], about: '', missing: ['desc', 'highlights', 'tips'] },
        ])
        const one = await call(access_token, 'get_guides', { ...args, names: ['一蘭'] })
        expect(one.guides).toEqual([expect.objectContaining({ desc: '拉麵', tips: '早上去' })])
        for (const secret of ['筆記Y', '留言Z', 'bob', 'javascript']) expect(JSON.stringify([all, one])).not.toContain(secret)
        expect((await call(access_token, 'get_guides', { ...args, names: ['沒有'] })).error).toContain('沒有這幾篇')
        expect((await call(access_token, 'get_guides', { trip_id: 't2' })).error).toContain('找不到')
        const open = await connect('amy', { ...ALSO, notes: true })
        expect((await call(open.access_token, 'get_guides', { ...args, names: ['一蘭'] })).guides[0].notes).toBe('筆記Y')
    })

    it('提攻略：不會直接改；記下原本的內容；重複、名稱不對、網址不對會退回', async () => {
        lists()
        const { access_token } = await connect('amy', ALSO), say = async (...c) => (await offer(access_token, 'guides', c)).error
        const before = copy(store.get('trips/t1/guides/g1'))
        const r = await offer(access_token, 'guides', [{ type: 'update', name: '一蘭', tips: '24 小時', highlights: ['加麵'], lat: 33.51, lng: 130.41 }, { type: 'add', name: '門司港車站', category: 'fun', link: 'https://a.test/x' }])
        expect(r.review_url).toMatch(/connect\?p=[a-f0-9]{32}$/)
        expect(store.get('trips/t1/guides/g1')).toEqual(before)
        expect(saved()[0]).toEqual([
            { type: 'guide', op: 'update', id: '', day: -1, before: { title: '一蘭', time: '' }, name: '一蘭', was: { tips: '早上去' }, set: { tips: '24 小時', highlights: ['加麵'], lat: 33.51, lng: 130.41 } },
            { type: 'guide', op: 'add', id: '', day: -1, before: { title: '門司港車站', time: '' }, name: '門司港車站', set: { category: 'fun', link: 'https://a.test/x' } },
        ])
        expect(await say({ type: 'add', name: '一蘭' })).toContain('用 update')
        expect(await say({ type: 'update', name: '沒有', desc: 'x' })).toContain('get_guides')
        expect(await say({ type: 'update', name: '一蘭' })).toContain('沒有寫要改什麼')
        expect(await say({ type: 'add', name: 'a', lat: 1 })).toContain('一起給')
        expect(await say({ type: 'add', name: 'a' }, { type: 'add', name: 'a' })).toContain('兩次')
        for (const bad of [{ name: 'a', link: 'javascript:alert(1)' }, { name: '__proto__' }, { name: 'a', user_notes: 'x' }]) expect(await say({ type: 'add', ...bad })).toBeTruthy()
        expect((await offer((await connect('bob', ALSO)).access_token, 'guides', [{ type: 'add', name: 'a' }])).error).toContain('只能檢視')
    })

    it('清單分成兩份：給自己的和大家的，寫清楚是誰的；看不到旅伴的', async () => {
        lists()
        store.set('trips/t1/checklists/shared-prep', { id: 'shared-prep', _o: 2, name: '共同準備', shared: true, items: [{ id: 'b', text: '訂房', checked: true }] })
        store.set('users/amy/lists/t1', { v: 1, lists: [{ id: 'pre-trip', name: '行前準備', items: [{ id: '1', text: '護照', checked: false }] }], handled: [], seeds: ['pre-trip', 'checkout'], updatedAt: '' })
        store.set('users/bob/lists/t1', { v: 1, lists: [{ id: 'z', name: '祕密', items: [{ id: '1', text: '驚喜', checked: false }] }], handled: [], seeds: [], updatedAt: '' })
        const { access_token } = await connect('amy', ALSO), got = await call(access_token, 'get_checklists', { trip_id: 't1' })
        expect(got.lists).toEqual([
            { list: '行前準備', whose: '我的', items: [{ item_id: 'pre-trip/1', text: '護照', done: false }] },
            { list: '共同準備', whose: '大家的', items: [{ item_id: 'shared-prep/b', text: '訂房', done: true }] },
        ])
        await offer(access_token, 'checklists', [{ type: 'update', item_id: 'pre-trip/1', done: true }])
        expect(saved()[0]).toMatchObject([{ listId: 'pre-trip', was: { checked: false }, set: { checked: true } }])
        expect((await offer(access_token, 'checklists', [{ type: 'remove', item_id: 'checkout/1' }])).error).toContain('get_checklists')
    })

    it('清單：看得到打勾，看不到誰帶；不同清單的同一個編號不會弄混', async () => {
        lists()
        const { access_token } = await connect('amy', ALSO), got = await call(access_token, 'get_checklists', { trip_id: 't1' })
        expect(got.lists).toEqual([
            { list: '行前準備', items: [{ item_id: 'pre-trip/1', text: '護照', done: true }] },
            { list: '退房前', items: [{ item_id: 'checkout/1', text: '充電器', done: false }] },
        ])
        await offer(access_token, 'checklists', [{ type: 'add', list: '衣物', text: '發熱衣' }, { type: 'update', item_id: 'checkout/1', done: true, move_to: '行前準備' }])
        expect(saved()[0]).toMatchObject([
            { type: 'list', op: 'add', list: '衣物', set: { text: '發熱衣' } },
            { type: 'list', op: 'update', list: '退房前', listId: 'checkout', itemId: '1', was: { text: '充電器', checked: false }, set: { checked: true, list: '行前準備' } },
        ])
        expect((await offer(access_token, 'checklists', [{ type: 'remove', item_id: 'pre-trip/9' }])).error).toContain('get_checklists')
        store.set('trips/t1', { ...store.get('trips/t1'), archivedAt: 'x' })
        expect((await offer(access_token, 'checklists', [{ type: 'add', list: '衣物', text: '帽子' }])).error).toContain('已經封存')
    })

    const fresh = (more = {}) => ({
        title: '由布院三天', start_date: '2027-03-01', country: '日本', city: '由布院', people: 2, reason: '慢慢泡湯',
        days: [
            { stops: [{ type: 'flight', flight_no: 'br 106', from: 'TPE', to: 'FUK', dep: '08:10', arr: '11:15' }, { type: 'stop', title: '旅館', time: '16:00', category: 'stay', stay: { check_in: '2027-03-01', check_out: '2027-03-03' } }] },
            { stops: [{ type: 'stop', title: '金鱗湖', time: '07:00', lat: 33.26, lng: 131.36 }], last_train: { time: '21:10', source: 'https://a.test/t' } },
            { stops: [] },
        ],
        guides: [{ name: 'B-speak', category: 'food' }], checklist: [{ list: '衣物', text: '發熱衣' }], ...more,
    })
    it('開新行程：只存草稿，不會真的建立；改了會換掉舊的那份', async () => {
        const { access_token } = await connect('amy'), trips = [...store.keys()].filter(k => k.startsWith('trips/')).length
        const r = await call(access_token, 'propose_trip', fresh())
        expect(r.review_url).toBe(`${ORIGIN}/connect?p=${r.draft_id}`)
        expect(r.no_pin).toEqual(['旅館'])
        expect([...store.keys()].filter(k => k.startsWith('trips/')).length).toBe(trips)
        const { proposals } = (await app(mcp, '/api/mcp?action=proposals', 'amy')).body
        expect(proposals).toHaveLength(1)
        expect(proposals[0]).toMatchObject({ tripId: '', title: '由布院三天', newTrip: { title: '由布院三天', startDate: '2027-03-01', days: 3, country: '日本', city: '由布院', people: 2 } })
        expect(proposals[0].changes.map(c => [c.type, c.day])).toEqual([['guide', -1], ['add', 0], ['add', 0], ['add', 1], ['lastTrain', 1], ['list', -1]])
        expect((await app(mcp, '/api/mcp?action=proposals', 'bob')).body.proposals).toEqual([])
        // 別人的草稿換不掉
        await call((await connect('bob')).access_token, 'propose_trip', fresh({ draft_id: r.draft_id }))
        expect(store.has(`tripProposals/${r.draft_id}`)).toBe(true)
        const next = await call(access_token, 'propose_trip', fresh({ title: '由布院', draft_id: r.draft_id }))
        expect((await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals.map(p => p.id)).toEqual([next.draft_id])
        // 同一份重送還在，不會把自己換掉
        await call(access_token, 'propose_trip', fresh({ title: '由布院', draft_id: next.draft_id }))
        expect(store.has(`tripProposals/${next.draft_id}`)).toBe(true)
        // draft_id 只換得掉開新行程的草稿，不會動到別趟的修改
        await propose(access_token, [{ type: 'remove', stop_id: 'e1' }])
        const other = [...store].find(([k, v]) => k.startsWith('tripProposals/') && v.tripId === 't1')[0]
        await call(access_token, 'propose_trip', fresh({ title: 'x', draft_id: other.split('/')[1] }))
        expect(store.has(other)).toBe(true)
    })

    it('開新行程填錯會退回：日期過了或不存在、全空、住宿放錯天、同一班兩次', async () => {
        const { access_token } = await connect('amy'), say = async (more) => (await call(access_token, 'propose_trip', fresh(more))).error
        const stop = (more) => ({ days: [{ stops: [{ type: 'stop', title: 'a', time: '10:00', ...more }] }] })
        expect(await say({ start_date: '2026-03-01' })).toContain('已經過了')
        expect(await say({ start_date: '2027-02-30' })).toContain('沒有 2027-02-30')
        expect(await say({ days: [{ stops: [] }] })).toContain('整趟都是空的')
        expect(await say(stop({ category: 'stay', stay: { check_in: '2027-03-02', check_out: '2027-03-03' } }))).toContain('入住那天')
        const f = { type: 'flight', flight_no: 'BR106', from: 'TPE', to: 'FUK', dep: '08:10' }
        expect(await say({ days: [{ stops: [f, f] }] })).toContain('兩次')
        expect(await say({ guides: [{ name: 'a' }, { name: 'a' }] })).toContain('兩次')
        expect(await say(stop({ cost: 5 }))).toBeTruthy()
    })

    it('補重點和提醒：看不到備註也能加在後面，跟 notes 不能一起給', async () => {
        const { access_token } = await connect('amy')
        expect((await propose(access_token, [{ type: 'update', stop_id: 'e1', add_note: '傍晚點燈最漂亮' }])).status).toBe('waiting_for_user')
        expect(saved()[0][0].set).toEqual({ addNote: '傍晚點燈最漂亮' })
        const open = await connect('amy', { notes: true })
        expect((await propose(open.access_token, [{ type: 'update', stop_id: 'e1', add_note: 'a', notes: 'b' }])).error).toContain('只能給一個')
    })

    const money = () => store.set('trips/t1', { ...store.get('trips/t1'), currencies: { JPY: { rate: 1 }, TWD: { rate: 0.22 } }, travelers: ['u1', 'u2'], travelerNames: { u1: 'Amy', u2: '小美' } })
    const waits = () => [...store].filter(([k]) => k.startsWith('tripProposals/')).map(([, v]) => v)
    const bill = (more = {}) => ({ title: '一蘭', amount: 1980, currency: 'JPY', date: '2027-01-05', category: 'food', ...more })
    const spend = async (access, ...expenses) => call(access, 'propose_expenses', { trip_id: 't1', reason: '收據', expenses })

    it('記帳：只放著等使用者看，不會寫進帳裡；行程外的日期記在最近的一天', async () => {
        money()
        const { access_token } = await connect('amy')
        const r = await spend(access_token, bill({ paid_by: '小美' }), bill({ title: '機票', date: '2026-12-01', only_payer: true }))
        expect(r).toMatchObject({ status: 'waiting_for_user', date_moved: ['機票'] })
        expect(waits()[0].changes).toEqual([
            { type: 'expense', id: '', day: -1, before: { title: '一蘭', time: '' }, set: { title: '一蘭', amount: 1980, currency: 'JPY', category: 'food', date: '1/5', payer: 'u2' } },
            { type: 'expense', id: '', day: -1, before: { title: '機票', time: '' }, set: { title: '機票', amount: 1980, currency: 'JPY', category: 'food', date: '1/4', onlyPayer: true } },
        ])
        expect([...store.keys()].some(k => k.includes('/expenses'))).toBe(false)
    })

    it('不能記帳的會說原因：沒權限、已結算、封存、沒有這個幣別、名單上沒有這個人', async () => {
        money()
        const amy = (await connect('amy')).access_token, bob = (await connect('bob')).access_token, main = store.get('trips/t1')
        expect((await spend(bob, bill())).error).toContain('記帳權限')
        // 能記帳、不能改行程的旅伴也可以
        store.set('trips/t1', { ...main, members: { ...main.members, bob: { canEdit: false, canExpense: true } } })
        expect((await spend(bob, bill())).status).toBe('waiting_for_user')
        expect((await spend(amy, bill({ currency: 'THB' }))).error).toContain('沒有 THB')
        expect((await spend(amy, bill({ paid_by: '老王' }))).error).toContain('沒有「老王」')
        expect((await spend(amy, bill({ date: '2027-02-30' }))).error).toContain('沒有 2027-02-30')
        store.set('trips/t1', { ...main, settlement: { at: 'x' } })
        expect((await spend(amy, bill())).error).toContain('已經結算')
        store.set('trips/t1', { ...main, archivedAt: 'x' })
        expect((await spend(amy, bill())).error).toContain('封存')
        const eve = await call(amy, 'propose_expenses', { trip_id: 't2', reason: 'x', expenses: [bill()] })
        expect(eve.error).toContain('找不到這趟')
    })

    it('票價和票券：記住是哪一站的第幾段；走路、沒有那一段、天數不夠都退回', async () => {
        money()
        const { access_token } = await connect('amy'), source = 'https://www.jrkyushu.co.jp/pass'
        store.set('trips/t1/days/d001', { _i: 1, events: [{ title: '太宰府', time: '09:00', category: 'fun', transports: [{ type: 'walk' }, { type: 'express', company: 'JR', line: '特急', cost: 777123 }] }] })
        const tickets = (...changes) => call(access_token, 'propose_tickets', { trip_id: 't1', reason: '票', changes })
        const fare = { type: 'fare', stop_id: '#2-1', leg: 2, fare: 600, currency: 'JPY', source }
        const pass = { type: 'pass', name: 'JR 北九州 3 日', price: 12000, currency: 'JPY', days: 3, covers: 'JR 九州', source, use_on: [{ stop_id: '#2-1', leg: 2 }] }
        const r = await tickets(fare, pass), at = { day: 1, id: '', title: '太宰府', time: '09:00', n: 1, leg: 'JR 特急' }
        expect(JSON.stringify(r)).not.toContain('777123')
        expect(waits()[0].changes).toMatchObject([{ type: 'fare', day: -1, id: '', at, set: { fare: 600 } }, { type: 'pass', use: [at], set: { price: 12000, checkedAt: '2027-01-04' } }])
        expect((await tickets({ ...fare, leg: 1 })).error).toContain('不是電車')
        expect((await tickets({ ...fare, leg: 3 })).error).toContain('沒有第 3 段')
        expect((await tickets({ ...fare, stop_id: 'zz' })).error).toContain('找不到')
        expect((await tickets(fare, fare)).error).toContain('兩次')
        expect((await call((await connect('bob')).access_token, 'propose_tickets', { trip_id: 't1', reason: 'x', changes: [fare] })).error).toContain('只能檢視')
        store.set('trips/t1/days/d000', { _i: 0, events: [{ id: 'e1', title: '門司港', time: '10:00', transports: [{ type: 'public' }] }] })
        expect((await tickets({ ...pass, days: 1, use_on: [...pass.use_on, { stop_id: 'e1' }] })).error).toContain('只能用 1 天')
    })

    it('會話句：是自己的，只能檢視的人也能提；同一句不能兩次', async () => {
        const { access_token } = await connect('bob'), say = (...phrases) => call(access_token, 'propose_phrases', { trip_id: 't1', reason: '過敏', lang: 'ja', phrases })
        const p = { chinese: '我對花生過敏', local: 'ピーナッツアレルギーがあります。' }
        expect((await say(p)).status).toBe('waiting_for_user')
        expect(waits()[0].changes).toMatchObject([{ type: 'phrase', day: -1, set: { ...p, lang: 'ja' } }])
        expect((await say(p, p)).error).toContain('兩次')
    })

    it('放太久、退出行程、中斷 Claude 都會清掉；太多份時先擋住', async () => {
        const { access_token } = await connect('amy')
        const add = (i) => propose(access_token, [{ type: 'add', day: 1, title: `站${i}`, time: '08:00' }])
        const count = async () => (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals.length
        for (let i = 0; i < MAX_PROPOSALS; i++) await add(i)
        expect((await add('多')).error).toContain('很多修改')
        at(KEEP_DAYS * 86400_000 + 1)
        expect(await count()).toBe(0)

        const again = await connect('amy')
        await propose(again.access_token, [{ type: 'remove', stop_id: 'e1' }])
        expect(await count()).toBe(1)
        await app(oauth, '/api/oauth?action=revoke', 'amy', { all: true })
        expect(await count()).toBe(0)
    })

    it('一天用太多次會停', async () => {
        const { access_token } = await connect('amy')
        limited = true
        expect((await call(access_token, 'list_trips')).error).toContain('太多次')
    })
})
