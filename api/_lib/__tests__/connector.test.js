import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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
            return { get: async () => ({ docs: docs() }), count: () => ({ get: async () => ({ data: () => ({ count: docs().length }) }) }) }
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
/** ChatGPT 公布的固定網址 https://developers.openai.com/plugins/build/auth.md */
const GPT = { client_id: 'https://chatgpt.com/oauth/client.json', redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect' }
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
    it('只有 Claude、ChatGPT、Grok、Grok Bot 能連：別的網站、別的回呼網址、別的連接器網址都不行', async () => {
        for (const bad of [
            { client_id: 'https://evil.test/x' }, { client_id: 'https://claude.ai.evil.test/x' }, { redirect_uri: 'https://evil.test/cb' },
            { redirect_uri: `${BACK}?x=1` }, { redirect_uri: GPT.redirect_uri }, { ...GPT, redirect_uri: BACK }, { client_id: 'grok' }, { client_id: 'grok', redirect_uri: 'https://grok.com/share/x' }, { client_id: 'grokbot', redirect_uri: 'https://www.cursor.com/agents' }, { client_id: 'grokbot', redirect_uri: 'http://localhost:9999/callback' }, { client_id: 'grok', redirect_uri: 'https://www.cursor.com/agents/mcp/oauth/callback' }, { ...GPT, client_id: 'https://chatgpt.com/g/evil/client.json' },
            { ...GPT, redirect_uri: 'https://chatgpt.com/connector/oauth/a/../../x' }, { redirect_uri: 'http://localhost.evil.test/callback' }, { resource: 'https://evil.test/api/mcp' },
            { code_challenge_method: 'plain' }, { code_challenge: '' }, { response_type: 'token' },
        ]) expect((await allow('amy', { request: query(bad) })).status, JSON.stringify(bad)).toBe(400)
        expect((await allow('amy', { request: query({ redirect_uri: 'http://localhost:51234/callback' }) })).status).toBe(200)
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

    it('Claude 和 ChatGPT 可以同時連；看得出修改是誰提的；中斷一個不影響另一個', async () => {
        const claude = await connect('amy')
        const gpt = (await useCode(codeOf(await allow('amy', { request: query(GPT) })), GPT)).body
        expect((await allow('amy', { request: query({ client_id: 'https://chatgpt.com/oauth/abc_1/client.json', redirect_uri: 'https://chatgpt.com/connector/oauth/abc_1' }) })).status).toBe(200)
        const { grants } = (await app(oauth, '/api/oauth?action=status', 'amy')).body
        expect(grants.map(g => g.kind).sort()).toEqual(['chatgpt', 'claude'])
        // 別的 App 拿到更新鑰匙也不能用
        expect((await refresh(gpt.refresh_token)).status).toBe(400)
        await propose(gpt.access_token, [{ type: 'remove', stop_id: 'e1' }])
        await propose(claude.access_token, [{ type: 'update', stop_id: 'e1', time: '11:00' }])
        const waiting = async () => (await app(mcp, '/api/mcp?action=proposals', 'amy')).body.proposals.map(p => p.app).sort()
        expect(await waiting()).toEqual(['chatgpt', 'claude'])
        await app(oauth, '/api/oauth?action=revoke', 'amy', { id: grants.find(g => g.kind === 'chatgpt').id })
        expect((await rpc(gpt.access_token, 'tools/list')).status).toBe(401)
        expect((await rpc(claude.access_token, 'tools/list')).status).toBe(200)
        expect(await waiting()).toEqual(['claude'])
    })

    it('Grok 先註冊再連；註冊只認得名單上的網址，什麼都不存', async () => {
        const register = async (redirect_uris) => {
            const res = await oauth(new Request(`${ORIGIN}/api/oauth/register`, { method: 'POST', body: JSON.stringify({ client_name: 'Grok', redirect_uris }) }))
            return { status: res.status, body: await res.json() }
        }
        const back = 'https://grok.com/connectors-oauth-exchange-code/'
        for (const bad of [undefined, [], ['https://evil.test/cb'], [back, 'https://evil.test/cb'], [back, BACK], [1], 'x']) expect((await register(bad)).status, JSON.stringify(bad)).toBe(400)
        expect((await register([BACK])).body.client_id).toBe(CLIENT)
        const { status, body } = await register([back])
        expect([status, body.client_id, body.redirect_uris, body.token_endpoint_auth_method]).toEqual([201, 'grok', [back], 'none'])
        expect([...store.keys()].some(k => k.startsWith('oauth'))).toBe(false)
        const own = { client_id: body.client_id, redirect_uri: back }
        // 沒帶 resource、多要別的權限也接得上
        const ok = await useCode(codeOf(await allow('amy', { request: query({ ...own, resource: '', scope: 'trips:read trips:propose offline_access' }) })), own)
        expect((await call(ok.body.access_token, 'list_trips')).trips).toHaveLength(1)

        // Grok Bot 一次送兩個網址，和 Grok 是分開的連接
        const cloud = 'https://www.cursor.com/agents/mcp/oauth/callback', both = [cloud, 'http://localhost:8787/callback']
        expect((await register([...both, back])).status).toBe(400)
        const bot = await register(both)
        expect([bot.body.client_id, bot.body.redirect_uris]).toEqual(['grokbot', both])
        for (const client_id of ['grokbot', 'https://cursor.com/oauth/mcp-client.json']) {
            const own = { client_id, redirect_uri: cloud }, { body } = await useCode(codeOf(await allow('amy', { request: query(own) })), own)
            expect((await call(body.access_token, 'list_trips')).trips).toHaveLength(1)
        }
        expect((await app(oauth, '/api/oauth?action=status', 'amy')).body.grants.map(g => g.kind).sort()).toEqual(['grok', 'grokbot'])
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

    it('不給提修改的權限：看不到那個工具，硬用會要求再同意', async () => {
        const { access_token } = await connect('amy', { without: ['trips:propose', 'trips:read'] })
        expect((await result(await rpc(access_token, 'tools/list'))).tools.map(t => t.name)).toEqual(['list_trips', 'get_trip'])
        const res = await rpc(access_token, 'tools/call', { name: 'propose_changes', arguments: {} })
        expect(res.status).toBe(403)
        expect(res.headers.get('www-authenticate')).toContain('scope="trips:read trips:propose"')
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
