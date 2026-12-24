/**
 * 印章盒：做好的旅遊印章。
 * 存在這台裝置的 IndexedDB（圖片放 localStorage 很快就滿），不上傳、旅伴看不到。
 * 存的是線條圖和文字，不存原本的照片；換名字、日期、外框、印泥色都不用重做。
 */
import { reactive } from 'vue'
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

const STORE = 'stamps'
const db = openIdb('easy_trip_stamps', 1, d => { d.createObjectStore(STORE, { keyPath: 'id' }) })

export const stampBox = reactive({ list: [] as Stamp[], loaded: false, error: '' })

const newestFirst = (a: Stamp, b: Stamp) => b.createdAt.localeCompare(a.createdAt)

export async function loadStamps(): Promise<void> {
    try {
        const all = await db.read(STORE, s => s.getAll() as IDBRequest<Stamp[]>)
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
        await db.write(STORE, s => { s(STORE).put({ ...stamp }) })
    } catch (e) {
        console.warn('[stampBox] 儲存失敗', e)
        throw new Error(isQuotaError(e) ? '這台裝置的空間不夠，刪掉幾顆印章再試一次' : '印章沒有存起來，再試一次')
    }
    stampBox.list = [stamp, ...stampBox.list.filter(x => x.id !== stamp.id)].sort(newestFirst)
    keepStorage()
}

export async function deleteStamp(id: string): Promise<void> {
    try {
        await db.write(STORE, s => { s(STORE).delete(id) })
    } catch (e) {
        console.warn('[stampBox] 刪除失敗', e)
        throw new Error('刪除失敗，再試一次')
    }
    stampBox.list = stampBox.list.filter(x => x.id !== id)
}

export const newStampId = () => `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
