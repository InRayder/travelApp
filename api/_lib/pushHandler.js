/**
 * 旅途提醒：/api/push?action=config|subscribe|unsubscribe|test|tick
 *
 * - config（GET）：回傳 VAPID 公鑰，前端訂閱用
 * - subscribe（POST，需登入）：存這台裝置的訂閱，並換成新的提醒清單
 * - unsubscribe（POST，需登入）：刪掉這台裝置的訂閱；沒有其他裝置時也刪掉提醒
 * - test（POST，需登入）：馬上送一則測試通知到這個人的所有裝置
 * - tick（GET/POST，需 CRON_SECRET）：排程每幾分鐘呼叫一次，送出到時間的提醒
 *
 * Firestore（只有 Admin SDK 能讀寫）：
 *   pushSubs/{endpointHash}     { uid, subscription, updatedAt }
 *   pushReminders/{uid}_{id}    { uid, at(毫秒), kind, title, body, url, lat?, lng?, date? }
 */
import * as webpush from 'web-push'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { endpointId, fetchWeather, sanitizeReminders, sanitizeSubscription, weatherLine } from './pushCore.js'

function send(res, status, body) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(status).json(body)
}

function vapid() {
    const publicKey = process.env.VAPID_PUBLIC_KEY || ''
    const privateKey = process.env.VAPID_PRIVATE_KEY || ''
    const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com'
    if (!publicKey || !privateKey) throw new RequestError(503, 'not_configured', '旅途提醒尚未設定（Vercel 需要 VAPID_PUBLIC_KEY、VAPID_PRIVATE_KEY）')
    return { publicKey, privateKey, subject }
}

async function authenticate(req, admin) {
    const header = String(req.headers.authorization || '')
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) throw new RequestError(401, 'unauthenticated', '請先登入')
    try {
        return await admin.verifyIdToken(token)
    } catch {
        throw new RequestError(401, 'unauthenticated', '登入已過期，請重新登入')
    }
}

async function replaceReminders(db, uid, reminders) {
    const old = await db.collection('pushReminders').where('uid', '==', uid).get()
    const batch = db.batch()
    old.docs.forEach(d => batch.delete(d.ref))
    reminders.forEach(r => batch.set(db.doc(`pushReminders/${uid}_${r.id}`), { uid, ...r }))
    await batch.commit()
}

/** 送一則通知給這個人的所有裝置；失效的訂閱（404/410）順手刪掉 */
async function notifyUser(db, uid, payload, keys) {
    const subs = await db.collection('pushSubs').where('uid', '==', uid).get()
    let sent = 0
    await Promise.all(subs.docs.map(async (d) => {
        try {
            await webpush.sendNotification(d.data().subscription, JSON.stringify(payload), {
                vapidDetails: { subject: keys.subject, publicKey: keys.publicKey, privateKey: keys.privateKey },
                TTL: 3600,
                urgency: 'high',
            })
            sent++
        } catch (e) {
            if (e?.statusCode === 404 || e?.statusCode === 410) await d.ref.delete().catch(() => {})
            else console.warn('push failed', e?.statusCode, String(e?.body || e?.message || '').slice(0, 120))
        }
    }))
    return sent
}

async function handleTick(db, keys) {
    const now = Date.now()
    const due = await db.collection('pushReminders').where('at', '<=', now).limit(200).get()
    let sent = 0
    for (const d of due.docs) {
        const r = d.data()
        await d.ref.delete()
        // 超過 30 分鐘才輪到的就不送了（排程停過一陣子時，避免一次跳出一堆過期提醒）
        if (now - r.at > 30 * 60_000) continue
        let body = r.body
        if (r.kind === 'morning' && r.lat != null && r.date) {
            const line = weatherLine(await fetchWeather(r.lat, r.lng, r.date))
            if (line) body = `${line}\n${body}`
        }
        sent += await notifyUser(db, r.uid, { title: r.title, body, url: r.url, tag: r.id }, keys)
    }
    return { due: due.size, sent }
}

export default async function handler(req, res) {
    const action = String(req.query?.action || '')
    const method = req.method || 'GET'
    try {
        if (!['config', 'subscribe', 'unsubscribe', 'test', 'tick'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        const keys = vapid()
        if (action === 'config') return send(res, 200, { publicKey: keys.publicKey })

        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '旅途提醒需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const { db } = admin

        if (action === 'tick') {
            const secret = process.env.CRON_SECRET || ''
            const header = String(req.headers.authorization || '')
            if (!secret || header !== `Bearer ${secret}`) throw new RequestError(401, 'unauthenticated', 'Bad cron secret')
            return send(res, 200, await handleTick(db, keys))
        }

        if (method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')
        const user = await authenticate(req, admin)
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})

        if (action === 'test') {
            const sent = await notifyUser(db, user.uid, { title: '旅途提醒已開啟 ✈️', body: '出門、天氣、記帳提醒會在旅途中準時通知你', url: '/', tag: 'test' }, keys)
            return send(res, 200, { sent })
        }

        const sub = sanitizeSubscription(body.subscription)
        if (!sub) throw new RequestError(400, 'bad_request', '推播訂閱資料不正確')
        const id = await endpointId(sub.endpoint)

        if (action === 'unsubscribe') {
            await db.doc(`pushSubs/${id}`).delete()
            const others = await db.collection('pushSubs').where('uid', '==', user.uid).limit(1).get()
            if (others.empty) await replaceReminders(db, user.uid, [])
            return send(res, 200, { ok: true })
        }

        // subscribe：存訂閱，提醒整份換新
        const reminders = sanitizeReminders(body.reminders)
        await db.doc(`pushSubs/${id}`).set({ uid: user.uid, subscription: sub, updatedAt: FieldValue.serverTimestamp() })
        await replaceReminders(db, user.uid, reminders)
        return send(res, 200, { ok: true, reminders: reminders.length, next: reminders[0]?.at || null })
    } catch (e) {
        if (e instanceof RequestError) return send(res, e.status, { error: e.code, message: e.message })
        console.error('push endpoint error', String(e?.message || e).slice(0, 200))
        return send(res, 500, { error: 'internal', message: `伺服器發生錯誤：${String(e?.message || e).slice(0, 120)}` })
    }
}
