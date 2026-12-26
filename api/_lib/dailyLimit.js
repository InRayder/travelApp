/**
 * 讀連結、查店家、建立行事曆網址、問 LINE 阿琵、Claude 連接器的每人每日上限。平常用不到，只擋一直狂打的。
 * 記在 apiUsage/{日期}，只有伺服器能讀寫；台灣時間午夜重算。
 */
import { FieldValue } from 'firebase-admin/firestore'
import { taipeiDayKey } from './aiCore.js'

export const DAILY_LIMITS = { link: 200, tabelog: 400, calendar: 60, line: 300, connect: 60, mcp: 600 }

/** 記一次，回傳是不是超過了。資料庫一時連不上就先放行，不要連正常使用都擋掉 */
export async function overLimit(db, uid, kind) {
    try {
        const ref = db.doc(`apiUsage/${taipeiDayKey()}`)
        const snap = await ref.get()
        if ((snap.data()?.[kind]?.[uid] || 0) >= DAILY_LIMITS[kind]) return true
        await ref.set({ [kind]: { [uid]: FieldValue.increment(1) } }, { merge: true })
    } catch (e) {
        console.warn('[dailyLimit] 沒記到次數', e?.message)
    }
    return false
}
