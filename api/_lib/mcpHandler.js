/**
 * AI 聊天 App 的連接器：/api/mcp
 *
 * - 沒有 action：MCP（Claude、ChatGPT 來用的）。先驗鑰匙，再交給官方 SDK；工具在 mcpTools.js
 * - POST ?action=proposals（需登入）：等著看的修改
 * - POST ?action=take（需登入）：套用或不要之前先拿掉，App 拿到 ok 才改行程
 *
 * 登入授權在 oauthHandler.js，修改存在哪裡見 proposals.js。每次呼叫都重新確認是不是行程成員。
 */
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { authenticate } from './authenticate.js'
import { overLimit } from './dailyLimit.js'
import { json, originOf, readAccess } from './oauthHandler.js'
import { INSTRUCTIONS, TOOLS, ToolError } from './mcpTools.js'
import { listProposals, takeProposal } from './proposals.js'
import { MCP_PATH, SCOPES } from '../../shared/connector.js'

const failed = (text) => ({ isError: true, content: [{ type: 'text', text }] })

/** 每個請求一個伺服器，只放這個人同意過的工具 */
function buildServer({ authInfo }) {
    const ctx = authInfo.extra
    const server = new McpServer({ name: 'easy-trip', title: 'Easy Trip', version: '1.0.0' }, { instructions: INSTRUCTIONS, capabilities: { tools: { listChanged: false } } })
    for (const t of TOOLS.filter(t => ctx.grant.scopes.includes(t.scope))) {
        server.registerTool(t.name, t.config, async (args) => {
            try {
                if (await overLimit(ctx.db, ctx.grant.uid, 'mcp')) return failed('今天用太多次了，明天再試。')
                return { content: [{ type: 'text', text: JSON.stringify(await t.run(args, ctx)) }] }
            } catch (e) {
                if (e instanceof ToolError) return failed(e.message)
                console.error('mcp tool error', t.name, String(e?.message || e).slice(0, 200))
                return failed('Easy Trip 現在讀不到資料，等一下再試。')
            }
        })
    }
    return server
}
// 工具清單不會中途變，不讓它開著長連線等通知
const mcp = createMcpHandler(buildServer, { maxSubscriptions: 0, onerror: e => console.warn('mcp:', String(e?.message || e).slice(0, 200)) })

async function serve(request) {
    const origin = originOf(request), now = Date.now(), { db } = getAdmin()
    const meta = `resource_metadata="${origin}/.well-known/oauth-protected-resource${MCP_PATH}"`
    const grant = await readAccess(db, request.headers.get('authorization'), origin + MCP_PATH, now)
    if (!grant) {
        const sent = request.headers.has('authorization') ? 'error="invalid_token", ' : ''
        return json(401, { error: 'invalid_token' }, { 'WWW-Authenticate': `Bearer ${sent}${meta}` })
    }
    if (request.method !== 'POST') return json(405, { error: 'method' }, { Allow: 'POST' })
    let body
    try {
        body = await request.json()
    } catch {
        return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
    }
    // 用到還沒同意的工具：回 403，對方會請使用者再同意一次
    const names = [body].flat().filter(m => m?.method === 'tools/call').map(m => m.params?.name)
    const need = TOOLS.find(t => names.includes(t.name) && !grant.scopes.includes(t.scope))
    if (need) {
        const scope = [...new Set([SCOPES.read, ...grant.scopes, need.scope])].join(' ')
        return json(403, { error: 'insufficient_scope' }, { 'WWW-Authenticate': `Bearer error="insufficient_scope", scope="${scope}", ${meta}` })
    }
    const res = await mcp.fetch(new Request(request.url, { method: 'POST', headers: request.headers }), {
        parsedBody: body, authInfo: { token: '', clientId: grant.clientId, scopes: grant.scopes, extra: { db, grant, origin, now } },
    })
    res.headers.set('Cache-Control', 'no-store')
    return res
}

export default async function handler(request) {
    try {
        const action = new URL(request.url).searchParams.get('action') || ''
        if (!action) return await serve(request)
        if (!['proposals', 'take'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        if (request.method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')
        const admin = getAdmin(), { uid } = await authenticate(request.headers.get('authorization'), admin)
        if (action === 'proposals') return json(200, { proposals: await listProposals(admin.db, uid, Date.now()) })
        const id = String((JSON.parse(await request.text() || '{}') || {}).id || '')
        if (!/^[a-f0-9]{32}$/.test(id)) throw new RequestError(400, 'bad_request', '沒有指定是哪一個')
        if (!await takeProposal(admin.db, uid, id)) throw new RequestError(404, 'not_found', '這個修改已經處理過了')
        return json(200, { ok: true })
    } catch (e) {
        if (e instanceof RequestError) return json(e.status, { error: e.code, message: e.message })
        console.error('mcp endpoint error', String(e?.message || e).slice(0, 200))
        return json(500, { error: 'server_error', message: '伺服器發生錯誤，請再試一次' })
    }
}
