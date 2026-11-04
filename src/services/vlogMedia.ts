/**
 * Vlog 素材縮圖：存在 IndexedDB，不佔用 localStorage
 * 只存 240px 寬的 JPEG 縮圖，原始照片、影片不會被複製
 */
const DB_NAME = 'easy_trip_vlog_media'
const STORE = 'thumbs'
const THUMB_WIDTH = 240

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise
    dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => req.result.createObjectStore(STORE)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => { dbPromise = null; reject(req.error) }
    })
    return dbPromise
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return openDb().then(db => new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    }))
}

export async function saveThumb(blob: Blob): Promise<string> {
    const id = crypto.randomUUID()
    await tx('readwrite', s => s.put(blob, id))
    return id
}

export async function getThumb(id: string): Promise<Blob | undefined> {
    return tx<Blob | undefined>('readonly', s => s.get(id))
}

export async function deleteThumb(id: string): Promise<void> {
    await tx('readwrite', s => s.delete(id))
}

const urlCache = new Map<string, string>()

/** 取得可直接放進 <img> 的網址（同一張縮圖只建立一次） */
export async function getThumbUrl(id: string): Promise<string | null> {
    if (urlCache.has(id)) return urlCache.get(id)!
    const blob = await getThumb(id).catch(() => undefined)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    urlCache.set(id, url)
    return url
}

function drawToBlob(src: CanvasImageSource, w: number, h: number): Promise<Blob> {
    const c = document.createElement('canvas')
    c.width = THUMB_WIDTH
    c.height = Math.round(THUMB_WIDTH * h / w)
    c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
    return new Promise((resolve, reject) => c.toBlob(b => (b ? resolve(b) : reject(new Error('縮圖產生失敗'))), 'image/jpeg', 0.75))
}

/** 從照片或影片產生縮圖（影片取中間或第 1 秒的畫面） */
export function makeThumbnail(file: File): Promise<Blob> {
    const url = URL.createObjectURL(file)
    const done = <T>(p: Promise<T>) => p.finally(() => URL.revokeObjectURL(url))
    if (file.type.startsWith('video')) {
        return done(new Promise((resolve, reject) => {
            const v = document.createElement('video')
            v.muted = true
            v.playsInline = true
            v.preload = 'auto'
            v.src = url
            v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2) }
            v.onseeked = () => drawToBlob(v, v.videoWidth, v.videoHeight).then(resolve, reject)
            v.onerror = () => reject(new Error('無法讀取這支影片'))
        }))
    }
    return done(new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => drawToBlob(img, img.naturalWidth, img.naturalHeight).then(resolve, reject)
        img.onerror = () => reject(new Error('無法讀取這張照片'))
        img.src = url
    }))
}
