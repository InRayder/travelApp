/**
 * 旅伴動態推播：旅伴留言、寫日記、加入行程、結算、請大家投票時，通知同行程的其他人。
 *
 * 前端寫進 Firestore 之後才呼叫 /api/push?action=notify，只給種類和文件 id；
 * 通知內容一律由伺服器從 Firestore 讀，並確認「是本人、剛剛寫的」，所以不能拿來亂發通知。
 *
 * notifyLog（只有 Admin SDK 能讀寫，兩天後由每日重排順手清掉）：
 *   notifyLog/{tripId}_{key}         同一件事只送一次
 *   notifyLog/{tripId}_from_{uid}    同一個人 10 分鐘內只送一則
 *   notifyLog/{tripId}_vote_{uid}    投票（請大家投、決定了、拿掉）也另外算，上限一樣
 *   notifyLog/{tripId}_meet_{uid}    集合另外算：10 分鐘內最多 6 則，剛留過言也送得出去
 */
import { meetTime } from './meetCore.js'
import { HOME_ZONE, hmToMinutes, normalizePrefs, validTimeZone } from '../../shared/reminders.js'

export const ACTIVITY_KINDS = ['comment', 'diary', 'join', 'settle', 'meet', 'meetlate', 'vote']
/** 只接受剛剛發生的事 */
export const FRESH_MS = 5 * 60_000
/** 同一個人多久內只送一則 */
export const THROTTLE_MS = 10 * 60_000
/** 集合：10 分鐘內最多幾則 */
export const MEET_MAX = 6
/** 這麼快就要集合的，半夜也送 */
const MEET_SOON_MS = 2 * 3600_000
const LOG_KEEP_MS = 2 * 86400_000

const QUIET_FROM = hmToMinutes('22:30')
const QUIET_TO = hmToMinutes('07:30')
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/

/** 沒有 id 的舊攻略用標題當文件 id，可能是中文 */
const GUIDE_ID = /^(?!\.{1,2}$)(?!__)[^/]{1,80}$/

const clip = (v, n) => {
    const s = String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim()
    return s.length > n ? s.slice(0, n - 1) + '…' : s
}

/** 收件人那邊現在是不是晚上 22:30 到早上 7:30 */
export function isQuiet(now, timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: validTimeZone(timeZone) ? timeZone : HOME_ZONE, hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date(now)).map(p => [p.type, p.value]))
    const m = Number(parts.hour) * 60 + Number(parts.minute)
    return m >= QUIET_FROM || m < QUIET_TO
}

const isFresh = (t, now) => Number.isFinite(t) && Math.abs(now - t) <= FRESH_MS

/** 行程裡看到的名字：綁定的旅伴名字，沒有就用帳號名字 */
export function memberName(trip, uid) {
    const m = trip.members?.[uid] || {}
    return clip(trip.travelerNames?.[m.travelerId] || m.traveler || m.name, 20) || '旅伴'
}

/** 讀出這件事並確認是本人剛剛做的；不成立回傳 null */
async function readActivity(db, tripId, trip, uid, kind, id, now) {
    const who = memberName(trip, uid)
    if (kind === 'comment') {
        if (!DOC_ID.test(id)) return null
        const snap = await db.doc(`trips/${tripId}/comments/${id}`).get()
        const c = snap.data()
        // 用伺服器記的建立時間，不信裝置的時鐘
        if (!snap.exists || c.uid !== uid || !isFresh(snap.createTime?.toMillis(), now)) return null
        const guide = GUIDE_ID.test(String(c.guideId || '')) ? (await db.doc(`trips/${tripId}/guides/${c.guideId}`).get()).data() : null
        const place = clip(guide?.location?.name || guide?._key, 24)
        return { key: `comment_${id}`, title: place ? `${who} 在「${place}」留言` : `${who} 留言了`, body: clip(c.text, 100), path: '/guides' }
    }
    if (kind === 'diary') {
        if (!DOC_ID.test(id)) return null
        const snap = await db.doc(`trips/${tripId}/diary/${id}`).get()
        const d = snap.data()
        // 建立時間不會因為修改而變，所以改日記不會再通知
        if (!snap.exists || d.uid !== uid || !isFresh(snap.createTime?.toMillis(), now)) return null
        const [, m, day] = String(d.date).split('-').map(Number)
        return { key: `diary_${id}`, title: `${who} 寫了 ${m}/${day} 的日記`, body: clip(d.text, 100) || '點開看看', path: '/today' }
    }
    if (kind === 'join') {
        const joinedAt = Date.parse(trip.members?.[uid]?.joinedAt)
        if (trip.ownerId === uid || !isFresh(joinedAt, now)) return null
        return { key: `join_${uid}_${joinedAt}`, title: `${who} 加入了行程`, body: clip(trip.title, 60) || '點開看看', path: '/' }
    }
    if (kind === 'settle') {
        const lockedAt = Date.parse(trip.settlement?.lockedAt)
        if (trip.settlement?.lockedBy !== uid || !isFresh(lockedAt, now)) return null
        return { key: `settle_${lockedAt}`, title: `${who} 按了結算`, body: '記帳已鎖住，看看誰要轉給誰', path: '/accounting' }
    }
    if (kind === 'meet' || kind === 'meetlate') {
        const [mainSnap, mine] = await Promise.all([db.doc(`trips/${tripId}/meet/_main`).get(), kind === 'meetlate' ? db.doc(`trips/${tripId}/meet/${uid}`).get() : null])
        const m = mainSnap.data(), snap = mine || mainSnap, updated = snap.updateTime?.toMillis()
        // 同一份文件會一直改，看伺服器記的修改時間
        if (!mainSnap.exists || !snap.exists || !isFresh(updated, now) || !Number.isFinite(m.at)) return null
        const when = meetTime(m, now), place = clip(m.place, 60)
        const act = { key: `${kind}_${uid}_${updated}`, path: '/today', many: 'meet', meet: true, soon: Math.abs(m.at - now) <= MEET_SOON_MS }
        if (mine) {
            const r = mine.data()
            if (m.off || r.meet !== m.id || r.s !== 'late') return null
            return { ...act, title: `${who} 會晚 ${Math.max(1, Math.min(60, Math.round(Number(r.min)) || 10))} 分鐘`, body: `${when} 集合：${place}` }
        }
        if (m.by !== uid) return null
        return m.off ? { ...act, title: `${who} 取消了集合`, body: `原本是 ${when}，${place}` } : { ...act, title: `${when} 集合`, body: `${place}（${who} 約的）` }
    }
    if (kind === 'vote') {
        const snap = await db.doc(`trips/${tripId}/votes/round`).get(), r = snap.data(), l = r?.last
        if (!l || l.by !== uid || !isFresh(Date.parse(l.at), now)) return null
        const act = { key: `vote_${uid}_${Date.parse(l.at)}`, path: '/guides', many: 'vote' }, name = clip(l.name, 40)
        if (l.t === 'ask') return { ...act, title: `${who} 請大家投票`, body: '想去哪幾個？一張一張看，大概 1 分鐘' }
        if (l.t === 'drop') return { ...act, title: `${name || '有一站'}先不去了`, body: `${who} 從行程拿掉的，票還在` }
        return { ...act, title: `決定去 ${(r.done || []).length} 個地方`, body: clip((r.done || []).map(d => d.name).join('、'), 100) || '點開看看', path: '/' }
    }
    return null
}

/** 登記這次通知；已經送過、或這個人 10 分鐘內送過就回傳 false */
function claim(db, tripId, uid, key, now) {
    const once = db.doc(`notifyLog/${tripId}_${key}`)
    const from = db.doc(`notifyLog/${tripId}_from_${uid}`)
    return db.runTransaction(async (tx) => {
        const [a, b] = [await tx.get(once), await tx.get(from)]
        if (a.exists || (b.exists && now - b.data().at < THROTTLE_MS)) return false
        tx.set(once, { at: now })
        tx.set(from, { at: now })
        return true
    })
}

/** 集合、投票的登記：同一次修改只送一次，10 分鐘內有上限 */
function claimMany(db, tripId, uid, key, now, many) {
    const once = db.doc(`notifyLog/${tripId}_${key}`), from = db.doc(`notifyLog/${tripId}_${many}_${uid}`)
    return db.runTransaction(async (tx) => {
        const [a, b] = [await tx.get(once), await tx.get(from)]
        const old = b.exists && now - b.data().at < THROTTLE_MS ? b.data() : { at: now, n: 0 }
        if (a.exists || old.n >= MEET_MAX) return false
        tx.set(once, { at: now })
        tx.set(from, { at: old.at, n: old.n + 1 })
        return true
    })
}

/**
 * 通知同行程、開了「旅伴動態」、現在不是半夜的其他成員。
 * notify(uid, payload) 由 pushHandler 提供。回傳 { sent: 送了幾則 }，集合多一個 missed（沒收到的人）；行程不存在或不是成員回傳 null。
 */
export async function notifyActivity(db, { tripId, uid, kind, id }, notify, now = Date.now()) {
    const snap = await db.doc(`trips/${tripId}`).get()
    const trip = snap.data()
    if (!snap.exists || !(trip.memberIds || []).includes(uid)) return null
    if (!ACTIVITY_KINDS.includes(kind)) return { sent: 0 }

    const act = await readActivity(db, tripId, trip, uid, kind, String(id || ''), now)
    if (!act) return { sent: 0 }

    const others = await Promise.all(trip.memberIds.filter(m => m !== uid).map(m => db.doc(`pushPrefs/${m}`).get()))
    const to = others.filter(p => p.exists && normalizePrefs(p.data().prefs).companions && (act.soon || !isQuiet(now, p.data().homeZone)))
    const everyone = trip.memberIds.filter(m => m !== uid)
    if (!to.length || !(await (act.many ? claimMany : claim)(db, tripId, uid, act.key, now, act.many))) return { sent: 0, ...(act.meet ? { missed: everyone } : {}) }

    // trip：點開時切到這個行程（收件人可能正開著別趟）；badge：App 圖示的未讀數字加一
    const payload = { title: act.title, body: act.body, url: `${act.path}?trip=${tripId}`, tag: `c-${act.key}`, badge: true }
    const counts = await Promise.all(to.map(p => notify(p.id, payload)))
    const got = to.filter((_, i) => counts[i] > 0).map(p => p.id)
    return { sent: counts.reduce((a, b) => a + b, 0), ...(act.meet ? { missed: everyone.filter(m => !got.includes(m)) } : {}) }
}

export async function cleanNotifyLog(db, now = Date.now()) {
    const old = await db.collection('notifyLog').where('at', '<=', now - LOG_KEEP_MS).limit(400).get()
    if (old.empty) return
    const batch = db.batch()
    old.docs.forEach(d => batch.delete(d.ref))
    await batch.commit()
}
