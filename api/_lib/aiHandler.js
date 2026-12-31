/**
 * App 提供的 AI（邀請碼制）。前端呼叫 /api/ai?action=...，一律帶 Firebase 登入憑證：
 *   Authorization: Bearer <Firebase ID token>
 *
 * action：
 * - status    GET   我有沒有開通、今天用了幾次、可用模型、是不是管理者
 * - redeem    POST  { code }  兌換邀請碼
 * - generate  POST  { model, contents, config }  代為呼叫 Gemini（檢查開通與每日上限）
 * - admin     POST  { op, ... }  管理者：邀請碼與使用者管理（AI_ADMIN_EMAILS）
 *
 * Gemini 金鑰只在這裡（環境變數 GEMINI_API_KEY）使用，永遠不會回傳給瀏覽器。
 * Firestore 集合 aiInvites／aiAccess／aiUsage 在 firestore.rules 全面禁止前端讀寫，只有這裡（Admin SDK）能碰。
 */
import { groundingOf } from '../../shared/grounding.js'
import { randomBytes } from 'node:crypto'
import { GoogleGenAI } from '@google/genai'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getAdmin } from './firebaseAdmin.js'
import {
    RequestError, checkQuota, explainGeminiError, inviteProblem, makeInviteCode, normalizeInviteCode, readConfig,
    redactSecrets, sanitizeGenerateRequest, taipeiDayKey, userDailyLimit
} from './aiCore.js'
import { leaveTrash } from './leaveTrash.js'

/** 要比 vercel.json 的 maxDuration（150 秒）短；一般功能由前端先逾時，上網查票券這種才會用到這麼久 */
const GEMINI_TIMEOUT_MS = 140_000

/** 服務帳戶設定哪裡有問題（只說原因，不回傳任何金鑰內容） */
function adminSetupProblem(e) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT || ''
    if (!raw.trim()) return 'Vercel 沒有設定環境變數 FIREBASE_SERVICE_ACCOUNT'
    if (e instanceof SyntaxError) return 'FIREBASE_SERVICE_ACCOUNT 不是完整的 JSON（請貼上下載的服務帳戶 .json 檔全部內容）'
    const msg = String(e?.message || '')
    if (/private_key|PEM|project_id|client_email/i.test(msg)) return 'FIREBASE_SERVICE_ACCOUNT 內容不完整（缺 private_key、client_email 或 project_id）'
    return 'Firebase 服務帳戶無法初始化'
}

/** 把常見的伺服器錯誤翻成看得懂的原因 */
export function explainInternal(detail) {
    const d = String(detail || '')
    if (/PERMISSION_DENIED|permission/i.test(d)) return '服務帳戶沒有 Firestore 權限，或不是這個 Firebase 專案的服務帳戶'
    if (/Cloud Firestore API has not been used|SERVICE_DISABLED/i.test(d)) return '這個 Google Cloud 專案沒有啟用 Firestore'
    if (/NOT_FOUND.*database|database.*does not exist/i.test(d)) return '找不到 Firestore 資料庫'
    if (/invalid_grant|account not found|Invalid JWT/i.test(d)) return '服務帳戶金鑰已失效或被刪除，請重新產生'
    if (/aud|audience|incorrect "aud"/i.test(d)) return '服務帳戶和前端用的不是同一個 Firebase 專案'
    return d.slice(0, 200) || '未知錯誤'
}

function send(res, status, body, extraHeaders = {}) {
    res.setHeader('Cache-Control', 'no-store')
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v)
    res.status(status).json(body)
}

async function authenticate(req, admin) {
    const header = String(req.headers.authorization || '')
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) throw new RequestError(401, 'unauthenticated', '請先登入')
    try {
        return await admin.verifyIdToken(token)
    } catch (e) {
        console.warn('ID token rejected:', e?.code || e?.message)
        throw new RequestError(401, 'unauthenticated', '登入已過期，請重新登入')
    }
}

function isAdmin(user, config) {
    const email = String(user.email || '').toLowerCase()
    return Boolean(email && user.email_verified && config.adminEmails.includes(email))
}

async function getAccess(db, uid) {
    const snap = await db.doc(`aiAccess/${uid}`).get()
    const data = snap.exists ? snap.data() : null
    return data && !data.revoked ? data : null
}

async function handleStatus(db, user, config) {
    const admin = isAdmin(user, config)
    // 管理者不用邀請碼
    const access = admin ? { dailyLimit: null } : await getAccess(db, user.uid)
    const usage = (await db.doc(`aiUsage/${taipeiDayKey()}`).get()).data()
    const limit = userDailyLimit(access, config)
    return {
        available: !config.disabled && config.hasKey,
        hasAccess: Boolean(access),
        isAdmin: admin,
        used: usage?.users?.[user.uid] || 0,
        limit,
        models: config.models,
        defaultModel: config.defaultModel,
    }
}

async function handleRedeem(db, user, body) {
    const code = normalizeInviteCode(body?.code)
    if (!code) throw new RequestError(400, 'bad_code', '邀請碼格式不對，應該是 8 個英數字（例如 ABCD-2345）')
    const inviteRef = db.doc(`aiInvites/${code}`)
    const accessRef = db.doc(`aiAccess/${user.uid}`)
    await db.runTransaction(async (tx) => {
        const [inviteSnap, accessSnap] = await Promise.all([tx.get(inviteRef), tx.get(accessRef)])
        const current = accessSnap.exists ? accessSnap.data() : null
        if (current && !current.revoked) return // 已經開通，不再扣邀請碼次數
        if (current?.revoked) throw new RequestError(403, 'revoked', '你的 AI 使用權已被停用，請聯絡邀請你的人')
        const invite = inviteSnap.exists ? inviteSnap.data() : null
        const problem = inviteProblem(invite)
        if (problem) throw new RequestError(400, 'bad_code', problem)
        tx.update(inviteRef, { uses: FieldValue.increment(1) })
        tx.set(accessRef, {
            email: user.email || '',
            name: user.name || '',
            code,
            dailyLimit: Number.isInteger(invite.dailyLimit) ? invite.dailyLimit : null,
            revoked: false,
            grantedAt: FieldValue.serverTimestamp(),
        })
    })
    return { ok: true }
}

/** 刪除帳號：開通紀錄（email、名字、邀請碼）刪掉。被停用的只留「停用」，不然刪掉再兌換就繞過去了 */
async function handleForget(db, user) {
    const ref = db.doc(`aiAccess/${user.uid}`)
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref)
        if (!snap.exists) return
        if (snap.data().revoked) tx.set(ref, { revoked: true, grantedAt: snap.data().grantedAt || null })
        else tx.delete(ref)
    })
    return { ok: true }
}

/** 先占用一次額度（交易內檢查上限），失敗時再退回 */
async function reserveQuota(db, uid, limit, totalLimit) {
    const ref = db.doc(`aiUsage/${taipeiDayKey()}`)
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref)
        const result = checkQuota(snap.exists ? snap.data() : null, uid, limit, totalLimit)
        if (!result.ok) return result
        tx.set(ref, { total: FieldValue.increment(1), users: { [uid]: FieldValue.increment(1) } }, { merge: true })
        return { ...result, used: result.used + 1, ref }
    })
}

async function refundQuota(ref, uid) {
    try {
        await ref.set({ total: FieldValue.increment(-1), users: { [uid]: FieldValue.increment(-1) } }, { merge: true })
    } catch (e) {
        console.warn('AI quota refund failed', e?.message)
    }
}

async function handleGenerate(db, user, body, config, res) {
    if (config.disabled || !config.hasKey) throw new RequestError(503, 'disabled', 'App 提供的 AI 目前暫停使用')
    const admin = isAdmin(user, config)
    const access = admin ? { dailyLimit: null } : await getAccess(db, user.uid)
    if (!access) throw new RequestError(403, 'no_access', '需要邀請碼才能使用 App 提供的 AI')
    const request = sanitizeGenerateRequest(body, config)

    const limit = userDailyLimit(access, config)
    const quota = await reserveQuota(db, user.uid, limit, config.totalLimit)
    if (!quota.ok) {
        const message = quota.reason === 'user'
            ? `今天的 AI 次數用完了（${quota.used}/${quota.limit}），台灣時間午夜 0 點重置`
            : '今天全站的 AI 次數用完了，台灣時間午夜 0 點重置'
        throw new RequestError(429, 'quota', message)
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS)
    try {
        const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        const result = await client.models.generateContent({
            model: request.model,
            contents: request.contents,
            config: { ...request.config, abortSignal: controller.signal },
        })
        const text = result.text || ''
        const finishReason = result.candidates?.[0]?.finishReason || ''
        const blockReason = result.promptFeedback?.blockReason || (text ? '' : finishReason)
        // finishReason=MAX_TOKENS 代表輸出被截斷（常見於思考用掉太多 token），前端據此改用精簡版重試
        send(res, 200, { text, blockReason, finishReason, model: request.model, used: quota.used, limit: quota.limit, grounding: groundingOf(result) })
    } catch (e) {
        await refundQuota(quota.ref, user.uid)
        const message = redactSecrets(e?.message, [process.env.GEMINI_API_KEY])
        console.error('Gemini call failed', message)
        if (controller.signal.aborted) throw new RequestError(504, 'timeout', 'AI 回應逾時，請稍後再試')
        const [status, code, friendly, reason] = explainGeminiError(message)
        console.error('Gemini error reason:', code, request.model, reason)
        // 管理者直接看到原因（不含金鑰），不用翻 Vercel log；一般使用者只看到簡短說明
        throw new RequestError(status, code, admin && reason ? `${friendly}（管理者看得到的原因：${reason}）` : friendly)
    } finally {
        clearTimeout(timer)
    }
}

const toIso = (v) => (v?.toDate ? v.toDate().toISOString() : v || null)

async function handleAdmin(db, user, body, config) {
    if (!isAdmin(user, config)) throw new RequestError(403, 'forbidden', '只有管理者可以使用')
    const op = body?.op
    if (op === 'listInvites') {
        const snap = await db.collection('aiInvites').orderBy('createdAt', 'desc').limit(200).get()
        return {
            invites: snap.docs.map(d => {
                const v = d.data()
                return { code: d.id, label: v.label || '', uses: v.uses || 0, maxUses: v.maxUses || 0, dailyLimit: v.dailyLimit ?? null, revoked: !!v.revoked, expiresAt: toIso(v.expiresAt), createdAt: toIso(v.createdAt) }
            })
        }
    }
    if (op === 'createInvite') {
        const maxUses = Math.max(0, Math.min(1000, Number.parseInt(body.maxUses, 10) || 0))
        const days = Math.max(0, Math.min(365, Number.parseInt(body.expiresInDays, 10) || 0))
        const dailyLimit = body.dailyLimit === null || body.dailyLimit === '' || body.dailyLimit === undefined ? null : Math.max(0, Math.min(1000, Number.parseInt(body.dailyLimit, 10) || 0))
        let code = ''
        for (let i = 0; i < 5 && !code; i++) {
            const candidate = makeInviteCode(randomBytes)
            if (!(await db.doc(`aiInvites/${candidate}`).get()).exists) code = candidate
        }
        if (!code) throw new RequestError(500, 'retry', '產生邀請碼失敗，請再試一次')
        await db.doc(`aiInvites/${code}`).set({
            label: String(body.label || '').slice(0, 60),
            maxUses,
            uses: 0,
            dailyLimit,
            revoked: false,
            expiresAt: days ? Timestamp.fromMillis(Date.now() + days * 86_400_000) : null,
            createdAt: FieldValue.serverTimestamp(),
            createdBy: user.uid,
        })
        return { code }
    }
    if (op === 'revokeInvite') {
        const code = normalizeInviteCode(body.code)
        if (!code) throw new RequestError(400, 'bad_code', '邀請碼格式不對')
        await db.doc(`aiInvites/${code}`).update({ revoked: true })
        return { ok: true }
    }
    if (op === 'listUsers') {
        const [accessSnap, usageSnap] = await Promise.all([
            db.collection('aiAccess').orderBy('grantedAt', 'desc').limit(500).get(),
            db.doc(`aiUsage/${taipeiDayKey()}`).get(),
        ])
        const usage = usageSnap.data() || {}
        return {
            total: usage.total || 0,
            totalLimit: config.totalLimit,
            perUserLimit: config.perUserLimit,
            users: accessSnap.docs.map(d => {
                const v = d.data()
                return { uid: d.id, email: v.email || '', name: v.name || '', code: v.code || '', dailyLimit: v.dailyLimit ?? null, revoked: !!v.revoked, usedToday: usage.users?.[d.id] || 0, grantedAt: toIso(v.grantedAt) }
            })
        }
    }
    if (op === 'updateUser') {
        const uid = String(body.uid || '')
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new RequestError(400, 'bad_request', '使用者代號錯誤')
        const patch = {}
        if (body.revoked !== undefined) patch.revoked = !!body.revoked
        if (body.dailyLimit !== undefined) {
            patch.dailyLimit = body.dailyLimit === null || body.dailyLimit === '' ? null : Math.max(0, Math.min(1000, Number.parseInt(body.dailyLimit, 10) || 0))
        }
        await db.doc(`aiAccess/${uid}`).update(patch)
        return { ok: true }
    }
    if (op === 'deleteUser') {
        // 刪除開通紀錄，連同他用的邀請碼一起刪掉、今天用量歸零：之後可以重新發一組不同額度的邀請碼給他
        const uid = String(body.uid || '')
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new RequestError(400, 'bad_request', '使用者代號錯誤')
        const accessRef = db.doc(`aiAccess/${uid}`)
        const snap = await accessRef.get()
        if (!snap.exists) throw new RequestError(404, 'not_found', '找不到這個人')
        const code = normalizeInviteCode(snap.data().code)
        const batch = db.batch()
        batch.delete(accessRef)
        if (code && body.deleteInvite !== false) batch.delete(db.doc(`aiInvites/${code}`))
        // 今天的個人用量歸零：重新開通後從 0 開始算（全站總量 total 照實保留，避免超出整體上限）
        batch.set(db.doc(`aiUsage/${taipeiDayKey()}`), { users: { [uid]: FieldValue.delete() } }, { merge: true })
        await batch.commit()
        return { ok: true, deletedInvite: code && body.deleteInvite !== false ? code : null }
    }
    throw new RequestError(400, 'bad_request', '未知的管理操作')
}

export default async function handler(req, res) {
    const action = String(req.query?.action || '')
    const method = req.method || 'GET'
    try {
        if (!['status', 'redeem', 'generate', 'admin', 'forget', 'leaveTrash'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        if (action === 'status' ? method !== 'GET' : method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')
        const config = readConfig()
        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', `App 提供的 AI 尚未設定完成：${adminSetupProblem(e)}`)
        }
        const user = await authenticate(req, admin)
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
        if (action === 'status') return send(res, 200, await handleStatus(admin.db, user, config))
        if (action === 'redeem') return send(res, 200, await handleRedeem(admin.db, user, body))
        if (action === 'forget') return send(res, 200, await handleForget(admin.db, user))
        // 跟 AI 無關，放這裡是因為 Vercel 的函式數量有上限
        if (action === 'leaveTrash') return send(res, 200, await leaveTrash(admin.db, user.uid, body))
        if (action === 'admin') return send(res, 200, await handleAdmin(admin.db, user, body, config))
        return await handleGenerate(admin.db, user, body, config, res)
    } catch (e) {
        if (e instanceof RequestError) return send(res, e.status, { error: e.code, message: e.message })
        const detail = redactSecrets(e?.message, [process.env.GEMINI_API_KEY])
        console.error('AI endpoint error', detail)
        return send(res, 500, { error: 'internal', message: `伺服器發生錯誤：${explainInternal(detail)}` })
    }
}
