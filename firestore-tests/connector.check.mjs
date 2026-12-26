// 聊天 App 連接器整合測試：官方 MCP 用戶端照 Claude、ChatGPT 的流程走一次（401 → 找授權頁 → 同意 → 換鑰匙 → 用工具），
// 資料放在 Auth＋Firestore 模擬器。網址照 vercel.json 轉。執行：npm run test:connector（需要 Java）。
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client'

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099'
process.env.GCLOUD_PROJECT ||= 'demo-easytrip'
const { getAdmin } = await import('../api/_lib/firebaseAdmin.js')
const { db } = getAdmin()

let pass = 0, fail = 0
function t(name, ok, detail = '') { if (ok) { pass++; console.log('ok  ', name) } else { fail++; console.log('FAIL', name, detail) } }

const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const rules = rewrites.map(r => ({ to: r.destination, re: new RegExp(`^${r.source.replace(/^\/\.well/, '/\\.well').replace(/\/:path\*/, '(?:/.*)?')}$`) }))
const seen = []
const http = createServer(async (req, res) => {
  const chunks = []
  for await (const c of req) chunks.push(c)
  const base = `http://localhost:${http.address().port}`
  let url = new URL(req.url, base)
  seen.push(`${req.method} ${url.pathname}`)
  if (!['/api/mcp', '/api/oauth'].includes(url.pathname)) {
    const rule = rules.find(r => r.re.test(url.pathname))
    if (!rule || rule.to === '/index.html') { res.writeHead(rule ? 200 : 404, { 'content-type': 'text/html' }).end('<html>'); return }
    url = new URL(rule.to, base)
  }
  const mod = await import(`..${url.pathname}.js`)
  const out = await (mod[req.method] || (() => new Response(null, { status: 405 })))(new Request(url, { method: req.method, headers: req.headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) }))
  res.writeHead(out.status, Object.fromEntries(out.headers))
  res.end(Buffer.from(await out.arrayBuffer()))
})
await new Promise(r => http.listen(0, r))
const origin = `http://localhost:${http.address().port}`

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`
const up = await (await fetch(`${AUTH}/accounts:signUp?key=fake`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `u${Date.now()}@example.com`, password: 'secret123', returnSecureToken: true }) })).json()
const uid = up.localId
const app = async (path, body = {}) => {
  const r = await fetch(origin + path, { method: 'POST', headers: { authorization: `Bearer ${up.idToken}` }, body: JSON.stringify(body) })
  return { status: r.status, body: await r.json() }
}

const tripId = `t-${uid}`
await db.doc(`trips/${tripId}`).set({ title: '九州', startDate: '2027-01-04', settings: { destination: { id: 'jp', country: '日本', city: '福岡' } }, ownerId: uid, memberIds: [uid], members: { [uid]: { role: 'owner' } }, backups: [] })
await db.doc(`trips/${tripId}/days/d000`).set({ _i: 0, dateStr: '', events: [{ id: 'e1', title: '門司港', time: '10:00', endTime: '11:30', category: 'fun', location: '北九州市', cost: 777, booking: { status: 'booked', code: 'CODE9' } }] })

// 官方用戶端的登入介面；「導到授權頁」改成直接按允許
let tokens, verifier, sentTo
const provider = {
  clientMetadataUrl: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
  redirectUrl: 'https://claude.ai/api/mcp/auth_callback',
  clientMetadata: { client_name: 'Claude', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'], token_endpoint_auth_method: 'none' },
  state: () => 'st4te',
  clientInformation: () => provider.info, saveClientInformation: i => { provider.info = i },
  tokens: () => tokens, saveTokens: x => { tokens = x },
  redirectToAuthorization: u => { sentTo = u },
  saveCodeVerifier: v => { verifier = v }, codeVerifier: () => verifier,
  saveDiscoveryState: d => { provider.found = d }, discoveryState: () => provider.found,
}
const connect = async (mode) => {
  const transport = new StreamableHTTPClientTransport(new URL(`${origin}/api/mcp`), { authProvider: provider })
  const client = new Client({ name: 'check', version: '1' }, mode ? { versionNegotiation: { mode } } : {})
  return { transport, client, done: await client.connect(transport).then(() => null, e => e) }
}

let c = await connect()
t('沒登入會要求授權', c.done instanceof UnauthorizedError, String(c.done))
t('導到 App 的授權頁，用 Claude 自己的網址當 client_id', sentTo?.pathname === '/connect' && sentTo.searchParams.get('client_id') === provider.clientMetadataUrl, String(sentTo))
const ok = await app('/api/oauth?action=authorize', { request: Object.fromEntries(sentTo?.searchParams || []), notes: false, homeZone: 'Asia/Taipei' })
t('按允許後回到 Claude', ok.status === 200 && ok.body.redirect.startsWith('https://claude.ai/api/mcp/auth_callback?code='), JSON.stringify(ok.body))
await c.transport.finishAuth(new URL(ok.body.redirect).searchParams)
t('換到鑰匙', !!tokens?.access_token && !!tokens.refresh_token)

const text = r => { try { return JSON.parse(r.content[0].text) } catch { return r } }
for (const mode of [undefined, 'auto']) {
  const { client, done } = await connect(mode)
  const tag = mode ? '新版協定' : '舊版協定'
  t(`${tag}：連得上`, done === null, String(done))
  const { tools } = await client.listTools()
  t(`${tag}：三個工具，讀的都標唯讀`, tools.length === 3 && tools.filter(x => x.annotations.readOnlyHint).map(x => x.name).join() === 'list_trips,get_trip', JSON.stringify(tools.map(x => x.name)))
  const list = text(await client.callTool({ name: 'list_trips', arguments: {} }))
  t(`${tag}：列出行程`, list.trips?.[0]?.end_date === '2027-01-04' && list.trips[0].can_propose, JSON.stringify(list))
  const trip = text(await client.callTool({ name: 'get_trip', arguments: { trip_id: tripId } }))
  t(`${tag}：看得到站，看不到確認碼和花費`, trip.days?.[0].stops[0].title === '門司港' && !/CODE9|777/.test(JSON.stringify(trip)), JSON.stringify(trip))
  const p = text(await client.callTool({ name: 'propose_changes', arguments: { trip_id: tripId, reason: '晚點出門', changes: [{ type: 'update', stop_id: 'e1', time: '11:00' }] } }))
  t(`${tag}：提出修改`, p.status === 'waiting_for_user' && p.review_url.startsWith(`${origin}/connect?p=`), JSON.stringify(p))
  await client.close()
}
const { body: { proposals } } = await app('/api/mcp?action=proposals')
t('重複提的只有一份，結束時間一起移', proposals.length === 1 && proposals[0].changes[0].set.endTime === '12:30', JSON.stringify(proposals))
t('行程沒有被改', (await db.doc(`trips/${tripId}/days/d000`).get()).data().events[0].time === '10:00')
const takes = await Promise.all([0, 1].map(() => app('/api/mcp?action=take', { id: proposals[0].id })))
t('兩台同時按，只有一台成功', takes.map(x => x.status).sort().join() === '200,404', JSON.stringify(takes))

// 鑰匙過期：用戶端要自己換新的
const id = tokens.access_token.split('_')[1], before = tokens.access_token
const g = (await db.doc(`oauthGrants/${id}`).get()).data()
await db.doc(`oauthGrants/${id}`).update({ access: g.access.map(a => ({ ...a, exp: 1 })) })
c = await connect()
t('過期會自動換新鑰匙', c.done === null && tokens.access_token !== before, String(c.done))
t('資料庫只有雜湊', !JSON.stringify((await db.collection('oauthGrants').get()).docs.map(d => d.data())).includes(tokens.refresh_token.slice(37)))

const st = await app('/api/oauth?action=status')
t('App 看得到連接', st.body.grants?.length === 1 && st.body.grants[0].kind === 'claude', JSON.stringify(st.body))
// ChatGPT：換成它公布的網址，再走一次
const claude = tokens
Object.assign(provider, { clientMetadataUrl: 'https://chatgpt.com/oauth/client.json', redirectUrl: 'https://chatgpt.com/connector_platform_oauth_redirect', info: undefined, found: undefined })
provider.clientMetadata = { ...provider.clientMetadata, client_name: 'ChatGPT', redirect_uris: [provider.redirectUrl] }
tokens = undefined
c = await connect()
const gpt = await app('/api/oauth?action=authorize', { request: Object.fromEntries(sentTo.searchParams), notes: false, homeZone: 'Asia/Taipei' })
await c.transport.finishAuth(new URL(gpt.body.redirect).searchParams)
c = await connect()
t('ChatGPT 也連得上，看得到行程', c.done === null && text(await c.client.callTool({ name: 'list_trips', arguments: {} })).trips?.length === 1, String(c.done))
// Grok：沒有自己的 client_id，用戶端會自己去註冊
Object.assign(provider, { clientMetadataUrl: undefined, redirectUrl: 'https://grok.com/connectors-oauth-exchange-code/', info: undefined, found: undefined })
provider.clientMetadata = { ...provider.clientMetadata, client_name: 'Grok', redirect_uris: [provider.redirectUrl] }
tokens = undefined
c = await connect()
const grok = await app('/api/oauth?action=authorize', { request: Object.fromEntries(sentTo.searchParams), notes: false, homeZone: 'Asia/Taipei' })
await c.transport.finishAuth(new URL(grok.body.redirect).searchParams)
c = await connect()
t('Grok 會自己註冊，也連得上', provider.info?.client_id === 'grok' && c.done === null && text(await c.client.callTool({ name: 'list_trips', arguments: {} })).trips?.length === 1, String(c.done))
// Grok Bot：註冊時一次送兩個網址，自稱 Cursor
Object.assign(provider, { redirectUrl: 'https://www.cursor.com/agents/mcp/oauth/callback', info: undefined, found: undefined })
provider.clientMetadata = { ...provider.clientMetadata, client_name: 'Cursor', redirect_uris: [provider.redirectUrl, 'http://localhost:8787/callback'] }
tokens = undefined
c = await connect()
const bot = await app('/api/oauth?action=authorize', { request: Object.fromEntries(sentTo.searchParams), notes: false, homeZone: 'Asia/Taipei' })
await c.transport.finishAuth(new URL(bot.body.redirect).searchParams)
c = await connect()
t('Grok Bot 會自己註冊，也連得上', provider.info?.client_id === 'grokbot' && c.done === null && text(await c.client.callTool({ name: 'list_trips', arguments: {} })).trips?.length === 1, String(c.done))
t('四個 App 同時連著', (await app('/api/oauth?action=status')).body.grants.map(g => g.kind).sort().join() === 'chatgpt,claude,grok,grokbot')
tokens = claude
await app('/api/oauth?action=revoke', { id: st.body.grants[0].id })
const gone = await fetch(`${origin}/api/mcp`, { method: 'POST', headers: { authorization: `Bearer ${tokens.access_token}` }, body: '{}' })
t('中斷後馬上失效', gone.status === 401 && gone.headers.get('www-authenticate').includes('resource_metadata='))

if (fail) console.log(seen.join('\n'))
console.log(`\n${pass} 通過，${fail} 失敗`)
process.exit(fail ? 1 : 0)
