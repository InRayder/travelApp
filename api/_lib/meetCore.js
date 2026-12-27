/** 集合的時間怎麼寫、LINE 問「集合」怎麼回。純函式；資料由 src/services/meet.ts 寫進 trips/{id}/meet */
import { addDays, HOME_ZONE, validTimeZone, zonedParts } from '../../shared/reminders.js'

/** 過了集合時間多久就不算了，跟 src/utils/meet.ts 一樣 */
export const MEET_KEEP_MS = 60 * 60_000

/** 照約的人那支手機的時區寫：「16:00」「明天 09:00」 */
export function meetTime(m, now) {
    const tz = validTimeZone(m.tz) ? m.tz : HOME_ZONE
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(m.at)
    const day = zonedParts(m.at, tz).date, today = zonedParts(now, tz).date
    return `${day === today ? '' : day === addDays(today, 1) ? '明天 ' : `${Number(day.slice(5, 7))}/${Number(day.slice(8))} `}${time}`
}

export const isMeetOn = (m, now) => !!m && !m.off && Number.isFinite(m.at) && now < m.at + MEET_KEEP_MS
