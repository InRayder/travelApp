/**
 * AI 聊天 App 連接器的登入授權（OAuth 2.1，只給 shared/connector.js 列的 App 用）
 *
 * 聊天 App 來問的：
 * - GET /.well-known/oauth-protected-resource[/api/mcp]：連接器由誰授權
 * - GET /.well-known/oauth-authorization-server：授權頁、換鑰匙的網址
 * - POST /api/oauth/token：用授權碼或更新鑰匙換一組新的
 * - POST /api/oauth/register：Grok、Grok Bot 要先註冊；只認得名單上的 App，回固定的編號
 * App 來問的（需登入）：
 * - POST ?action=authorize：在授權頁按了「允許」，產生一次性的授權碼
 * - POST ?action=status：連了哪些 App、有幾個修改等著看
 * - POST ?action=revoke：中斷一個（id）或全部（all）
 *
 * Firestore（只有 Admin SDK 能讀寫，firestore.rules 的「其他一律禁止」已涵蓋）：
 *   oauthCodes/{授權碼的 sha256}  { uid, clientId, kind, redirectUri, challenge, scopes, resource, notes, homeZone, expiresAt }
 *   oauthGrants/{編號}  { uid, clientId, kind, scopes, resource, notes, homeZone, createdAt, usedAt, expiresAt, access: [{hash, exp}], refresh: [{hash, usedAt}] }
 * 鑰匙只存雜湊。更新鑰匙用過就換新的；舊的又被拿來用，代表可能外流，整個連接作廢。
 */
import { createHash, randomBytes } from 'node:crypto'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { authenticate } from './authenticate.js'
import { overLimit } from './dailyLimit.js'
import { countProposals, dropProposals } from './proposals.js'
import { ALL_SCOPES, MCP_PATH, callbackUrl, readAuthRequest, registerClient } from '../../shared/connector.js'
import { HOME_ZONE, validTimeZone } from '../../shared/reminders.js'

export const CODE_MS = 5 * 60_000
export const ACCESS_MS = 60 * 60_000
/** 這麼久沒用就要重新連接 */
export const GRANT_MS = 90 * 86400_000
/** 兩個請求同時更新，或回應在路上掉了：這段時間內舊的更新鑰匙還能再用一次 */
export const REUSE_GRACE_MS = 60_000
/** 網頁、手機、電腦版共用一個連接；Claude Code 每台電腦各一個。不同 App 可以同時連 */
const MAX_GRANTS = { claude: 1, chatgpt: 1, grok: 1, grokbot: 1, code: 5 }
const USED_EVERY_MS = 60 * 60_000

const TOKEN = /^et([ar])_([a-f0-9]{32})_[A-Za-z0-9_-]{43}$/
const hash = (s) => createHash('sha256').update(s).digest('hex')
const secret = () => randomBytes(32).toString('base64url')

/** 對外的網址一律用 https；本機測試除外 */
export const originOf = (request) => {
    const { origin, hostname } = new URL(request.url)
    return hostname === 'localhost' || hostname === '127.0.0.1' ? origin : origin.replace(/^http:/, 'https:')
}
export const json = (status, body, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/** 發一組新鑰匙，回傳要給對方的和要存的 */
function issue(id, grant, now) {
    const access = `eta_${id}_${secret()}`, refresh = `etr_${id}_${secret()}`
    return {
        reply: { access_token: access, token_type: 'Bearer', expires_in: ACCESS_MS / 1000, refresh_token: refresh, scope: grant.scopes.join(' ') },
        keep: {
            access: [...(grant.access || []).filter(a => a.exp > now), { hash: hash(access), exp: now + ACCESS_MS }].slice(-4),
            refresh: [...(grant.refresh || []), { hash: hash(refresh), usedAt: 0 }].slice(-8),
            usedAt: now, expiresAt: now + GRANT_MS,
        },
    }
}

/** 連接器收到的鑰匙是誰的；不對或過期回 null */
export async function readAccess(db, authorization, resource, now) {
    const token = /^Bearer (\S+)$/i.exec(String(authorization || ''))?.[1] || ''
    const m = TOKEN.exec(token)
    if (m?.[1] !== 'a') return null
    const ref = db.doc(`oauthGrants/${m[2]}`), grant = (await ref.get()).data()
    const h = hash(token)
    if (!grant || grant.resource !== resource || grant.expiresAt < now || !grant.access.some(a => a.hash === h && a.exp > now)) return null
    // 剛好同時被中斷時 update 會失敗，不會把刪掉的寫回來
    if (now - grant.usedAt > USED_EVERY_MS) await ref.update({ usedAt: now }).catch(() => {})
    return { ...grant, id: m[2] }
}

const grantError = (error, error_description) => json(400, { error, error_description })
const badGrant = () => grantError('invalid_grant', 'The code or refresh token is invalid, expired or already used')

async function useCode(db, body, now) {
    const ref = db.doc(`oauthCodes/${hash(body.get('code') || '')}`), id = randomBytes(16).toString('hex')
    const done = await db.runTransaction(async tx => {
        const c = (await tx.get(ref)).data()
        if (!c) return null
        // 不管對不對都只能試一次
        tx.delete(ref)
        const verifier = body.get('code_verifier') || ''
        const ok = c.expiresAt > now && c.clientId === body.get('client_id') && c.redirectUri === body.get('redirect_uri')
            && /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) && createHash('sha256').update(verifier).digest('base64url') === c.challenge
        if (!ok) return null
        const { uid, clientId, kind, scopes, resource, notes, homeZone } = c
        const base = { uid, clientId, kind, scopes, resource, notes, homeZone, createdAt: now }
        const { reply, keep } = issue(id, base, now)
        tx.set(db.doc(`oauthGrants/${id}`), { ...base, ...keep })
        return { reply, base }
    })
    if (!done) return badGrant()
    // 重新連接時，舊的那個就不用了
    const { uid, kind, resource } = done.base
    const old = (await myGrants(db, uid)).filter(d => d.id !== id && d.data().kind === kind && d.data().resource === resource)
        .sort((a, b) => b.data().createdAt - a.data().createdAt).slice(MAX_GRANTS[kind] - 1)
    await Promise.all(old.map(d => d.ref.delete()))
    return json(200, done.reply)
}

async function useRefresh(db, body, now) {
    const token = body.get('refresh_token') || '', m = TOKEN.exec(token)
    if (m?.[1] !== 'r') return badGrant()
    const ref = db.doc(`oauthGrants/${m[2]}`), h = hash(token)
    const reply = await db.runTransaction(async tx => {
        const grant = (await tx.get(ref)).data(), used = grant?.refresh.find(r => r.hash === h)
        if (!used || grant.expiresAt < now || grant.clientId !== body.get('client_id')) return null
        if (used.usedAt && now - used.usedAt > REUSE_GRACE_MS) {
            tx.delete(ref)
            return null
        }
        const { reply, keep } = issue(m[2], { ...grant, refresh: grant.refresh.map(r => r.hash === h ? { ...r, usedAt: r.usedAt || now } : r) }, now)
        tx.set(ref, { ...grant, ...keep })
        return reply
    })
    return reply ? json(200, reply) : badGrant()
}

async function token(request, now) {
    if (request.method !== 'POST') return json(405, { error: 'invalid_request' })
    const body = new URLSearchParams(await request.text())
    const { db } = getAdmin()
    const type = body.get('grant_type')
    if (type === 'authorization_code') return useCode(db, body, now)
    if (type === 'refresh_token') return useRefresh(db, body, now)
    return grantError('unsupported_grant_type', 'Use authorization_code or refresh_token')
}

async function register(request) {
    if (request.method !== 'POST') return json(405, { error: 'invalid_request' })
    const body = await request.json().catch(() => null)
    const client = registerClient(body?.redirect_uris)
    if (!client) return grantError('invalid_redirect_uri', 'Only Claude, ChatGPT, Grok and Grok Bot can connect')
    return json(201, { ...client, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: ALL_SCOPES.join(' ') })
}

const resourceInfo = (origin) => ({
    resource: origin + MCP_PATH, authorization_servers: [origin], scopes_supported: ALL_SCOPES,
    bearer_methods_supported: ['header'], resource_name: 'Easy Trip',
})
const serverInfo = (origin) => ({
    issuer: origin, authorization_endpoint: `${origin}/connect`, token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    scopes_supported: ALL_SCOPES, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    // 這兩項都要有，Claude 和 ChatGPT 才會用自己的網址當 client_id，不用另外註冊
    token_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true,
    code_challenge_methods_supported: ['S256'], authorization_response_iss_parameter_supported: true,
})

const myGrants = async (db, uid) => (await db.collection('oauthGrants').where('uid', '==', uid).get()).docs

async function authorize(db, uid, body, origin, now) {
    const req = readAuthRequest(body.request, origin)
    if (req.error) throw new RequestError(400, 'bad_request', req.error)
    if (await overLimit(db, uid, 'connect')) throw new RequestError(429, 'quota', '今天試太多次了，明天再試')
    // 沒走完的授權碼順手清掉
    const old = await db.collection('oauthCodes').where('uid', '==', uid).get()
    await Promise.all(old.docs.map(d => d.ref.delete()))
    const code = secret(), { clientId, kind, redirectUri, challenge, resource } = req
    await db.doc(`oauthCodes/${hash(code)}`).set({
        uid, clientId, kind, redirectUri, challenge, resource,
        scopes: req.scopes.filter(s => !(Array.isArray(body.without) && body.without.includes(s)) || s === ALL_SCOPES[0]),
        notes: body.notes === true, homeZone: validTimeZone(body.homeZone) ? body.homeZone : HOME_ZONE, expiresAt: now + CODE_MS,
    })
    return { redirect: callbackUrl(req, origin, { code }) }
}

async function status(db, uid, now) {
    const docs = await myGrants(db, uid), dead = docs.filter(d => d.data().expiresAt < now)
    await Promise.all(dead.map(d => d.ref.delete()))
    return {
        grants: docs.filter(d => !dead.includes(d)).map(d => {
            const { kind, scopes, notes, createdAt, usedAt } = d.data()
            return { id: d.id, kind, scopes, notes, createdAt, usedAt }
        }).sort((a, b) => b.createdAt - a.createdAt),
        proposals: await countProposals(db, uid, now),
    }
}

/** 中斷後它提的修改也一起清掉 */
async function revoke(db, uid, body) {
    const id = String(body.id || '')
    if (body.all !== true && !id) throw new RequestError(400, 'bad_request', '沒有指定要中斷哪一個')
    const docs = (await myGrants(db, uid)).filter(d => body.all === true || d.id === id)
    await Promise.all(docs.map(d => d.ref.delete()))
    await dropProposals(db, uid, body.all === true ? null : id)
    if (body.all === true) {
        const codes = await db.collection('oauthCodes').where('uid', '==', uid).get()
        await Promise.all(codes.docs.map(d => d.ref.delete()))
    }
    return { revoked: docs.length }
}

/** Vercel 轉過來時，網址可能是原本的，也可能是轉過的，兩種都認 */
function actionOf(url) {
    if (url.pathname.includes('/oauth-protected-resource')) return 'resource'
    if (url.pathname.includes('/oauth-authorization-server')) return 'server'
    return url.searchParams.get('action') || /^\/api\/oauth\/([a-z]+)$/.exec(url.pathname)?.[1] || ''
}

export default async function handler(request) {
    try {
        const action = actionOf(new URL(request.url)), origin = originOf(request), now = Date.now()
        if (action === 'resource') return json(200, resourceInfo(origin))
        if (action === 'server') return json(200, serverInfo(origin))
        if (action === 'token') return await token(request, now)
        if (action === 'register') return await register(request)
        if (!['authorize', 'status', 'revoke'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        if (request.method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')

        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '連接聊天 App 需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const { uid } = await authenticate(request.headers.get('authorization'), admin)
        const body = JSON.parse(await request.text() || '{}') || {}
        if (action === 'authorize') return json(200, await authorize(admin.db, uid, body, origin, now))
        if (action === 'status') return json(200, await status(admin.db, uid, now))
        return json(200, await revoke(admin.db, uid, body))
    } catch (e) {
        if (e instanceof RequestError) return json(e.status, { error: e.code, message: e.message })
        console.error('oauth endpoint error', String(e?.message || e).slice(0, 200))
        return json(500, { error: 'server_error', message: '伺服器發生錯誤，請再試一次' })
    }
}
