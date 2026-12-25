/**
 * 行程行事曆：/api/calendar
 *
 * - GET ?key=…：行事曆軟體定時來抓，回傳 .ics。不用登入，鑰匙就是權限；
 *   每次都確認建立的人還是這趟的成員，不是了就刪掉鑰匙
 * - POST ?action=create（需登入、是行程成員）：建一條網址；renew 為 true 時先作廢這趟原本的
 * - POST ?action=update（需登入）：改一條網址要不要放備註，網址不變
 * - POST ?action=list（需登入）：我建立的網址（設定「已連接的服務」）
 * - POST ?action=revoke（需登入）：作廢一條（id）、一趟的全部（tripId），或我的全部（all）
 *
 * Firestore（只有 Admin SDK 能讀寫，firestore.rules 的「其他一律禁止」已涵蓋）：
 *   calendarFeeds/{鑰匙的 sha256}  { uid, tripId, notes, device, homeZone, createdAt, usedAt }
 * 只存雜湊，資料庫外流也拼不回網址。能放進行事曆的欄位見 shared/takeout.js。
 */
import { createHash, randomBytes } from 'node:crypto'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { overLimit } from './dailyLimit.js'
import { tripFromDocs } from './pushCore.js'
import { tripToIcs } from '../../shared/takeout.js'
import { HOME_ZONE, validTimeZone } from '../../shared/reminders.js'

const KEY = /^[A-Za-z0-9_-]{43}$/
const FEED_ID = /^[a-f0-9]{64}$/
const TRIP_ID = /^[A-Za-z0-9_-]{1,80}$/
const DEVICES = ['iphone', 'android', 'computer']
/** 一趟最多幾條、一個人最多幾條 */
export const MAX_PER_TRIP = 5
export const MAX_PER_USER = 40
/** 行事曆軟體可能每幾分鐘就來抓，「上次使用」不用每次都寫 */
const USED_EVERY_MS = 60 * 60_000

const hashKey = (key) => createHash('sha256').update(key).digest('hex')

function send(res, status, body) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(status).json(body)
}

function sendText(res, status, text) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.status(status).send(text)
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

/** 行程主文件；不存在或這個人不是成員回傳 null */
async function memberTrip(db, tripId, uid) {
    const snap = await db.doc(`trips/${tripId}`).get()
    const data = snap.exists ? snap.data() : null
    return (data?.memberIds || []).includes(uid) ? data : null
}

/** 行事曆軟體來抓。資料庫出錯要回 503，回 404 有些軟體會把整份行事曆拿掉 */
async function serveFeed(res, db, key, now = Date.now()) {
    const gone = () => sendText(res, 404, '這條行事曆網址已經失效')
    if (!KEY.test(key)) return gone()
    const ref = db.doc(`calendarFeeds/${hashKey(key)}`)
    const feed = (await ref.get()).data()
    if (!feed) return gone()
    const main = await memberTrip(db, feed.tripId, feed.uid)
    if (!main) {
        await ref.delete()
        return gone()
    }
    const days = await db.collection(`trips/${feed.tripId}/days`).get()
    const trip = tripFromDocs(main, days.docs.map(d => d.data()))
    // 沒設定目的地的舊行程視為日本，跟前端一樣
    const ics = tripToIcs({ ...trip, destinationId: trip.destinationId || 'jp' }, { tripId: feed.tripId, notes: feed.notes === true, now, homeZone: feed.homeZone })
    // 剛好同時被中斷時 update 會失敗，不會把刪掉的鑰匙寫回來
    if (now - (feed.usedAt || 0) > USED_EVERY_MS) await ref.update({ usedAt: now }).catch(() => {})
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
    res.setHeader('Content-Disposition', 'inline; filename="easy-trip.ics"')
    res.setHeader('X-Robots-Tag', 'noindex')
    return res.status(200).send(ics)
}

const myFeeds = async (db, uid) => (await db.collection('calendarFeeds').where('uid', '==', uid).get()).docs

async function createFeed(db, uid, body, now = Date.now()) {
    const tripId = String(body.tripId || '')
    if (!TRIP_ID.test(tripId) || !await memberTrip(db, tripId, uid)) throw new RequestError(403, 'forbidden', '你不是這個行程的成員')
    if (await overLimit(db, uid, 'calendar')) throw new RequestError(429, 'quota', '今天建立太多次了，明天再試')
    let mine = await myFeeds(db, uid)
    const ofTrip = mine.filter(d => d.data().tripId === tripId)
    if (body.renew === true) {
        await Promise.all(ofTrip.map(d => d.ref.delete()))
        mine = mine.filter(d => !ofTrip.includes(d))
    } else if (ofTrip.length >= MAX_PER_TRIP) {
        throw new RequestError(409, 'too_many', `一趟最多 ${MAX_PER_TRIP} 條網址，先到「設定 → 已連接的服務」中斷不用的`)
    }
    if (mine.length >= MAX_PER_USER) throw new RequestError(409, 'too_many', `最多 ${MAX_PER_USER} 條網址，先到「設定 → 已連接的服務」中斷不用的`)
    const key = randomBytes(32).toString('base64url')
    const id = hashKey(key)
    await db.doc(`calendarFeeds/${id}`).set({
        uid, tripId, notes: body.notes === true,
        device: DEVICES.includes(body.device) ? body.device : 'computer',
        homeZone: validTimeZone(body.homeZone) ? body.homeZone : HOME_ZONE,
        createdAt: now, usedAt: 0,
    })
    return { id, key }
}

/** 我的網址；行程刪了、已經退出的順手清掉 */
async function listFeeds(db, uid) {
    const docs = await myFeeds(db, uid)
    const ids = [...new Set(docs.map(d => d.data().tripId))]
    const trips = new Map(await Promise.all(ids.map(async id => [id, await memberTrip(db, id, uid)])))
    const feeds = []
    for (const d of docs) {
        const f = d.data(), trip = trips.get(f.tripId)
        if (!trip) await d.ref.delete()
        else feeds.push({ id: d.id, tripId: f.tripId, title: String(trip.title || '未命名行程'), notes: f.notes === true, device: f.device, createdAt: f.createdAt, usedAt: f.usedAt || 0 })
    }
    return feeds.sort((a, b) => b.createdAt - a.createdAt)
}

async function updateFeed(db, uid, body) {
    const doc = (await myFeeds(db, uid)).find(d => d.id === body.id)
    if (!doc) throw new RequestError(404, 'not_found', '這條網址已經中斷了')
    await doc.ref.update({ notes: body.notes === true })
    return { ok: true }
}

async function revokeFeeds(db, uid, body) {
    const id = String(body.id || ''), tripId = String(body.tripId || '')
    if (body.all !== true && !FEED_ID.test(id) && !TRIP_ID.test(tripId)) throw new RequestError(400, 'bad_request', '沒有指定要中斷哪一條')
    const docs = (await myFeeds(db, uid)).filter(d => body.all === true || d.id === id || (tripId && d.data().tripId === tripId))
    await Promise.all(docs.map(d => d.ref.delete()))
    return docs.length
}

export default async function handler(req, res) {
    const method = req.method || 'GET'
    const isFeed = method === 'GET' || method === 'HEAD'
    try {
        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '行事曆訂閱需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const { db } = admin
        if (isFeed) return await serveFeed(res, db, String(req.query?.key || ''))

        const action = String(req.query?.action || '')
        if (!['create', 'update', 'list', 'revoke'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        if (method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')
        const { uid } = await authenticate(req, admin)
        const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {}
        if (action === 'create') return send(res, 200, await createFeed(db, uid, body))
        if (action === 'update') return send(res, 200, await updateFeed(db, uid, body))
        if (action === 'list') return send(res, 200, { feeds: await listFeeds(db, uid) })
        return send(res, 200, { revoked: await revokeFeeds(db, uid, body) })
    } catch (e) {
        if (!(e instanceof RequestError)) console.error('calendar endpoint error', String(e?.message || e).slice(0, 200))
        if (isFeed) return sendText(res, 503, '行事曆暫時讀不到，稍後會再試')
        if (e instanceof RequestError) return send(res, e.status, { error: e.code, message: e.message })
        return send(res, 500, { error: 'internal', message: '伺服器發生錯誤，請再試一次' })
    }
}
