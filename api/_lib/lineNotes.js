/**
 * 在 LINE 寫一句日記、記要買的。只在一對一。
 * 寫進 trips/{id}/diary 和 trips/{id}/checklists；清單分成兩份的人，要買的寫進自己的 users/{uid}/lists/{id}。
 * 格式和權限照 firestore.rules、src/services/diary.ts、stores/trip.ts 的 addShoppingItems。
 */
import { addDays, zonedParts } from '../../shared/reminders.js'
import { appUrl, button, card, QUICK, say, SOFT, text } from './lineCore.js'
import { canEditTrip } from './lineGroup.js'
import { myListsRef, visibleLists } from './myLists.js'
import { hereZone } from './lineMeet.js'
import { readSpend } from './lineSpend.js'
import { memberName } from './pushActivity.js'

const MAX_DIARY = 200
const MAX_NEW = 15, MAX_ITEM = 60, MAX_LIST = 200, MAX_SHOW = 30
/** 過了午夜還沒睡，寫的多半是前一天 */
const NIGHT_ENDS = 4
const LIST = '購物清單'

/** 「日記 …」「買 …」「要買什麼」；都不是回 null */
export function readNote(raw) {
    const t = String(raw || '').trim()
    const diary = /^(?:寫)?日記[\s:：,，]+([\s\S]+)$/.exec(t)
    // 「日記 1200」是買了一本日記
    if (diary && !/^[\d,.]+\s*\S{0,3}$/.test(diary[1])) return { type: 'diary', text: diary[1].trim() }
    if (/^(寫)?日記$/.test(t)) return { type: 'diaryHelp' }
    if (/^((還)?(要|沒)買(什麼|哪些|的)?|買什麼|購物清單)[?？]?$/.test(t)) return { type: 'list' }
    const buy = /^(?:要|想)?買[\s:：,，]+([\s\S]+)$/.exec(t)
    if (!buy) return null
    const items = [...new Set(buy[1].split(/[、，,;；\n]+/).map(s => s.replace(/\s+/g, ' ').trim().slice(0, MAX_ITEM)).filter(Boolean))]
    // 「買 明太子 1200」有寫價錢，是已經買了要記帳
    const spend = items.length === 1 && readSpend(items[0])
    return items.length && !(spend && (spend.currency || spend.amount >= 50)) ? { type: 'buy', items: items.slice(0, MAX_NEW), cut: items.length > MAX_NEW } : null
}
export const DIARY_HELP = '這樣寫：\n日記 大濠公園風好大，但是湖很漂亮\n\n會寫進今天的日記，照片和心情再到 App 補。'
export const NOTE_IN_GROUP = '日記和要買的，請一對一傳給我。'

const quick = (reply, ...own) => ({ ...reply, quickReply: { items: [...own, ...QUICK.items] } })
const undoItem = (data) => ({ type: 'action', action: { type: 'postback', label: '復原', data, displayText: '復原' } })
const short = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}`

/** 寫一句日記。這天寫過的接在後面，照片、心情、讚雷都不動。回 { reply, created }，created 是第一次寫，要通知旅伴 */
export async function writeDiary(db, trip, uid, words, { now, homeZone }) {
    const here = zonedParts(now, hereZone(trip, now, homeZone))
    const date = here.hour < NIGHT_ENDS && here.date > trip.startDate ? addDays(here.date, -1) : here.date
    if (date < trip.startDate) return { reply: say('還沒出發，旅途中再寫。', true) }
    if (date > addDays(trip.startDate, trip.days.length - 1)) return { reply: say('這趟已經結束了，要補寫請到 App 的回顧。', true) }
    const id = `${date}_${uid}`, ref = db.doc(`trips/${trip.id}/diary/${id}`)
    return db.runTransaction(async tx => {
        const [main, old] = await Promise.all([tx.get(db.doc(`trips/${trip.id}`)), tx.get(ref)]).then(l => l.map(d => d.data()))
        if (!main?.memberIds?.includes(uid)) return { reply: say('你已經不在這趟行程裡了。', true) }
        const before = String(old?.text || ''), all = before ? `${before}\n${words}` : words
        if (all.length > MAX_DIARY) return { reply: say(before ? `${short(date)} 的日記已經寫了 ${before.length} 個字，加上這句會超過 ${MAX_DIARY} 個字，沒有寫進去。` : `一天的日記最多 ${MAX_DIARY} 個字，這段有 ${words.length} 個字，沒有寫進去。`, true) }
        const updatedAt = new Date(now).toISOString()
        tx.set(ref, { mood: '', ratings: {}, photos: [], ...old, date, uid, name: memberName(main, uid).slice(0, 40), text: all, updatedAt })
        return {
            created: old ? '' : id,
            reply: quick(say(`${before ? '接在' : '寫進'} ${short(date)} 的日記${before ? '後面' : ''}了。同行程的旅伴看得到。`), undoItem(`undiary:${trip.id}/${date}/${old ? before.length : 'new'}/${now}`)),
        }
    })
}

const ID = '[A-Za-z0-9_-]{1,80}'
export function readNoteUndo(data) {
    const s = String(data || ''), d = new RegExp(`^undiary:(${ID})/(\\d{4}-\\d{2}-\\d{2})/(new|\\d{1,3})/(\\d{1,15})$`).exec(s)
    if (d) return { type: 'diary', tripId: d[1], date: d[2], keep: d[3], at: Number(d[4]) }
    const b = new RegExp(`^unbuy:(${ID})/(${ID})/(\\d{1,40})$`).exec(s)
    return b ? { type: 'buy', tripId: b[1], listId: b[2], id: b[3] } : null
}

/** 復原剛剛那一句、剛加的那幾樣；之後改過的不動 */
export async function undoNote(db, uid, u, now) {
    const mainRef = db.doc(`trips/${u.tripId}`), ref = db.doc(u.type === 'diary' ? `trips/${u.tripId}/diary/${u.date}_${uid}` : `trips/${u.tripId}/checklists/${u.listId}`)
    return db.runTransaction(async tx => {
        const [main, old] = await Promise.all([tx.get(mainRef), tx.get(ref)]).then(l => l.map(d => d.data()))
        if (!main?.memberIds?.includes(uid)) return say('你已經不在這趟行程裡了。', true)
        if (u.type === 'diary') {
            if (!old) return say('這句已經不在了。', true)
            if (old.updatedAt !== new Date(u.at).toISOString()) return say('這天的日記之後又改過，請到 App 改。', true)
            if (u.keep === 'new') tx.delete(ref)
            else tx.set(ref, { ...old, text: old.text.slice(0, Number(u.keep)), updatedAt: new Date(now).toISOString() })
            return say('復原了，這句沒有留在日記。', true)
        }
        const own = myListsRef(db, uid, u.tripId), my = (await tx.get(own)).data(), from = my?.lists?.find(c => c.id === u.listId)
        if (from) {
            const gone = (from.items || []).filter(i => i?.id?.startsWith(`line-${u.id}-`) && !i.checked)
            if (!gone.length) return say('這幾樣已經不在清單上，或已經買了。', true)
            tx.set(own, { ...my, lists: my.lists.map(c => c === from ? { ...c, items: c.items.filter(i => !gone.includes(i)) } : c), updatedAt: new Date(now).toISOString() })
            return say(`復原了，拿掉「${gone.map(i => i.text).join('、').slice(0, 200)}」。`, true)
        }
        const no = cantList(main, uid)
        if (no) return say(no, true)
        const mine = (old?.items || []).filter(i => i?.id?.startsWith(`line-${u.id}-`) && !i.checked)
        if (!mine.length) return say('這幾樣已經不在清單上，或已經買了。', true)
        tx.set(ref, { ...old, items: old.items.filter(i => !mine.includes(i)), updatedAt: new Date(now).toISOString(), updatedBy: uid })
        return say(`復原了，拿掉「${mine.map(i => i.text).join('、').slice(0, 200)}」。`, true)
    })
}

const cantList = (main, uid) => main.archivedAt ? '這趟已經封存了，清單不能改。' : canEditTrip(main, uid) ? '' : '你在這趟不能改清單，請行程的擁有者幫你打開編輯權限。'
const titleOf = (main) => String(main.title || '我的行程').slice(0, 40)
const listsOf = async (get, db, tripId) => (await get(db.collection(`trips/${tripId}/checklists`))).docs.map(d => ({ docId: d.id, ...d.data() }))
const shopping = (lists) => lists.find(l => l.name === LIST)

/** 「買 合利他命、明太子」 */
export async function addToBuy(db, trip, uid, { items, cut }, { id, now }) {
    return db.runTransaction(async tx => {
        const own = myListsRef(db, uid, trip.id)
        const [main, raw, my] = await Promise.all([tx.get(db.doc(`trips/${trip.id}`)).then(d => d.data()), listsOf(q => tx.get(q), db, trip.id), tx.get(own).then(d => d.data())])
        const lists = visibleLists(raw, my)
        if (!main?.memberIds?.includes(uid)) return say('你已經不在這趟行程裡了。', true)
        // 自己的清單不用編輯權限
        const found = shopping(lists), mine = !!my?.lists && (!found || found.mine), no = main.archivedAt || !mine ? cantList(main, uid) : ''
        if (no) return say(no, true)
        const listId = (mine ? found?.id : found?.docId) || `line-${id}`, old = (found?.items || []).filter(Boolean)
        // LINE 重送同一則時不會多加一次
        if (old.some(i => String(i.id).startsWith(`line-${id}-`))) return null
        const have = new Set(old.filter(i => !i.checked).map(i => String(i.text || '').trim())), add = items.filter(t => !have.has(t))
        if (!add.length) return say(`${items.length > 1 ? '這幾樣' : `「${items[0]}」`}已經在清單上了。`, true)
        if (old.length + add.length > MAX_LIST) return say(`購物清單已經有 ${old.length} 樣，太多了。先到 App 清掉一些。`, true)
        const fresh = add.map((t, n) => ({ id: `line-${id}-${n}`, text: t, checked: false })), updatedAt = new Date(now).toISOString()
        const { docId, ...rest } = found || { id: listId, name: LIST, _o: Math.max(-1, ...lists.map(l => Number(l._o) || 0)) + 1 }
        if (mine) {
            const next = { id: listId, name: LIST, mine: true, items: [...old, ...fresh] }
            tx.set(own, { ...my, lists: found ? my.lists.map(c => c.id === listId ? next : c) : [...my.lists, next], updatedAt })
        } else tx.set(db.doc(`trips/${trip.id}/checklists/${listId}`), { ...rest, items: [...old, ...fresh], updatedAt, updatedBy: uid })
        const left = old.filter(i => !i.checked).length, same = items.length - add.length
        return quick(card({
            alt: `購物清單加了 ${add.join('、')}`, kicker: `${titleOf(main)}・購物清單`, title: `加了 ${add.length} 樣`,
            body: [...add.map(t => text(t)), ...[same ? `有 ${same} 樣本來就在清單上` : '', left ? `之前還有 ${left} 樣沒買` : '', cut ? `一次最多 ${MAX_NEW} 樣，後面的沒有加` : ''].filter(Boolean).map(t => text(t, { size: 'xs', color: SOFT }))],
            footer: [{ type: 'button', style: 'link', height: 'sm', action: { type: 'message', label: '看全部', text: '要買什麼' } }],
        }), undoItem(`unbuy:${trip.id}/${listId}/${id}`))
    })
}

/** 「要買什麼」 */
export async function buyList(db, trip, uid, { origin }) {
    const [raw, my] = await Promise.all([listsOf(q => q.get(), db, trip.id), myListsRef(db, uid, trip.id).get()])
    const left = (shopping(visibleLists(raw, my.data()))?.items || []).filter(i => i && !i.checked && i.text)
    if (!left.length) return say('購物清單上沒有還沒買的。想到什麼就說「買 合利他命、明太子」。', true)
    return card({
        alt: `還有 ${left.length} 樣沒買`, kicker: `${titleOf(trip.main)}・購物清單`, title: `還有 ${left.length} 樣沒買`,
        body: [...left.slice(0, MAX_SHOW).map(i => text(String(i.text).slice(0, 120))), ...(left.length > MAX_SHOW ? [text(`還有 ${left.length - MAX_SHOW} 樣，打開 App 看`, { size: 'xs', color: SOFT })] : [])],
        footer: [button('打開 Easy Trip', appUrl(origin, '/checklist'))],
    })
}
