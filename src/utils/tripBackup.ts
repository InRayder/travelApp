/**
 * 行程備份（設定 → 系統 → 匯出/匯入 JSON）的純邏輯。
 */

/** 把 localStorage 中的行程資料轉成縮排過的 JSON 供匯出；沒有資料或格式錯誤時回傳 null */
export function formatTripBackup(raw: string | null): string | null {
    if (!raw) return null
    try {
        return JSON.stringify(JSON.parse(raw), null, 2)
    } catch (e) {
        console.error('Data parse failed', e)
        return null
    }
}

/** 匯出檔名，例如 easy_trip_backup_2026-12-06.json */
export const backupFileName = (date = new Date()) =>
    `easy_trip_backup_${date.toISOString().slice(0, 10)}.json`

/**
 * 把使用者匯入的 JSON 轉成要寫入 localStorage 的字串（寫入後由 store.loadData 負責完整遷移）。
 * - 相容被 JSON.stringify 兩次的舊格式
 * - 交通類行程若完全沒有交通資料，補一段預設步行
 * 格式錯誤時丟出例外。
 */
export function prepareBackupForImport(jsonString: string): string {
    const parsed = JSON.parse(jsonString)
    const data = typeof parsed === 'string' ? JSON.parse(parsed) : parsed

    if (data?.days) {
        data.days.forEach((day: any) => {
            day.events?.forEach((event: any) => {
                if (event.category === 'transport' && !event.transport && !event.transports) {
                    // 舊版單一 transport 欄位，loadData 會轉成 transports 陣列
                    event.transport = {
                        type: 'walk',
                        company: '',
                        line: '',
                        direction: '',
                        dep: event.time,
                        arr: event.endTime || event.time,
                        cost: 0,
                        note: '預設步行'
                    }
                }
            })
        })
    }
    return JSON.stringify(data)
}
