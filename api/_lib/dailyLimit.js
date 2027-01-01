/**
 * 讀連結、建立行事曆網址和桌布網址、問 LINE 阿琵、AI 聊天 App 連接器的每人每日上限。平常用不到，只擋一直狂打的。
 * 記在 apiUsage/{日期}，只有伺服器能讀寫；台灣時間午夜重算。
 */
import { FieldValue } from 'firebase-admin/firestore'
import { taipeiDayKey } from './aiCore.js'

export const DAILY_LIMITS = { link: 200, calendar: 60, wallpaper: 60, line: 300, connect: 60, mcp: 600, /** 每個邀請連結 */ offline: 200, /** 每個投票連結、每個人 */ vote: 1500 }

/**
 * 記一次，回傳是不是超過了。資料庫一時連不上就先放行，不要連正常使用都擋掉。
 * 給 later 陣列的話，次數不等寫完就先回，由呼叫的人在結束前等它
 */
export async function overLimit(db, uid, kind, later) {
    const missed = (e) => console.warn('[dailyLimit] 沒記到次數', e?.message)
    try {
        const ref = db.doc(`apiUsage/${taipeiDayKey()}`)
        const snap = await ref.get()
        if ((snap.data()?.[kind]?.[uid] || 0) >= DAILY_LIMITS[kind]) return true
        const saved = ref.set({ [kind]: { [uid]: FieldValue.increment(1) } }, { merge: true })
        if (later) later.push(saved.catch(missed))
        else await saved
    } catch (e) {
        missed(e)
    }
    return false
}
