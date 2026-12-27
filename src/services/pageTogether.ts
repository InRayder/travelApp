/**
 * 「一起記」：同一趟的旅伴共用一份紀錄。
 *   trips/{tripId}/pageData/{room}  { page, body: JSON 文字, rev, by, at }
 * room 是每次分享時新取的代號，寫在 pages/{page} 上；收回後規則就不讓人再寫這一份。
 * 每次都從雲端拿最新的，和自己改的合併（utils/mergeShared.ts）再寫回去，所以不會整份蓋掉。
 * 還沒送出去的先存在這台裝置：base 是上次和雲端一樣的樣子，mine 是我這邊現在的樣子。
 */
import { reactive } from 'vue'
import { getFirebase } from './firebase'
import { merge3, same } from '../utils/mergeShared'
import { openIdb } from '../utils/idb'
import { byteLength, PAGE_LIMITS } from '../../shared/pageSpec'

/** 這一頁加入了哪一份共用的紀錄 */
export interface Joined { trip: string; id: string; room: string }
interface Row { key: string; uid: string; joined: Joined; base: unknown; mine: unknown; rev: number }

const SEND_MS = 1200, RETRY_MS = 20_000, FIRST_MS = 2000
const db = openIdb('easy_trip_together', 1, d => { d.createObjectStore('docs', { keyPath: 'key' }) })
const keyOf = (uid: string, j: Joined) => `${uid}|${j.trip}|${j.room}`
const rows = () => db.read('docs', s => s.getAll() as IDBRequest<Row[]>)
const readRow = (key: string) => db.read('docs', s => s.get(key) as IDBRequest<Row | undefined>).catch(() => undefined)
const dropRow = (key: string) => db.write('docs', s => { s('docs').delete(key) }).catch(() => {})
const parse = (body: unknown): unknown => { try { return JSON.parse(String(body)) } catch { return undefined } }
const tooBig = (v: unknown) => byteLength(JSON.stringify(v ?? null)) > PAGE_LIMITS.data

class FullError extends Error { constructor() { super('大家記太多了，存不下，先刪掉一些') } }
/** 哪一份正開著；同一份重新打開時，舊的那個就不再動這台裝置上的紀錄 */
const open = new Map<string, object>()

export type TogetherPage = Awaited<ReturnType<typeof openTogether>>

/** 打開一份共用的紀錄。locked：封存了嗎；onProblem：要告訴使用者的事 */
export async function openTogether(uid: string, joined: Joined, o: { locked?: () => boolean; onProblem?: (text: string) => void } = {}) {
    const key = keyOf(uid, joined), row = await readRow(key)
    let base = row?.base, mine = row?.mine, rev = row?.rev || 0
    const state = reactive({ /** 還有沒送出去的 */ wait: !same(base, mine) })
    const me = {}
    open.set(key, me)
    let closed = false, off = () => {}, timer: ReturnType<typeof setTimeout> | undefined, going: Promise<void> | null = null
    let toldFull = false

    // ---- 給頁面的版本：頁面存的時候會說它是看著哪一版改的，拿那一版來比，才不會把它還沒看到的當成刪掉 ----
    let ver = 1, listener: ((value: unknown, ver: number) => void) | undefined
    const shown = new Map<number, unknown>([[1, mine]])
    function show() {
        shown.set(++ver, mine)
        listener?.(mine ?? null, ver)
    }

    const keep = () => open.get(key) !== me ? undefined : db.write('docs', s => { s('docs').put({ key, uid, joined: { ...joined }, base, mine, rev } satisfies Row) }).catch(e => console.warn('[together] 這台裝置存不下', e))
    function schedule(ms = SEND_MS) {
        clearTimeout(timer)
        timer = undefined
        if (!closed) timer = setTimeout(() => void send(), ms)
    }
    /** 收下雲端的 */
    function receive(theirs: unknown, r: number) {
        if (r <= rev) return
        const next = merge3(base, mine, theirs), changed = !same(next, mine)
        base = theirs
        rev = r
        mine = next
        state.wait = !same(base, mine)
        void keep()
        if (changed) show()
    }

    async function round() {
        const { db: cloud } = await getFirebase()
        const { doc, runTransaction } = await import('firebase/firestore')
        const ref = doc(cloud, 'trips', joined.trip, 'pageData', joined.room), was = base, now = mine
        const got = await runTransaction(cloud, async tx => {
            const d = (await tx.get(ref)).data(), theirs = d && parse(d.body), next = merge3(was, now, theirs)
            if (d && same(next, theirs)) return { value: theirs, rev: Number(d.rev) }
            if (tooBig(next)) throw new FullError()
            const r = d ? Number(d.rev) + 1 : 1
            tx.set(ref, { v: 1, page: joined.id, body: JSON.stringify(next ?? null), rev: r, by: uid, at: new Date().toISOString() })
            return { value: next, rev: r }
        })
        if (got.rev <= rev) return
        // 送的時候又改了的：以送出去的那份當起點，再合一次
        const next = merge3(now, mine, got.value), changed = !same(next, mine)
        base = got.value
        rev = got.rev
        mine = next
        if (changed) show()
    }
    function send(): Promise<void> {
        clearTimeout(timer)
        timer = undefined
        if (going) return going
        if (same(base, mine) || o.locked?.()) return Promise.resolve()
        going = round().then(() => {
            toldFull = false
            state.wait = !same(base, mine)
            void keep()
            if (state.wait) schedule()
        }).catch(e => {
            console.warn('[together] 還沒送出去，先存在這台裝置', e)
            if (e instanceof FullError && !toldFull) { toldFull = true; o.onProblem?.(e.message) }
            // 收回了、不在這趟了就不用再試；網路的問題過一下再送
            if (!String((e as { code?: string })?.code || '').includes('permission-denied')) schedule(RETRY_MS)
        }).finally(() => { going = null })
        return going
    }

    const online = () => void send()
    window.addEventListener('online', online)
    // 先等雲端的第一份；沒網路就用這台裝置上的
    await Promise.race([new Promise(r => setTimeout(r, FIRST_MS)), (async () => {
        const { db: cloud } = await getFirebase()
        const { doc, onSnapshot } = await import('firebase/firestore')
        await new Promise<void>(done => {
            const stop = onSnapshot(doc(cloud, 'trips', joined.trip, 'pageData', joined.room), { includeMetadataChanges: true }, snap => {
                const d = snap.data()
                if (d) receive(parse(d.body), Number(d.rev))
                if (d || !snap.metadata.fromCache) done()
            }, e => { console.warn('[together] 讀取失敗', e); done() })
            if (closed) stop(); else off = stop
        })
    })().catch(e => console.warn('[together]', e))])
    if (state.wait) schedule(0)

    return {
        state,
        load: () => { shown.set(ver, mine); return { value: mine ?? null, ver } },
        listen(fn: (value: unknown, ver: number) => void) { listener = fn },
        /** body 是頁面存的整份；seen 是它看著哪一版改的 */
        save(body: string, seen: number): boolean {
            if (o.locked?.()) { o.onProblem?.('這趟封存了，只能看'); show(); return false }
            const value = parse(body), next = merge3(shown.get(seen), value, mine)
            if (tooBig(next)) return false
            for (const v of shown.keys()) if (v < seen) shown.delete(v)
            shown.set(seen, value)
            mine = next
            state.wait = !same(base, mine)
            void keep()
            if (!same(next, value)) show()
            // 不重新倒數：一直記的時候，旅伴也看得到
            if (state.wait && !going) timer ??= setTimeout(() => void send(), SEND_MS)
            return true
        },
        send,
        async close() {
            if (closed) return
            listener = undefined
            await send()
            // 送的途中又記的，再送一次
            if (state.wait) await send()
            closed = true
            clearTimeout(timer)
            off()
            window.removeEventListener('online', online)
            if (open.get(key) === me) open.delete(key)
        },
    }
}

/** 上次沒網路、還沒送出去的補送。頁面不用打開 */
export async function resumeTogether(uid: string) {
    for (const r of (await rows().catch(() => [])).filter(x => x.uid === uid && !same(x.base, x.mine) && !open.has(x.key))) await (await openTogether(uid, r.joined)).close()
}

/** 停止一起記時拿最後一份回來。沒網路又沒存過就丟出錯誤，下次再試 */
export async function lastTogether(uid: string, joined: Joined): Promise<unknown> {
    const { db: cloud } = await getFirebase()
    const { doc, getDocFromServer } = await import('firebase/firestore')
    const d = (await getDocFromServer(doc(cloud, 'trips', joined.trip, 'pageData', joined.room))).data(), row = await readRow(keyOf(uid, joined))
    return row ? merge3(row.base, row.mine, d ? parse(d.body) : row.base) : d && parse(d.body)
}
export const forgetTogether = (uid: string, joined: Joined) => dropRow(keyOf(uid, joined))
export async function deleteMyTogether(uid: string) { for (const r of await rows()) if (r.uid === uid) await dropRow(r.key) }
