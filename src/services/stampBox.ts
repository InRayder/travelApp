/**
 * 印章盒：做好的旅遊印章，只有自己看得到。
 * - 先存在這台裝置的 IndexedDB（圖片放 localStorage 很快就滿）
 * - 登入後備份到自己帳號底下 users/{uid}/stamps/{id}（見 firestore.rules），換裝置會自動拿回來
 *   登入前做的印章，歸給第一個登入的帳號；規則還沒更新、沒網路時先留在這台裝置，下次再送
 * 存的是線條圖和文字，不存原本的照片；換名字、日期、外框、印泥色都不用重做。
 */
import { reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { getFirebase, isCloudConfigured } from './firebase'
import { isQuotaError, keepStorage, openIdb } from '../utils/idb'
import type { StampPlace } from '../utils/stampPlace'
import type { StampLook } from '../utils/stampDraw'
import type { StampTrip } from '../utils/stampGroups'

export interface Stamp extends StampLook {
    id: string
    /** 線條圖：透明底黑色的 PNG（data URL） */
    art: string
    /** 清單用的成品小圖（data URL） */
    image: string
    createdAt: string
    /** 在哪裡拍的（選填） */
    place?: StampPlace
    /** 屬於哪一趟；沒有這欄就照日期自動對，null 是選了「不屬於任何行程」 */
    trip?: StampTrip | null
}
/** 存在這台裝置的樣子。uid：哪個帳號的；at：最後修改；sent：雲端上那份的修改時間；gone：刪掉了、還沒告訴雲端 */
interface Row extends Stamp { uid?: string; at?: string; sent?: string; gone?: boolean }

const STORE = 'stamps'
/** 最多備份幾顆 */
export const MAX_CLOUD_STAMPS = 500
const CURSOR = 'easy_trip_stamps_cursor_v1:'
const db = openIdb('easy_trip_stamps', 1, d => { d.createObjectStore(STORE, { keyPath: 'id' }) })

export const stampBox = reactive({
    list: [] as Stamp[], loaded: false, error: '',
    /** off 沒登入、busy 備份中、ok 好了、wait 還沒送出去 */
    backup: 'off' as 'off' | 'busy' | 'ok' | 'wait',
})
let uid = ''

const newestFirst = (a: Stamp, b: Stamp) => b.createdAt.localeCompare(a.createdAt)
const plain = ({ uid: _u, at: _a, sent: _s, gone: _g, ...s }: Row): Stamp => s
const rows = () => db.read(STORE, s => s.getAll() as IDBRequest<Row[]>)
const put = (r: Row) => db.write(STORE, s => { s(STORE).put(JSON.parse(JSON.stringify(r))) })
/** 沒登入時只看得到沒有歸給帳號的 */
const mine = (r: Row) => !r.uid || r.uid === uid

export async function loadStamps(): Promise<void> {
    try {
        stampBox.list = (await rows()).filter(r => mine(r) && !r.gone).map(plain).sort(newestFirst)
        stampBox.error = ''
    } catch (e) {
        console.warn('[stampBox] 讀取失敗', e)
        stampBox.error = '印章盒打不開。用無痕視窗的話，換成一般視窗再試一次。'
    } finally {
        stampBox.loaded = true
    }
}

const now = () => new Date().toISOString()
export async function saveStamp(stamp: Stamp): Promise<void> {
    try {
        const old = uid ? (await rows()).find(r => r.id === stamp.id) : undefined
        await put({ ...stamp, at: now(), ...(uid ? { uid } : {}), ...(old?.sent ? { sent: old.sent } : {}) })
    } catch (e) {
        console.warn('[stampBox] 儲存失敗', e)
        throw new Error(isQuotaError(e) ? '這台裝置的空間不夠，刪掉幾顆印章再試一次' : '印章沒有存起來，再試一次')
    }
    stampBox.list = [stamp, ...stampBox.list.filter(x => x.id !== stamp.id)].sort(newestFirst)
    keepStorage()
    void syncStamps()
}

export async function deleteStamp(id: string): Promise<void> {
    try {
        const old = uid ? (await rows()).find(r => r.id === id) : undefined
        // 雲端可能有：先留個記號，等告訴雲端以後才真的拿掉
        if (old) await put({ ...old, uid, art: '', image: '', at: now(), gone: true })
        else await db.write(STORE, s => { s(STORE).delete(id) })
    } catch (e) {
        console.warn('[stampBox] 刪除失敗', e)
        throw new Error('刪除失敗，再試一次')
    }
    stampBox.list = stampBox.list.filter(x => x.id !== id)
    void syncStamps()
}

// ---- 雲端備份 ----
interface CloudStamp { v: 1; at: string; /** Stamp 的 JSON，空字串代表刪掉了 */ body: string }

/** 拿別台裝置新的，再送這台還沒送的。同一顆兩邊都改過，留比較晚改的 */
async function sync(me: string) {
    const { db: cloud } = await getFirebase()
    const { collection, doc, getDocsFromServer, orderBy, query, runTransaction, serverTimestamp, Timestamp, where } = await import('firebase/firestore')
    const col = collection(cloud, 'users', me, 'stamps')
    // 只問上次之後變過的，不用每次都整盒重抓。往前多抓 1 分鐘，免得漏掉同時寫入的
    const since = Number(localStorage.getItem(CURSOR + me)) || 0
    const snap = await getDocsFromServer(since ? query(col, where('up', '>', Timestamp.fromMillis(since - 60_000)), orderBy('up')) : query(col, orderBy('up')))
    if (uid !== me) return
    let local = new Map((await rows()).map(r => [r.id, r]))
    let last = since
    for (const d of snap.docs) {
        const c = d.data() as CloudStamp & { up?: { toMillis(): number } }, r = local.get(d.id)
        last = Math.max(last, c.up?.toMillis() || 0)
        // 這一顆在這台裝置是別的帳號的，不動它
        if (r?.uid && r.uid !== me) continue
        if (r && (r.at || '') >= c.at) { if (r.at === c.at && r.sent !== c.at) await put({ ...r, uid: me, sent: c.at }); continue }
        if (!c.body) { if (r) await db.write(STORE, s => { s(STORE).delete(d.id) }); continue }
        try { await put({ ...(JSON.parse(c.body) as Stamp), id: d.id, uid: me, at: c.at, sent: c.at }) } catch (e) { if (isQuotaError(e)) throw e; console.warn('[stampBox] 這顆讀不懂', d.id) }
    }
    local = new Map((await rows()).map(r => [r.id, r]))
    let room = MAX_CLOUD_STAMPS - [...local.values()].filter(r => r.uid === me && r.sent && !r.gone).length, full = false
    for (const r of [...local.values()].filter(x => (!x.uid || x.uid === me) && (!x.sent || x.sent !== x.at))) {
        if (uid !== me) return
        if (r.gone && !r.sent) { await db.write(STORE, s => { s(STORE).delete(r.id) }); continue }
        if (!r.sent && room-- <= 0) { full = true; continue }
        const at = r.at || r.createdAt || now(), ref = doc(col, r.id)
        // 交易沒網路會直接失敗，不會先排隊、之後才蓋掉別台比較新的
        const sent = await runTransaction(cloud, async tx => {
            const cur = await tx.get(ref)
            if (cur.exists() && cur.data().at > at) return false
            tx.set(ref, { v: 1, at, body: r.gone ? '' : JSON.stringify(plain(r)), up: serverTimestamp() })
            return true
        })
        // 送的時候又改了的話，下一輪再送；雲端比較新的，下一輪會拿回來
        const cur = (await rows()).find(x => x.id === r.id)
        if (!sent || !cur || (cur.at || '') !== (r.at || '')) continue
        if (r.gone) await db.write(STORE, s => { s(STORE).delete(r.id) })
        else await put({ ...cur, uid: me, at, sent: at })
    }
    if (last) localStorage.setItem(CURSOR + me, String(last))
    return !full
}

let going: Promise<void> | null = null, again = false
export function syncStamps(): Promise<void> {
    if (!uid || !isCloudConfigured) return Promise.resolve()
    if (going) { again = true; return going }
    going = (async () => {
        stampBox.backup = 'busy'
        try {
            let all: boolean | undefined
            do { again = false; all = await sync(uid) } while (again && uid)
            stampBox.backup = !uid ? 'off' : all ? 'ok' : 'wait'
        } catch (e) {
            console.warn('[stampBox] 還沒備份到雲端，先存在這台裝置', e)
            stampBox.backup = uid ? 'wait' : 'off'
        } finally { going = null }
        await loadStamps()
    })()
    return going
}

/** App.vue 呼叫一次：登入後備份，換人登入時換成那個人的 */
export function startStamps() {
    const auth = useAuthStore()
    watch(() => auth.user?.uid || '', async id => {
        uid = id
        stampBox.backup = 'off'
        if (stampBox.loaded) await loadStamps()
        // 前一個帳號的那一輪做完再開始
        if (going) await going.catch(() => {})
        if (uid === id) void syncStamps()
    }, { immediate: true })
    window.addEventListener('online', () => { if (stampBox.backup === 'wait') void syncStamps() })
}

/** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的印章 */
export async function deleteMyStamps(me: string): Promise<void> {
    const old = (await rows()).filter(r => r.uid === me)
    if (old.length) await db.write(STORE, s => old.forEach(r => s(STORE).delete(r.id)))
    localStorage.removeItem(CURSOR + me)
    await loadStamps()
    if (!isCloudConfigured) return
    const { db: cloud } = await getFirebase()
    const { collection, getDocsFromServer, writeBatch } = await import('firebase/firestore')
    const docs = (await getDocsFromServer(collection(cloud, 'users', me, 'stamps'))).docs
    for (let i = 0; i < docs.length; i += 400) {
        const b = writeBatch(cloud)
        docs.slice(i, i + 400).forEach(d => b.delete(d.ref))
        await b.commit()
    }
}

export const newStampId = () => `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
