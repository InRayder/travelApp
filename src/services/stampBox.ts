/**
 * 印章盒：做好的旅遊印章。
 * 存在這台裝置的 IndexedDB（圖片放 localStorage 很快就滿），不上傳、旅伴看不到。
 * 存的是線條圖和文字，不存原本的照片；換名字、日期、外框、印泥色都不用重做。
 */
import { reactive } from 'vue'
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

const DB_NAME = 'easy_trip_stamps'
const STORE = 'stamps'

export const stampBox = reactive({ list: [] as Stamp[], loaded: false, error: '' })

const request = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
})

let opening: Promise<IDBDatabase> | null = null
function openDb(): Promise<IDBDatabase> {
    if (opening) return opening
    const p = new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open(DB_NAME, 1)
        r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
        r.onsuccess = () => {
            // 別的分頁要升級、或系統把連線關掉時，下次重新打開
            r.result.onversionchange = () => { r.result.close(); opening = null }
            r.result.onclose = () => { opening = null }
            resolve(r.result)
        }
        r.onerror = () => reject(r.error)
        r.onblocked = () => reject(new Error('blocked'))
    })
    opening = p
    p.catch(() => { opening = null })
    return p
}

/** 等整筆交易寫完才算存好；空間不足是在交易這一層失敗 */
async function write(fn: (s: IDBObjectStore) => void): Promise<void> {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onerror = tx.onabort = () => reject(tx.error)
        fn(tx.objectStore(STORE))
    })
}

const newestFirst = (a: Stamp, b: Stamp) => b.createdAt.localeCompare(a.createdAt)

export async function loadStamps(): Promise<void> {
    try {
        const db = await openDb()
        const all = await request(db.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<Stamp[]>)
        stampBox.list = all.sort(newestFirst)
        stampBox.error = ''
    } catch (e) {
        console.warn('[stampBox] 讀取失敗', e)
        stampBox.error = '印章盒打不開。用無痕視窗的話，換成一般視窗再試一次。'
    } finally {
        stampBox.loaded = true
    }
}

export async function saveStamp(stamp: Stamp): Promise<void> {
    try {
        await write(s => { s.put({ ...stamp }) })
    } catch (e) {
        console.warn('[stampBox] 儲存失敗', e)
        throw new Error((e as DOMException | null)?.name === 'QuotaExceededError' ? '這台裝置的空間不夠，刪掉幾顆印章再試一次' : '印章沒有存起來，再試一次')
    }
    stampBox.list = [stamp, ...stampBox.list.filter(x => x.id !== stamp.id)].sort(newestFirst)
    // 請瀏覽器不要在空間不足時自動清掉；不答應也沒關係
    void navigator.storage?.persist?.().catch(() => false)
}

export async function deleteStamp(id: string): Promise<void> {
    try {
        await write(s => { s.delete(id) })
    } catch (e) {
        console.warn('[stampBox] 刪除失敗', e)
        throw new Error('刪除失敗，再試一次')
    }
    stampBox.list = stampBox.list.filter(x => x.id !== id)
}

export const newStampId = () => `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
