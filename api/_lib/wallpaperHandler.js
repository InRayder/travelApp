/**
 * iPhone 每天自動換的桌布：/api/wallpaper
 *
 * - GET ?key=…：iPhone 的「捷徑」每天來抓，回傳今天的桌布（JPEG）。不用登入，鑰匙就是權限。
 *   自己挑哪一趟：正在走的 → 快出發的（第一天）→ 剛結束的（最後一天）。退出的行程馬上就看不到
 * - POST ?action=create（需登入）：建一條網址；renew 為 true 時先作廢原本的
 * - POST ?action=update（需登入）：換款式，網址不變
 * - POST ?action=list（需登入）：我的網址，和上次什麼時候來抓
 * - POST ?action=revoke（需登入）：全部作廢
 *
 * Firestore（只有 Admin SDK 能讀寫，firestore.rules 的「其他一律禁止」已涵蓋）：
 *   wallpaperFeeds/{鑰匙的 sha256}  { uid, style, w, h, homeZone, createdAt, usedAt, day, hits }
 * 只存雜湊，資料庫外流也拼不回網址。圖上只有時間、站名、城市和日期，見 src/utils/wallpaper.ts。
 */
import { createHash, randomBytes } from 'node:crypto'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError, taipeiDayKey } from './aiCore.js'
import { authenticate } from './authenticate.js'
import { overLimit } from './dailyLimit.js'
import { pickTrip, tripClock } from './lineCore.js'
import { myTrips } from './myTrips.js'
import { renderWallpaper, STYLES } from './wallpaperArt.js'
import { HOME_ZONE, validTimeZone } from '../../shared/reminders.js'

const KEY = /^[A-Za-z0-9_-]{43}$/
export const MAX_LINKS = 3
/** 一條網址一天最多畫幾次：平常一天一兩次，擋一直狂抓的 */
export const MAX_HITS = 60

const hashKey = (key) => createHash('sha256').update(key).digest('hex')
const styleOf = (v) => (STYLES.includes(v) ? v : STYLES[0])
/** 桌布大小：直的手機比例才收，其他用常見的大小 */
export function sizeOf(w, h) {
    const ok = Number.isInteger(w) && Number.isInteger(h) && w >= 600 && w <= 1500 && h / w >= 1.6 && h / w <= 2.4
    return ok ? { w, h } : { w: 1206, h: 2622 }
}

function send(res, status, body) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(status).json(body)
}

function sendText(res, status, text) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.status(status).send(text)
}

/** 今天要畫哪一天 */
export function pickDay(trips, now, homeZone) {
    const trip = pickTrip(trips, now, homeZone)
    if (!trip) return null
    const { index, phase } = tripClock(trip, now, homeZone)
    const at = phase === 'before' ? 0 : phase === 'after' ? trip.days.length - 1 : index
    return { day: trip.days[at], index: at }
}

async function serveImage(res, db, key, now = Date.now()) {
    const gone = () => sendText(res, 404, '這條桌布網址已經失效，請到 Easy Trip 重新複製')
    if (!KEY.test(key)) return gone()
    const ref = db.doc(`wallpaperFeeds/${hashKey(key)}`)
    const feed = (await ref.get()).data()
    if (!feed) return gone()
    const day = taipeiDayKey(new Date(now)), hits = feed.day === day ? feed.hits || 0 : 0
    if (hits >= MAX_HITS) return sendText(res, 429, '今天抓太多次了，明天再試')
    // 剛好同時被中斷時 update 會失敗，不會把刪掉的鑰匙寫回來
    await ref.update({ day, hits: hits + 1, usedAt: now }).catch(() => {})
    const [trips, closet] = await Promise.all([myTrips(db, feed.uid, now, 1), db.doc(`users/${feed.uid}/collection/_wardrobe`).get()])
    const pick = pickDay(trips, now, feed.homeZone)
    if (!pick) return sendText(res, 404, '還沒有填好日期的行程')
    const image = await renderWallpaper({ style: styleOf(feed.style), ...sizeOf(feed.w, feed.h), ...pick, wardrobe: closet.data() })
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'image/jpeg')
    res.setHeader('Content-Disposition', 'inline; filename="easy-trip.jpg"')
    res.setHeader('X-Robots-Tag', 'noindex')
    return res.status(200).send(image)
}

const myLinks = async (db, uid) => (await db.collection('wallpaperFeeds').where('uid', '==', uid).get()).docs

async function createLink(db, uid, body, now = Date.now()) {
    if (await overLimit(db, uid, 'wallpaper')) throw new RequestError(429, 'quota', '今天建立太多次了，明天再試')
    const mine = await myLinks(db, uid)
    if (body.renew === true) await Promise.all(mine.map(d => d.ref.delete()))
    else if (mine.length >= MAX_LINKS) throw new RequestError(409, 'too_many', `最多 ${MAX_LINKS} 條桌布網址，先到「設定 → 已連接的服務」中斷再建`)
    const key = randomBytes(32).toString('base64url'), id = hashKey(key)
    await db.doc(`wallpaperFeeds/${id}`).set({
        uid, style: styleOf(body.style), ...sizeOf(body.w, body.h),
        homeZone: validTimeZone(body.homeZone) ? body.homeZone : HOME_ZONE,
        createdAt: now, usedAt: 0,
    })
    return { id, key }
}

async function updateLink(db, uid, body) {
    const doc = (await myLinks(db, uid)).find(d => d.id === body.id)
    if (!doc) throw new RequestError(404, 'not_found', '這條網址已經中斷了')
    await doc.ref.update({ style: styleOf(body.style) })
    return { ok: true }
}

async function listLinks(db, uid) {
    const docs = await myLinks(db, uid)
    return docs.map(d => ({ id: d.id, style: styleOf(d.data().style), createdAt: d.data().createdAt, usedAt: d.data().usedAt || 0 })).sort((a, b) => b.createdAt - a.createdAt)
}

async function revokeLinks(db, uid) {
    const docs = await myLinks(db, uid)
    await Promise.all(docs.map(d => d.ref.delete()))
    return docs.length
}

export default async function handler(req, res) {
    const method = req.method || 'GET'
    const isImage = method === 'GET' || method === 'HEAD'
    try {
        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '每天自動換桌布需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const { db } = admin
        if (isImage) return await serveImage(res, db, String(req.query?.key || ''))

        const action = String(req.query?.action || '')
        if (!['create', 'update', 'list', 'revoke'].includes(action)) throw new RequestError(404, 'not_found', 'Not found')
        if (method !== 'POST') throw new RequestError(405, 'method', 'Method not allowed')
        const { uid } = await authenticate(req.headers.authorization, admin)
        const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {}
        if (action === 'create') return send(res, 200, await createLink(db, uid, body))
        if (action === 'update') return send(res, 200, await updateLink(db, uid, body))
        if (action === 'list') return send(res, 200, { links: await listLinks(db, uid) })
        return send(res, 200, { revoked: await revokeLinks(db, uid) })
    } catch (e) {
        if (!(e instanceof RequestError)) console.error('wallpaper endpoint error', String(e?.message || e).slice(0, 200))
        if (isImage) return sendText(res, 503, '桌布暫時畫不出來，稍後再試')
        if (e instanceof RequestError) return send(res, e.status, { error: e.code, message: e.message })
        return send(res, 500, { error: 'internal', message: '伺服器發生錯誤，請再試一次' })
    }
}
