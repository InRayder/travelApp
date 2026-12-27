/**
 * 聊天 App（Claude）做的口袋書頁：只放成草稿，使用者在 App 看過、按「放進書裡」才會用。
 * 和「我的頁面」放同一個地方 users/{uid}/pages，編號用 b_ 開頭分開；一份文件就是一頁：
 * { trip, cur, draft }，cur、draft 是 { at, source, page }。App 端見 src/services/bookPages.ts
 */
import { randomBytes } from 'node:crypto'
import { BOOK_PAGE_ID, BOOK_PAGE_LIMITS, readBookPage } from '../../shared/bookPage.js'

const colOf = (uid) => `users/${uid}/pages`

function readDoc(body) {
    try {
        const m = JSON.parse(body || 'null')
        return m && typeof m.trip === 'string' && (m.draft || m.cur)?.page ? m : null
    } catch { return null }
}

/** 這趟的每一頁，新的在前 */
export async function listBookPages(db, uid, tripId) {
    const refs = (await db.collection(colOf(uid)).listDocuments()).filter(r => BOOK_PAGE_ID.test(r.id))
    const docs = await Promise.all(refs.map(async r => readDoc((await r.get()).data()?.body)))
    return refs.flatMap((r, i) => docs[i]?.trip === tripId ? [{ id: r.id, doc: docs[i] }] : [])
        .sort((a, b) => String((b.doc.draft || b.doc.cur).at).localeCompare(String((a.doc.draft || a.doc.cur).at)))
}

/** 存成草稿。id：要改哪一頁，沒給就是新的一頁。回傳 { id, name }；不能存就回傳 { problem } */
export async function saveBookPageDraft(db, uid, { tripId, page: raw, id: to }, now, serverTime) {
    const { page, problem } = readBookPage(raw)
    if (problem) return { problem }
    const GONE = '這趟的口袋書沒有這一頁，可能已經刪掉了。先用 get_booklet 看有哪些。'
    if (to && !BOOK_PAGE_ID.test(to)) return { problem: GONE }
    if (!to && (await listBookPages(db, uid, tripId)).length >= BOOK_PAGE_LIMITS.pages) return { problem: `這趟已經有 ${BOOK_PAGE_LIMITS.pages} 頁，請使用者先在 App 刪掉不用的。` }
    const id = to || `b_${now.toString(36)}${randomBytes(4).toString('hex')}`, ref = db.doc(`${colOf(uid)}/${id}`)
    return db.runTransaction(async tx => {
        const old = (await tx.get(ref)).data(), doc = readDoc(old?.body)
        if (to && doc?.trip !== tripId) return { problem: GONE }
        if (doc?.cur && JSON.stringify(doc.cur.page) === JSON.stringify(page)) return { problem: '這和現在用的一模一樣，沒有改到東西。' }
        // 一定要比上一次修改晚，App 才會收下（兩邊時鐘可能差一點）
        const at = new Date(Math.max(now, (Date.parse(old?.at) || 0) + 1)).toISOString()
        tx.set(ref, { v: 1, at, body: JSON.stringify({ trip: tripId, cur: doc?.cur || null, draft: { at, source: 'claude', page } }), up: serverTime })
        return { id, name: page.name }
    })
}
