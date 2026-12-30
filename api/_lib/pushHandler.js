/**
 * 旅途提醒：/api/push?action=config|subscribe|unsubscribe|test|tick
 *
 * - config（GET）：回傳 VAPID 公鑰，前端訂閱用
 * - subscribe（POST，需登入）：存這台裝置的訂閱，並換成新的提醒清單
 * - unsubscribe（POST，需登入）：刪掉這台裝置的訂閱；沒有其他裝置時也刪掉提醒
 * - test（POST，需登入）：馬上送一則測試通知到這個人的所有裝置
 * - tripChanged（POST，需登入、是行程成員）：雲端行程改了，替這趟所有開了提醒的成員重排
 * - notify（POST，需登入、是行程成員）：剛留言、寫日記、加入、結算、約集合，通知同行程的旅伴（pushActivity.js）
 * - tick（GET/POST，需 CRON_SECRET）：排程每幾分鐘呼叫一次，送出 4 分鐘內到時間的提醒；
 *   順便送 LINE 群組的早報（lineMorning.js）；台灣 03:00 那一小時內第一次執行時，順便把所有雲端行程的提醒重排一次
 *
 * Firestore（只有 Admin SDK 能讀寫，firestore.rules 的「其他一律禁止」已涵蓋）：
 *   pushSubs/{endpointHash}     { uid, subscription, updatedAt }
 *   pushReminders/{uid}_{id}    { uid, at(毫秒), kind, title, body, url, lat?, lng?, date? }
 *   pushPrefs/{uid}             { tripId(雲端行程，本機行程為 null), prefs, homeZone, updatedAt }
 *   notifyLog/{...}             { at } 旅伴動態去重複與節流
 *   pushMeta/daily              { date: 上次每日重排的日期（台灣） }
 */
import * as webpush from 'web-push'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { authenticate } from './authenticate.js'
import { dailyRecomputeDue, endpointId, fetchWeather, sanitizeReminders, sanitizeSubscription, tripFromDocs, weatherLine } from './pushCore.js'
import { cleanNotifyLog, notifyActivity } from './pushActivity.js'
import { sendMornings } from './lineMorning.js'
import { buildReminders, destinationTimeZone, HOME_ZONE, normalizePrefs, validTimeZone } from '../../shared/reminders.js'

/** 寧可早一點不要晚：排程最多晚 10 分鐘才跑，所以 4 分鐘內要到的就先送 */
const EARLY_MS = 4 * 60_000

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

/** 給別的功能送旅伴通知用；還沒設定推播就回 null */
export function pushSender(db) {
    let keys
    try { keys = vapid() } catch { return null }
    return (uid, payload) => notifyUser(db, uid, payload, keys)
}

async function handleTick(db, keys) {
    const now = Date.now()
    const due = await db.collection('pushReminders').where('at', '<=', now + EARLY_MS).limit(200).get()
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
    const daily = await dailyRecompute(db, now)
    // 早報送不出去不影響提醒
    const mornings = await sendMornings(db, now).catch(e => { console.error('line mornings failed', String(e?.message || e).slice(0, 200)); return 0 })
    return { due: due.size, sent, ...(mornings ? { mornings } : {}), ...(daily ? { recomputed: daily } : {}) }
}

/** 讀雲端行程（主文件＋每天），不存在回傳 null */
async function loadTrip(db, tripId) {
    const main = await db.doc(`trips/${tripId}`).get()
    if (!main.exists) return null
    const days = await db.collection(`trips/${tripId}/days`).get()
    return tripFromDocs(main.data(), days.docs.map(d => d.data()))
}

/** 替這趟行程所有開了提醒的成員重排；不再是成員（或行程刪了）的清掉 */
async function recomputeTrip(db, tripId, now = Date.now()) {
    const prefsSnap = await db.collection('pushPrefs').where('tripId', '==', tripId).get()
    if (prefsSnap.empty) return 0
    const trip = await loadTrip(db, tripId)
    // 在回收桶：先停掉提醒，偏好留著，還原後會重排
    const trashed = !!(await db.doc(`trips/${tripId}`).get()).data()?.trashed
    let users = 0
    for (const d of prefsSnap.docs) {
        const uid = d.id
        const p = d.data()
        if (!trip || !trip.memberIds.includes(uid)) {
            await replaceReminders(db, uid, [])
            if (!trashed) await d.ref.update({ tripId: null })
            continue
        }
        const zone = destinationTimeZone(trip.destinationId, p.homeZone)
        const list = buildReminders(trip.days, trip.startDate, zone, p.prefs, now, { title: trip.title, homeZone: p.homeZone })
        await replaceReminders(db, uid, sanitizeReminders(list, now))
        users++
    }
    return users
}

/** 每天 03:00（台灣）把所有雲端行程的提醒重排一次（補上 60 天外、漏掉的修改） */
async function dailyRecompute(db, now) {
    const meta = db.doc('pushMeta/daily')
    const date = dailyRecomputeDue(now, (await meta.get()).data()?.date)
    if (!date) return null
    await meta.set({ date })
    await cleanNotifyLog(db, now).catch(e => console.warn('clean notifyLog failed', e?.message))
    const prefs = await db.collection('pushPrefs').where('tripId', '!=', null).get()
    const trips = [...new Set(prefs.docs.map(d => d.data().tripId).filter(Boolean))]
    let users = 0
    for (const id of trips) users += await recomputeTrip(db, id, now).catch((e) => { console.warn('recompute failed', id, e?.message); return 0 })
    return { trips: trips.length, users }
}

const TRIP_ID = /^[A-Za-z0-9_-]{1,80}$/

/** 這個人是不是這趟雲端行程的成員 */
async function isMember(db, tripId, uid) {
    if (!TRIP_ID.test(String(tripId || ''))) return false
    const snap = await db.doc(`trips/${tripId}`).get()
    return snap.exists && !snap.data()?.trashed && (snap.data()?.memberIds || []).includes(uid)
}

export default async function handler(req, res) {
    const action = String(req.query?.action || '')
    const method = req.method || 'GET'
    try {
        if (!['config', 'subscribe', 'unsubscribe', 'test', 'tick', 'tripChanged', 'notify', 'forget'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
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
        const user = await authenticate(req.headers.authorization, admin)
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})

        if (action === 'test') {
            const sent = await notifyUser(db, user.uid, { title: '旅途提醒已開啟 ✈️', body: '出門、退房、末班車、預約都會在旅途中準時通知你', url: '/', tag: 'test' }, keys)
            return send(res, 200, { sent })
        }

        if (action === 'tripChanged') {
            const tripId = String(body.tripId || '')
            if (!(await isMember(db, tripId, user.uid))) throw new RequestError(403, 'forbidden', '你不是這個行程的成員')
            return send(res, 200, { ok: true, users: await recomputeTrip(db, tripId) })
        }

        if (action === 'notify') {
            const tripId = String(body.tripId || '')
            const result = TRIP_ID.test(tripId)
                ? await notifyActivity(db, { tripId, uid: user.uid, kind: body.kind, id: body.id }, (uid, payload) => notifyUser(db, uid, payload, keys))
                : null
            if (result === null) throw new RequestError(403, 'forbidden', '你不是這個行程的成員')
            return send(res, 200, result)
        }

        // 刪除帳號：這個人所有裝置的訂閱、排好的提醒和偏好都清掉
        if (action === 'forget') {
            const subs = await db.collection('pushSubs').where('uid', '==', user.uid).get()
            await Promise.all(subs.docs.map(d => d.ref.delete()))
            await replaceReminders(db, user.uid, [])
            await db.doc(`pushPrefs/${user.uid}`).delete()
            return send(res, 200, { ok: true })
        }

        const sub = sanitizeSubscription(body.subscription)
        if (!sub) throw new RequestError(400, 'bad_request', '推播訂閱資料不正確')
        const id = await endpointId(sub.endpoint)

        if (action === 'unsubscribe') {
            await db.doc(`pushSubs/${id}`).delete()
            const others = await db.collection('pushSubs').where('uid', '==', user.uid).limit(1).get()
            if (others.empty) {
                await replaceReminders(db, user.uid, [])
                await db.doc(`pushPrefs/${user.uid}`).delete()
            }
            return send(res, 200, { ok: true })
        }

        // subscribe：存訂閱與偏好，提醒整份換新（雲端行程之後由伺服器依行程重排）
        const reminders = sanitizeReminders(body.reminders)
        const tripId = body.tripId && await isMember(db, String(body.tripId), user.uid) ? String(body.tripId) : null
        const homeZone = validTimeZone(body.homeZone) ? body.homeZone : HOME_ZONE
        await db.doc(`pushSubs/${id}`).set({ uid: user.uid, subscription: sub, updatedAt: FieldValue.serverTimestamp() })
        await db.doc(`pushPrefs/${user.uid}`).set({ tripId, prefs: normalizePrefs(body.prefs), homeZone, updatedAt: FieldValue.serverTimestamp() })
        await replaceReminders(db, user.uid, reminders)
        return send(res, 200, { ok: true, reminders: reminders.length, next: reminders[0]?.at || null })
    } catch (e) {
        if (e instanceof RequestError) return send(res, e.status, { error: e.code, message: e.message })
        console.error('push endpoint error', String(e?.message || e).slice(0, 200))
        return send(res, 500, { error: 'internal', message: `伺服器發生錯誤：${String(e?.message || e).slice(0, 120)}` })
    }
}
