import { describe, it, expect, beforeEach, vi } from 'vitest'
import { removeLegacyVlogData, LEGACY_VLOG_DB } from '../legacyCleanup'

describe('removeLegacyVlogData', () => {
    beforeEach(() => localStorage.clear())

    it('刪掉 Vlog 的 localStorage 資料與縮圖資料庫，其他資料保留', () => {
        localStorage.setItem('easy_trip_vlog_v1_trip1', '[]')
        localStorage.setItem('easy_trip_vlog_prefs_v1', '{}')
        localStorage.setItem('easy_trip_trip1', 'keep')
        const idb = { deleteDatabase: vi.fn() } as unknown as IDBFactory

        expect(removeLegacyVlogData(localStorage, idb)).toBe(2)
        expect(localStorage.getItem('easy_trip_vlog_v1_trip1')).toBeNull()
        expect(localStorage.getItem('easy_trip_vlog_prefs_v1')).toBeNull()
        expect(localStorage.getItem('easy_trip_trip1')).toBe('keep')
        expect(idb.deleteDatabase).toHaveBeenCalledWith(LEGACY_VLOG_DB)
    })

    it('沒有舊資料時不動資料庫', () => {
        const idb = { deleteDatabase: vi.fn() } as unknown as IDBFactory
        expect(removeLegacyVlogData(localStorage, idb)).toBe(0)
        expect(idb.deleteDatabase).not.toHaveBeenCalled()
    })
})
