/**
 * 清掉已移除功能留在裝置上的資料（v0.6 移除 Vlog Studio 與 AI 相機）。
 * - localStorage：`easy_trip_vlog_v1_<tripId>`（每趟的 Vlog 專案）、`easy_trip_vlog_prefs_v1`
 * - IndexedDB：`easy_trip_vlog_media`（速記縮圖）
 * 每次啟動都跑也沒關係：找不到資料就什麼都不做。
 */
export const LEGACY_VLOG_KEY_PREFIX = 'easy_trip_vlog_'
export const LEGACY_VLOG_DB = 'easy_trip_vlog_media'

export function removeLegacyVlogData(storage: Storage = localStorage, idb: IDBFactory | undefined = globalThis.indexedDB): number {
    const keys: string[] = []
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i)
        if (key && key.startsWith(LEGACY_VLOG_KEY_PREFIX)) keys.push(key)
    }
    keys.forEach(key => storage.removeItem(key))
    if (keys.length > 0 && idb) {
        try {
            idb.deleteDatabase(LEGACY_VLOG_DB)
        } catch (e) {
            console.warn('清除舊 Vlog 縮圖失敗', e)
        }
    }
    return keys.length
}
