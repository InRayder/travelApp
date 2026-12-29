/**
 * 一箱只有自己看得到的小文件（id → 一段 JSON 文字），做法和印章盒（stampBox.ts）一樣：
 * - 先存在這台裝置的 IndexedDB，沒網路也能用
 * - 登入後同步到自己帳號底下 users/{uid}/{name}/{id}（見 firestore.rules）；同一份兩邊都改過，留比較晚改的
 * - 登入前存的，歸給第一個登入的帳號；規則還沒更新、沒網路時先留在這台裝置，下次再送
 */
import { reactive } from 'vue'
import { getFirebase, isCloudConfigured } from './firebase'
import { isQuotaError, keepStorage, openIdb } from '../utils/idb'

/** uid：哪個帳號的；at：最後修改；sent：雲端上那份的修改時間；gone：刪掉了、還沒告訴雲端 */
interface Row { id: string; body: string; at: string; uid?: string; sent?: string; gone?: boolean }

export function docBox(name: string) {
    const STORE = 'docs', CURSOR = `easy_trip_${name}_cursor_v1:`
    const db = openIdb(`easy_trip_${name}`, 1, d => { d.createObjectStore(STORE, { keyPath: 'id' }) })
    /** wait：還沒送出去；who：docs 是哪個帳號的 */
    const state = reactive({ docs: new Map<string, string>(), who: '', loaded: false, error: '', backup: 'off' as 'off' | 'busy' | 'ok' | 'wait' })
    let uid = '', last = ''

    const rows = () => db.read(STORE, s => s.getAll() as IDBRequest<Row[]>)
    const put = (...list: Row[]) => db.write(STORE, s => list.forEach(r => s(STORE).put(r)))
    const drop = (id: string) => db.write(STORE, s => { s(STORE).delete(id) })
    /** 同一毫秒內連改兩次，後面那次也要比較新 */
    const now = () => { const t = new Date().toISOString(); return last = t > last ? t : new Date(Date.parse(last) + 1).toISOString() }

    async function load() {
        try {
            const all = await rows()
            // 沒登入時只看得到沒有歸給帳號的
            state.docs = new Map(all.filter(r => (!r.uid || r.uid === uid) && !r.gone).map(r => [r.id, r.body]))
            state.who = uid
            state.error = ''
        } catch (e) {
            console.warn(`[${name}] 讀取失敗`, e)
            state.error = '這台裝置打不開儲存空間。用無痕視窗的話，換成一般視窗再試一次。'
        } finally { state.loaded = true }
    }

    /** 一次存好幾份；null 是刪掉 */
    async function set(changes: Record<string, string | null>) {
        try {
            const old = new Map((await rows()).map(r => [r.id, r])), puts: Row[] = [], drops: string[] = []
            for (const [id, body] of Object.entries(changes)) {
                const r = old.get(id), base = { id, at: now(), ...(uid ? { uid } : {}), ...(r?.sent ? { sent: r.sent } : {}) }
                if (body !== null) puts.push({ ...base, body })
                // 雲端可能有：先留個記號，等告訴雲端以後才真的拿掉
                else if (uid && r) puts.push({ ...base, body: '', gone: true })
                else drops.push(id)
            }
            await db.write(STORE, s => { puts.forEach(r => s(STORE).put(r)); drops.forEach(id => s(STORE).delete(id)) })
        } catch (e) {
            console.warn(`[${name}] 儲存失敗`, e)
            throw new Error(isQuotaError(e) ? '這台裝置的空間不夠，先刪掉一些東西再試' : '沒有存起來，再試一次')
        }
        const next = new Map(state.docs)
        for (const [id, body] of Object.entries(changes)) if (body === null) next.delete(id); else next.set(id, body)
        state.docs = next
        keepStorage()
        void sync()
    }

    /** 拿別台裝置新的，再送這台還沒送的 */
    async function round(me: string) {
        const { db: cloud } = await getFirebase()
        const { collection, doc, getDocsFromServer, orderBy, query, runTransaction, serverTimestamp, Timestamp, where } = await import('firebase/firestore')
        const col = collection(cloud, 'users', me, name)
        // 只問上次之後變過的。往前多抓 1 分鐘，免得漏掉同時寫入的
        const since = Number(localStorage.getItem(CURSOR + me)) || 0
        const snap = await getDocsFromServer(since ? query(col, where('up', '>', Timestamp.fromMillis(since - 60_000)), orderBy('up')) : query(col, orderBy('up')))
        if (uid !== me) return
        const local = new Map((await rows()).map(r => [r.id, r]))
        let cursor = since
        for (const d of snap.docs) {
            const c = d.data() as { at: string; body: string; up?: { toMillis(): number } }, r = local.get(d.id)
            cursor = Math.max(cursor, c.up?.toMillis() || 0)
            if (r?.uid && r.uid !== me) continue
            if (r && r.at >= c.at) { if (r.at === c.at && r.sent !== c.at) await put({ ...r, uid: me, sent: c.at }); continue }
            if (!c.body) { if (r) await drop(d.id); continue }
            await put({ id: d.id, uid: me, at: c.at, sent: c.at, body: c.body })
        }
        // 照修改的順序送：先存的（例如程式碼）先到，別台裝置才不會只拿到一半
        for (const r of (await rows()).filter(x => (!x.uid || x.uid === me) && x.sent !== x.at).sort((a, b) => a.at < b.at ? -1 : 1)) {
            if (uid !== me) return
            if (r.gone && !r.sent) { await drop(r.id); continue }
            const ref = doc(col, r.id)
            // 交易沒網路會直接失敗，不會先排隊、之後才蓋掉別台比較新的
            const sent = await runTransaction(cloud, async tx => {
                const cur = await tx.get(ref)
                if (cur.exists() && cur.data().at > r.at) return false
                tx.set(ref, { v: 1, at: r.at, body: r.gone ? '' : r.body, up: serverTimestamp() })
                return true
            })
            // 送的時候又改了的話，下一輪再送；雲端比較新的，下一輪會拿回來
            const cur = (await rows()).find(x => x.id === r.id)
            if (!sent || !cur || cur.at !== r.at) { again = true; continue }
            if (r.gone) await drop(r.id)
            else await put({ ...cur, uid: me, sent: r.at })
        }
        if (cursor) localStorage.setItem(CURSOR + me, String(cursor))
    }

    let going: Promise<void> | null = null, again = false
    function sync(): Promise<void> {
        if (!uid || !isCloudConfigured) return Promise.resolve()
        if (going) { again = true; return going }
        going = (async () => {
            state.backup = 'busy'
            try {
                for (let i = 0; i < 5 && uid && (i === 0 || again); i++) { again = false; await round(uid) }
                state.backup = !uid ? 'off' : again ? 'wait' : 'ok'
            } catch (e) {
                console.warn(`[${name}] 還沒同步到雲端，先存在這台裝置`, e)
                state.backup = uid ? 'wait' : 'off'
            } finally { going = null }
            await load()
        })()
        return going
    }

    /** 換人登入時換成那個人的 */
    async function setUser(id: string) {
        uid = id
        state.backup = 'off'
        await load()
        if (going) await going.catch(() => {})
        if (uid === id) void sync()
    }

    /** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的 */
    async function forget(me: string) {
        const old = (await rows()).filter(r => r.uid === me)
        if (old.length) await db.write(STORE, s => old.forEach(r => s(STORE).delete(r.id)))
        localStorage.removeItem(CURSOR + me)
        await load()
        if (!isCloudConfigured) return
        const { db: cloud } = await getFirebase()
        const { collection, getDocsFromServer, writeBatch } = await import('firebase/firestore')
        const batch = writeBatch(cloud), docs = (await getDocsFromServer(collection(cloud, 'users', me, name))).docs
        docs.forEach(d => batch.delete(d.ref))
        if (docs.length) await batch.commit()
    }
    window.addEventListener('online', () => { if (state.backup === 'wait') void sync() })
    return { state, set, sync, setUser, forget }
}
