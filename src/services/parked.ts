/**
 * 東西放哪：車停哪、行李放哪一櫃。位置和照片只存在這台裝置的 IndexedDB，不上傳、旅伴看不到。
 * 不跟著行程走：車子不會因為切換行程就不見。
 */
import { reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { isQuotaError, openIdb } from '../utils/idb'
import type { ParkedKind } from '../utils/parked'
import { canSee } from './tickets'

export interface Parked {
    id: string
    kind: ParkedKind
    /** 樓層、櫃號 */
    note: string
    at: string
    /** 幾點前要拿（ISO） */
    due?: string
    /** acc：誤差幾公尺 */
    pos?: { lat: number; lng: number; acc: number }
    /** data URL */
    photo?: string
    /** 哪個帳號記的；沒登入時沒有這欄 */
    uid?: string
}

const STORE = 'items'
const db = openIdb('easy_trip_parked', 1, d => { d.createObjectStore(STORE, { keyPath: 'id' }) })
const rows = () => db.read(STORE, s => s.getAll() as IDBRequest<Parked[]>)

/** taken：剛按了「拿到了」的，還可以復原 */
export const parked = reactive({ uid: '', list: [] as Parked[], taken: null as Parked | null })
/** 記一筆的視窗（掛在 App.vue）：今天頁和阿琵的快速動作都能叫出來 */
export const parkSheet = reactive({ open: false })

async function load() {
    const { uid } = parked
    const list = (await rows()).filter(p => canSee(p, uid)).sort((a, b) => b.at.localeCompare(a.at))
    if (parked.uid === uid) parked.list = list
}

/** App.vue 呼叫一次：登入或登出時重新讀 */
export function startParked() {
    const auth = useAuthStore()
    watch(() => auth.user?.uid || '', uid => {
        Object.assign(parked, { uid, list: [], taken: null })
        load().catch(e => console.warn('[parked] 讀不到', e))
    }, { immediate: true })
}

async function put(p: Parked) {
    try { await db.write(STORE, s => { s(STORE).put(p) }) }
    catch (e) {
        console.warn('[parked] 儲存失敗', e)
        throw new Error(isQuotaError(e) ? '這台裝置的空間不夠，不放照片再試一次' : '沒有存起來。用無痕視窗的話，換成一般視窗再試一次')
    }
    parked.list = [p, ...parked.list.filter(x => x.id !== p.id)].sort((a, b) => b.at.localeCompare(a.at))
}

export async function addParked(p: Omit<Parked, 'id' | 'at' | 'uid'>): Promise<void> {
    await put({ ...p, id: crypto.randomUUID(), at: new Date().toISOString(), ...(parked.uid ? { uid: parked.uid } : {}) })
    parked.taken = null
}

/** 拿到了：從裝置刪掉，畫面上留一份給「復原」 */
export async function takeParked(id: string): Promise<void> {
    const p = parked.list.find(x => x.id === id)
    if (!p) return
    await db.write(STORE, s => { s(STORE).delete(id) })
    parked.list = parked.list.filter(x => x.id !== id)
    // 畫面上的是 Vue 的代理物件，直接存回 IndexedDB 會失敗，先換成普通的
    parked.taken = JSON.parse(JSON.stringify(p))
}
export async function undoTake(): Promise<void> {
    const p = parked.taken
    if (!p) return
    await put(JSON.parse(JSON.stringify(p)))
    parked.taken = null
}

/** 刪除帳號時：刪掉這個帳號記的 */
export async function deleteMyParked(uid: string): Promise<void> {
    const mine = (await rows()).filter(p => p.uid === uid)
    if (mine.length) await db.write(STORE, s => mine.forEach(p => { s(STORE).delete(p.id) }))
    parked.list = parked.list.filter(p => p.uid !== uid)
    parked.taken = null
}

/** 現在的位置；沒開權限或抓不到就回傳 null，照片和文字照樣記得住 */
export function whereNow(): Promise<Parked['pos'] | null> {
    if (!navigator.geolocation) return Promise.resolve(null)
    return new Promise(resolve => navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 15_000 },
    ))
}
