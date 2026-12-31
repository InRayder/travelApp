/**
 * 不登入也能拿的離線版：GET /api/offline?code={邀請碼}
 *
 * - peek=1：只問能不能拿，回傳行程名稱、誰邀請的
 * - version=1：只問現在是哪一版，離線版拿來比對大家有沒有改過
 * - 都沒有：回傳行程內容和版本，手機存成自己的一份，之後不會同步
 *
 * 不用登入，邀請碼就是權限（20 碼亂數）。要邀請還有效、擁有者做連結時有打開 offline、行程沒有封存。
 * 舊的邀請沒有 offline 欄位，一律不給。
 * 內容一欄一欄挑：備註、旅伴、花費、住宿和餐廳等每站填的金額、確認碼、訂房和票券連結、優惠碼、票券照片、清單、攻略筆記都不給。
 * 手機收到後會用 src/utils/sharedTrip.ts 再洗一次。
 */
import { createHash } from 'node:crypto'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { overLimit } from './dailyLimit.js'

const CODE = /^[A-Za-z0-9]{6,64}$/
const EVENT = ['title', 'location', 'lat', 'lng', 'mapUrl', 'local', 'category', 'time', 'endTime', 'duration', 'currency', 'link', 'kind', 'dish', 'linkedGuide']
const LEG = ['type', 'dep', 'arr', 'cost', 'direction', 'line', 'trainNumber', 'platform', 'flightNo', 'depAirport', 'arrAirport', 'company', 'passId', 'fare', 'fareAi', 'duration', 'distanceKm', 'schedules']
const STAY = ['startDate', 'endDate', 'checkIn', 'checkOut']
const GUIDE = ['id', 'color', 'icon', 'desc', 'tags', 'highlights', 'tips', 'original_url', 'thumbnail_url', 'thumbnail_credit', 'thumbnail_page', 'media_type', 'location']
const PASS = ['id', 'name', 'price', 'currency', 'days', 'flexible', 'covers', 'conditions', 'source', 'checkedAt', 'coverKeys']

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o?.[k] !== undefined).map(k => [k, o[k]]))
const list = (v) => Array.isArray(v) ? v : []
/** 自己估的花費不給，只留交通的票價 */
const FARE = ['transport', 'flight']
const stop = (e) => ({
    ...pick(e, FARE.includes(e?.category) ? [...EVENT, 'cost'] : EVENT),
    ...(e?.stayInfo ? { stayInfo: pick(e.stayInfo, STAY) } : {}),
    ...(Array.isArray(e?.transports) ? { transports: e.transports.map(t => pick(t, LEG)) } : {}),
})
const by = (key) => (a, b) => (a[key] ?? 0) - (b[key] ?? 0)

/** 資料庫的文件 → 給出去的那一份 */
export function offlineTrip(main, { days, guides, passes }) {
    return {
        title: main.title || '', startDate: main.startDate || '',
        days: [...days].sort(by('_i')).map(d => ({ events: list(d.events).map(stop) })),
        backups: list(main.backups).map(stop),
        passes: [...passes].sort(by('_o')).map(p => pick(p, PASS)),
        guides: Object.fromEntries([...guides].sort(by('_o')).map(g => [String(g._key || g.id), pick(g, GUIDE)])),
        currency: main.settings?.currency || '', currencies: main.currencies || {},
        ...(main.settings?.destination ? { destination: main.settings.destination } : {}),
    }
}

/** 欄位順序不一樣也算同一版 */
const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v
/** 給出去的內容的指紋。匯率和攻略封面圖 App 會自己更新，不算改過 */
export function versionOf({ currencies: _c, guides, ...trip }) {
    const text = Object.entries(guides).map(([k, { thumbnail_url: _u, thumbnail_credit: _t, thumbnail_page: _p, ...g }]) => [k, g])
    return createHash('sha256').update(JSON.stringify(sorted({ ...trip, guides: text }))).digest('hex').slice(0, 16)
}

const gone = () => new RequestError(404, 'gone', '這個邀請不能用了，請對方再傳一次新的')

async function openInvite(db, code) {
    if (!CODE.test(code)) throw gone()
    const inv = (await db.doc(`invites/${code}`).get()).data()
    if (!inv || inv.revoked === true || !((inv.expiresAt?.toMillis?.() || 0) > Date.now())) throw gone()
    if (inv.offline !== true) throw new RequestError(403, 'login_only', '這個邀請要登入才能看')
    const main = (await db.doc(`trips/${inv.tripId}`).get()).data()
    // 規則只讓擁有者建立邀請；這裡再確認一次，也跟加入一樣，封存後不能用
    if (!main || main.ownerId !== inv.createdBy || main.archivedAt) throw gone()
    return { inv, main }
}

export default async function handler(req, res) {
    const send = (status, body) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('X-Robots-Tag', 'noindex')
        return res.status(status).json(body)
    }
    try {
        if ((req.method || 'GET') !== 'GET') throw new RequestError(405, 'method', 'Method not allowed')
        let db
        try { ({ db } = getAdmin()) } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '離線版需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const code = String(req.query?.code || ''), { inv, main } = await openInvite(db, code)
        const head = { tripId: inv.tripId, title: String(main.title || '未命名行程'), by: String(inv.createdByName || '') }
        if (req.query?.peek) return send(200, head)
        if (await overLimit(db, createHash('sha256').update(code).digest('hex').slice(0, 24), 'offline')) throw new RequestError(429, 'quota', '今天拿太多次了，明天再試')
        const [days, guides, passes] = await Promise.all(['days', 'guides', 'passes'].map(async name => (await db.collection(`trips/${inv.tripId}/${name}`).get()).docs.map(d => d.data())))
        const trip = offlineTrip(main, { days, guides, passes }), version = versionOf(trip)
        return send(200, req.query?.version ? { ...head, version } : { ...head, version, trip })
    } catch (e) {
        if (e instanceof RequestError) return send(e.status, { error: e.code, message: e.message })
        console.error('offline endpoint error', String(e?.message || e).slice(0, 200))
        return send(500, { error: 'internal', message: '現在拿不到，請再試一次' })
    }
}
