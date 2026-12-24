/** IndexedDB 的小包裝：打開、讀、寫。圖片放 localStorage 很快就滿，所以印章和手札都存在這裡 */
export interface Idb {
    read<T>(store: string, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T>
    /** 等整筆交易寫完才算存好；空間不足是在交易這一層失敗 */
    write(stores: string | string[], fn: (store: (name: string) => IDBObjectStore) => void): Promise<void>
}

export function openIdb(name: string, version: number, upgrade: (db: IDBDatabase) => void): Idb {
    let opening: Promise<IDBDatabase> | null = null
    function open(): Promise<IDBDatabase> {
        if (opening) return opening
        const p = new Promise<IDBDatabase>((resolve, reject) => {
            const r = indexedDB.open(name, version)
            r.onupgradeneeded = () => upgrade(r.result)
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
    return {
        async read(store, fn) {
            const db = await open()
            return new Promise((resolve, reject) => {
                const r = fn(db.transaction(store).objectStore(store))
                r.onsuccess = () => resolve(r.result)
                r.onerror = () => reject(r.error)
            })
        },
        async write(stores, fn) {
            const db = await open()
            await new Promise<void>((resolve, reject) => {
                const tx = db.transaction(stores, 'readwrite')
                tx.oncomplete = () => resolve()
                tx.onerror = tx.onabort = () => reject(tx.error)
                fn(n => tx.objectStore(n))
            })
        },
    }
}

export const isQuotaError = (e: unknown) => (e as DOMException | null)?.name === 'QuotaExceededError'
/** 請瀏覽器不要在空間不足時自動清掉；不答應也沒關係 */
export const keepStorage = () => { void navigator.storage?.persist?.().catch(() => false) }
