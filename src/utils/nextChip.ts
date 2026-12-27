import type { Event } from '../stores/types'
import { hm, minutesLate } from './actual'
import { parseTime } from './time'
import { leaveText, nowMinutes } from './today'

/** 下一站最重要的一句：幾分鐘後出門、到附近了、或晚了多久 */
export function nextChip(e: Event | null, now: Date, leaveInMinutes: number | null, near: boolean): string {
    if (near) return '你在附近，到了嗎？'
    const over = e ? minutesLate(e.time, hm(now)) : 0
    // 時間過了還沒按到了：告訴他晚多久，比「該出門了」有用
    return e && over >= 0 && parseTime(e.time) <= nowMinutes(now) ? (over ? `比計畫晚 ${over} 分了` : '現在該到了') : leaveText(leaveInMinutes)
}
