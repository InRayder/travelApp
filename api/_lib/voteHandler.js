/**
 * 大家一起投票排行程：不登入也能投的連結，和這一輪投到哪了。
 *
 * 不用登入（連結就是權限）：
 *   GET  /api/vote?c={碼}[&who={名字的代號}]   要投哪些地方、有哪些人；給 who 才給那個人的票和其他人想去哪
 *   POST { action: 'vote', c, who | name, picks }   存票，只改送來的那幾個
 *   POST { action: 'add', c, who | name, place }    我也想去別的地方
 * 要登入、是這趟的成員：
 *   POST { action: 'open', tripId, ask }       拿投票連結（沒有就做一個）；ask：真的要傳出去了，期限重新算
 *   POST { action: 'close', tripId }           作廢連結
 *   POST { action: 'round', tripId, done, closed, last }   決定了哪幾個、哪些這次不去
 *   POST { action: 'suggest', tripId, place }  只能看的旅伴提地點
 *   POST { action: 'took', tripId, id }        提的地點已經收進攻略
 *
 * 都存在 trips/{tripId}/votes 底下，成員本來就讀得到，刪除行程時也會一起刪：
 *   {uid}          { picks, updatedAt }                     登入的旅伴（App 直接寫；這裡也可能幫他存）
 *   guest_{代號}   { picks, updatedAt, tid?, name }         沒登入的人
 *   add_{代號}     { picks: {}, add: { id, name, by }, updatedAt }   還沒收進攻略的地方
 *   round          { picks: {}, code, expiresAt, at, by, done, closed, last, updatedAt }
 * picks 一定要有：舊版 App 會直接讀它。規則只讓人寫自己的那一份，其他的只有這裡能寫。
 *
 * 碼是「行程代號.亂數」。拿到連結的人看得到行程名稱、還沒決定的地方和旅伴名字；備註、筆記、花費都不給。
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { stopsByGuide } from '../../shared/guideStops.js'
import { RequestError } from './aiCore.js'
import { overLimit } from './dailyLimit.js'
import { getAdmin } from './firebaseAdmin.js'
import { memberName } from './pushActivity.js'

export const LINK_DAYS = 14
const DAY = 86400_000
const VALUES = ['must', 'love', 'ok', 'no']
const MAX_GUESTS = 30, MAX_ADDS = 30, MAX_PICKS = 300
/** 攻略的代號可能是中文標題（舊資料），但不能是文件路徑 */
const GUIDE_ID = /^[^/]{1,120}$/
const TRIP_ID = /^[A-Za-z0-9_-]{1,128}$/

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim()
const gone = () => new RequestError(404, 'gone', '這個投票連結不能用了，請對方再傳一次')
const bad = (message) => new RequestError(400, 'bad', message)
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
const list = (v) => Array.isArray(v) ? v : []
const rows = async (ref) => (await ref.get()).docs.map(d => d.data())
const votesOf = async (db, tripId) => (await db.collection(`trips/${tripId}/votes`).get()).docs.map(d => ({ ...d.data(), id: d.id }))

/** 這趟有誰：登入的旅伴，加上名單上還沒人認領的名字，加上自己打名字投的 */
export function peopleOf(main, votes) {
    const out = [], taken = new Set()
    for (const uid of list(main.memberIds)) {
        const m = main.members?.[uid] || {}, tid = m.travelerId || m.traveler
        if (tid) taken.add(tid)
        out.push({ id: hash(`u:${uid}`), doc: uid, name: memberName(main, uid), member: true })
    }
    // 名單上還叫「我」、又沒人認領的，就是擁有者自己
    const owner = main.members?.[main.ownerId] || {}
    for (const tid of list(main.travelers).map(String)) {
        const name = clean(main.travelerNames?.[tid] || tid, 20)
        if (taken.has(tid) || !name || (name === '我' && !owner.travelerId && !owner.traveler)) continue
        out.push({ id: hash(`t:${tid}`), doc: `guest_${hash(`t:${tid}`)}`, tid, name })
    }
    for (const v of votes) {
        if (v.id.startsWith('guest_') && !v.tid && v.name && !out.some(p => p.doc === v.id)) out.push({ id: v.id.slice(6), doc: v.id, name: clean(v.name, 20) })
    }
    return out
}

/** 還要投的：沒排進行程、沒去過、這一輪沒有決定不去 */
export function placesOf(guides, days, votes, closed) {
    const key = (g) => String(g._key || g.id), sorted = [...guides].sort((a, b) => (a._o ?? 0) - (b._o ?? 0))
    const stops = stopsByGuide(days, sorted.map(key)), off = new Set(closed)
    const open = sorted.filter(g => g.status !== 'visited' && !stops.has(key(g))).map(g => ({
        id: String(g.id || key(g)), name: key(g), desc: clean(list(g.highlights)[0] || g.desc, 80), where: clean(g.location?.name, 40),
        highlights: list(g.highlights).slice(0, 12).map(h => clean(h, 200)), tips: clean(g.tips, 600),
        ...(g.thumbnail_url ? { image: String(g.thumbnail_url), credit: clean(g.thumbnail_credit, 80) } : {}), ...(g.by ? { by: clean(g.by, 20) } : {}),
    }))
    const have = new Set(sorted.flatMap(g => [String(g.id), key(g)]))
    const added = votes.filter(v => v.add && !have.has(v.add.id) && !have.has(v.add.name)).map(v => ({ id: v.add.id, name: clean(v.add.name, 40), by: clean(v.add.by, 20), desc: '', where: '', highlights: [], tips: '' }))
    return [...open, ...added].filter(p => !off.has(p.id))
}

const usable = (main) => !!main && !main.archivedAt && !main.trashed

async function openLink(db, code) {
    const [tripId, secret, more] = String(code || '').split('.')
    if (!TRIP_ID.test(tripId) || !/^[A-Za-z0-9_-]{16,64}$/.test(secret || '') || more !== undefined) throw gone()
    const [main, round] = (await Promise.all([db.doc(`trips/${tripId}`).get(), db.doc(`trips/${tripId}/votes/round`).get()])).map(s => s.data())
    if (!usable(main) || !round?.code || !same(round.code, secret) || !(round.expiresAt > Date.now())) throw gone()
    return { tripId, main, round }
}

/** 選名單上的名字，或自己打一個 */
function whoIs(main, votes, body) {
    const people = peopleOf(main, votes)
    if (body.who) {
        const p = people.find(x => x.id === body.who)
        if (!p) throw bad('名單改過了，請重新選一次你是誰')
        return p
    }
    const name = clean(body.name, 20)
    if (!name) throw bad('請先選你是誰')
    const p = people.find(x => x.name === name)
    if (p) return p
    if (votes.filter(v => v.id.startsWith('guest_')).length >= MAX_GUESTS) throw bad('投票的人太多了')
    const id = hash(`n:${name}`)
    return { id, doc: `guest_${id}`, name }
}

const readAll = (db, tripId) => Promise.all([votesOf(db, tripId), ...['guides', 'days'].map(n => rows(db.collection(`trips/${tripId}/${n}`)))])

async function look(db, { c, who }) {
    const { tripId, main, round } = await openLink(db, c)
    const [votes, guides, days] = await readAll(db, tripId)
    const people = peopleOf(main, votes), places = placesOf(guides, days, votes, round.closed), of = (p) => votes.find(v => v.id === p.doc)?.picks || {}
    const me = who ? people.find(p => p.id === who) : null
    return {
        tripId, title: clean(main.title, 60) || '未命名行程', by: round.by && main.members?.[round.by] ? memberName(main, round.by) : '',
        days: days.length, places,
        people: people.map(p => ({ id: p.id, name: p.name, left: places.filter(x => !VALUES.includes(of(p)[x.id])).length })),
        done: list(round.done).map(d => ({ name: clean(d.name, 40), date: clean(d.date, 20) })),
        ...(me ? {
            me: me.id, picks: Object.fromEntries(Object.entries(of(me)).filter(([, v]) => VALUES.includes(v))),
            wants: Object.fromEntries(places.map(x => [x.id, people.filter(p => p !== me && ['must', 'love'].includes(of(p)[x.id])).map(p => p.name)]).filter(([, v]) => v.length)),
        } : {}),
    }
}

async function vote(db, body) {
    const { tripId, main } = await openLink(db, body.c)
    const sent = Object.entries(body.picks && typeof body.picks === 'object' ? body.picks : {})
    if (!sent.length || sent.length > MAX_PICKS || sent.some(([k, v]) => !GUIDE_ID.test(k) || !VALUES.includes(v))) throw bad('沒有收到票，請再投一次')
    const p = whoIs(main, await votesOf(db, tripId), body), ref = db.doc(`trips/${tripId}/votes/${p.doc}`)
    await db.runTransaction(async (tx) => {
        const old = (await tx.get(ref)).data() || {}, picks = { ...(old.picks || {}) }
        for (const [k, v] of sent) picks[k] = v
        if (Object.keys(picks).length > MAX_PICKS) throw bad('投太多地方了')
        // 登入的旅伴那份只能有這兩個欄位，不然他自己在 App 裡就改不了
        tx.set(ref, { picks, updatedAt: new Date().toISOString(), ...(p.member ? {} : { name: p.name, ...(p.tid ? { tid: p.tid } : {}) }) })
    })
    return { me: p.id }
}

async function addPlace(db, tripId, by, place, guides, votes) {
    const name = clean(place, 40)
    if (!name) throw bad('先打地方的名字')
    if (guides.some(g => String(g._key || g.id) === name) || votes.some(v => v.add?.name === name)) throw new RequestError(409, 'have', '已經有這個地方了')
    if (votes.filter(v => v.add).length >= MAX_ADDS) throw bad('大家提的地方太多了，先等主揪收一下')
    const id = `add-${randomBytes(9).toString('hex')}`
    await db.doc(`trips/${tripId}/votes/add_${id.slice(4)}`).set({ picks: {}, add: { id, name, by }, updatedAt: new Date().toISOString() })
    return { id, name }
}

async function add(db, body) {
    const { tripId, main } = await openLink(db, body.c)
    const [votes, guides] = await readAll(db, tripId), p = whoIs(main, votes, body)
    return addPlace(db, tripId, p.name, body.place, guides, votes)
}

const GUEST = { vote, add }

// ---- 要登入的 ----
async function member(db, uid, tripId, edit) {
    if (!TRIP_ID.test(String(tripId || ''))) throw bad('找不到這趟行程')
    const main = (await db.doc(`trips/${tripId}`).get()).data()
    if (!main || main.trashed || !list(main.memberIds).includes(uid)) throw new RequestError(403, 'denied', '你不在這趟行程裡')
    if (main.archivedAt) throw new RequestError(403, 'archived', '這趟已經封存')
    if (edit && main.ownerId !== uid && main.members?.[uid]?.canEdit !== true) throw new RequestError(403, 'denied', '你在這趟只能看')
    return main
}
const now = () => new Date().toISOString()

const MINE = {
    async open(db, uid, { tripId, ask }) {
        await member(db, uid, tripId, true)
        const ref = db.doc(`trips/${tripId}/votes/round`)
        return db.runTransaction(async (tx) => {
            const old = (await tx.get(ref)).data() || {}, alive = old.code && old.expiresAt > Date.now()
            const code = alive ? old.code : randomBytes(18).toString('base64url')
            const expiresAt = alive && !ask ? old.expiresAt : Date.now() + LINK_DAYS * DAY
            tx.set(ref, { ...old, picks: {}, code, expiresAt, updatedAt: now(), ...(ask ? { at: now(), by: uid, last: { t: 'ask', by: uid, at: now() } } : {}) })
            return { code: `${tripId}.${code}`, expiresAt }
        })
    },
    async close(db, uid, { tripId }) {
        await member(db, uid, tripId, true)
        await db.doc(`trips/${tripId}/votes/round`).set({ picks: {}, code: FieldValue.delete(), expiresAt: FieldValue.delete(), updatedAt: now() }, { merge: true })
        return { ok: true }
    },
    async round(db, uid, { tripId, done, closed, last }) {
        await member(db, uid, tripId, true)
        const ids = list(closed).map(String), picked = list(done)
        if (ids.length > MAX_PICKS || picked.length > MAX_PICKS || ids.some(x => !GUIDE_ID.test(x)) || picked.some(d => !GUIDE_ID.test(String(d?.id || '')))) throw bad('存不起來，請再試一次')
        await db.doc(`trips/${tripId}/votes/round`).set({
            picks: {}, closed: ids, done: picked.map(d => ({ id: String(d.id), name: clean(d.name, 40), date: clean(d.date, 20) })), updatedAt: now(),
            ...(['done', 'drop'].includes(last?.t) ? { last: { t: last.t, name: clean(last.name, 40), by: uid, at: now() } } : {}),
        }, { merge: true })
        return { ok: true }
    },
    async suggest(db, uid, { tripId, place }) {
        const main = await member(db, uid, tripId, false), [votes, guides] = await readAll(db, tripId)
        return addPlace(db, tripId, memberName(main, uid), place, guides, votes)
    },
    async took(db, uid, { tripId, id }) {
        await member(db, uid, tripId, true)
        if (!/^add-[a-f0-9]{18}$/.test(String(id || ''))) throw bad('找不到這個地方')
        await db.doc(`trips/${tripId}/votes/add_${id.slice(4)}`).delete()
        return { ok: true }
    },
}

export default async function handler(req, res) {
    const send = (status, body) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('X-Robots-Tag', 'noindex')
        return res.status(status).json(body)
    }
    try {
        const method = req.method || 'GET', body = req.body && typeof req.body === 'object' ? req.body : {}
        if (!['GET', 'POST'].includes(method)) throw new RequestError(405, 'method', 'Method not allowed')
        let db, verifyIdToken
        try { ({ db, verifyIdToken } = getAdmin()) } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '投票連結需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const limit = async (key) => { if (await overLimit(db, key, 'vote')) throw new RequestError(429, 'quota', '今天用太多次了，明天再試') }
        if (method === 'GET') {
            const q = { c: String(req.query?.c || ''), who: String(req.query?.who || '') }
            await limit(hash(q.c))
            return send(200, await look(db, q))
        }
        if (Object.hasOwn(GUEST, body.action)) {
            await limit(hash(String(body.c || '')))
            return send(200, await GUEST[body.action](db, { ...body, who: String(body.who || '') }))
        }
        if (!Object.hasOwn(MINE, body.action)) throw bad('不知道要做什麼')
        const token = /^Bearer (.+)$/.exec(req.headers?.authorization || '')?.[1]
        let uid
        try { uid = (await verifyIdToken(token || '')).uid } catch { /* 下面一起說 */ }
        if (!uid) throw new RequestError(401, 'auth', '請先登入')
        await limit(uid)
        return send(200, await MINE[body.action](db, uid, body))
    } catch (e) {
        if (e instanceof RequestError) return send(e.status, { error: e.code, message: e.message })
        console.error('vote endpoint error', String(e?.message || e).slice(0, 200))
        return send(500, { error: 'internal', message: '現在連不上，請再試一次' })
    }
}
