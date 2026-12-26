/**
 * 聊天 App（Claude）做的「我的頁面」：只放成草稿，使用者在 App 看過、同意資料、按「啟用」才會用。
 * 直接寫進使用者自己的 users/{uid}/pages，格式和 App 的 docBox.ts、myPages.ts 一樣，App 同步時就會看到。
 * 頁面自己記的東西（{id}.data）這裡不讀也不寫。
 */
import { createHash, randomBytes } from 'node:crypto'
import { byteLength, PAGE_FORMAT, PAGE_LIMITS, pageProblem, readManifest, unwrapPage } from '../../shared/pageSpec.js'

const PAGE_ID = /^p_[a-z0-9]{6,20}$/
const HASH = /^[a-f0-9]{32}$/
const colOf = (uid) => `users/${uid}/pages`

function readMeta(body) {
    try {
        const m = JSON.parse(body || 'null')
        const v = m?.draft || m?.cur
        return HASH.test(v?.hash) ? m : null
    } catch { return null }
}

/** 使用者的每一頁，新的在前 */
export async function listPages(db, uid) {
    // 先只拿編號：同一個資料夾裡還有很大的程式碼，不用一起讀
    const refs = (await db.collection(colOf(uid)).listDocuments()).filter(r => PAGE_ID.test(r.id))
    const metas = await Promise.all(refs.map(async r => readMeta((await r.get()).data()?.body)))
    return refs.flatMap((r, i) => metas[i] ? [{ id: r.id, meta: metas[i] }] : [])
        .sort((a, b) => String((b.meta.draft || b.meta.cur).at).localeCompare(String((a.meta.draft || a.meta.cur).at)))
}

/** 最新的程式碼：有草稿就給草稿。找不到回 null */
export async function readPageCode(db, uid, id) {
    if (!PAGE_ID.test(id)) return null
    const meta = readMeta((await db.doc(`${colOf(uid)}/${id}`).get()).data()?.body)
    if (!meta) return null
    const html = (await db.doc(`${colOf(uid)}/${id}.${(meta.draft || meta.cur).hash}`).get()).data()?.body
    return html ? { name: String(meta.name || ''), html } : null
}

/**
 * 存成草稿。id：要改哪一頁，沒給就是新的一頁。serverTime：Firestore 的伺服器時間記號。
 * 回傳 { id, name }；不能存的話回傳 { problem }，寫給 AI 看。
 */
export async function savePageDraft(db, uid, { html: raw, id: to }, now, serverTime) {
    const html = unwrapPage(raw), problem = pageProblem(html)
    if (problem) return { problem }
    if (to && !PAGE_ID.test(to)) return { problem: '找不到這一頁。先用 list_pages 看有哪些。' }
    if (!to && (await listPages(db, uid)).length >= PAGE_LIMITS.pages) return { problem: `使用者已經有 ${PAGE_LIMITS.pages} 頁，請他先在 App 刪掉不用的。` }
    const id = to || `p_${now.toString(36)}${randomBytes(4).toString('hex')}`
    const hash = createHash('sha256').update(html).digest('hex').slice(0, 32), m = readManifest(html)
    const ref = db.doc(`${colOf(uid)}/${id}`), codeRef = (h) => db.doc(`${colOf(uid)}/${id}.${h}`)
    return db.runTransaction(async tx => {
        const old = (await tx.get(ref)).data(), meta = readMeta(old?.body)
        if (to && !meta) return { problem: '找不到這一頁，可能已經刪掉了。先用 list_pages 看有哪些。' }
        if (meta?.cur?.hash === hash) return { problem: '這和現在用的版本一模一樣，沒有改到東西。' }
        // 一定要比上一次修改晚，App 才會收下（兩邊時鐘可能差一點）
        const at = new Date(Math.max(now, (Date.parse(old?.at) || 0) + 1)).toISOString()
        const row = (body) => ({ v: 1, at, body, up: serverTime })
        const draft = { ...m, format: PAGE_FORMAT, hash, at, size: byteLength(html), source: 'claude' }
        const look = { name: m.name, icon: m.icon, color: m.color }
        const next = !meta ? { ...look, on: false, allow: [], cur: null, old: [], draft } : { ...meta, ...(meta.cur ? {} : look), draft }
        const kept = [hash, meta?.cur?.hash, ...(meta?.old || []).map(v => v?.hash)]
        if (HASH.test(meta?.draft?.hash) && !kept.includes(meta.draft.hash)) tx.set(codeRef(meta.draft.hash), row(''))
        tx.set(codeRef(hash), row(html))
        tx.set(ref, row(JSON.stringify(next)))
        return { id, name: next.name }
    })
}
