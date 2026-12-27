/** 床頭鐘的計算（純函式，方便測試）：現在是睡前、半夜還是早上，接下來要去哪 */
import type { Day, Event } from '../stores/types'
import { parseTime } from './time'
import { departureTime, nowMinutes } from './today'

export type BedsideScene = 'night' | 'deep' | 'morn'
/** 半夜幾點開始變暗、幾點天亮、幾點以後看明天 */
const DARK = 23 * 60 + 30, DAWN = 6 * 60, EVENING = 17 * 60
/** 早班車的日子，出門前這麼久就天亮 */
const WAKE_BEFORE = 90

export interface BedsidePlan {
    scene: BedsideScene
    /** 接下來那一站在第幾天；行程外是 -1 */
    dayIndex: number
    when: '今天' | '明天'
    event: Event | null
    /** 幾點出門 */
    leaveAt: string
    /** 還有幾分鐘出門；看明天的時候不倒數 */
    leaveIn: number | null
}

const byTime = (day?: Day) => [...(day?.events || [])].filter(e => e.time).sort((a, b) => a.time.localeCompare(b.time))

/** today：今天是第幾天，出發前一天是 -1 */
export function bedsidePlan(days: Day[], today: number, now: Date): BedsidePlan {
    const min = nowMinutes(now)
    const left = min < EVENING ? byTime(days[today]).find(e => parseTime(departureTime(e)) >= min) : undefined
    const event = left || byTime(days[today + 1])[0] || null
    const leaveAt = event ? departureTime(event) : '', leave = left ? parseTime(leaveAt) : null
    const dawn = leave === null ? DAWN : Math.min(DAWN, Math.max(0, leave - WAKE_BEFORE))
    return {
        scene: min >= DARK || min < dawn ? 'deep' : min < EVENING ? 'morn' : 'night',
        dayIndex: left ? today : days[today + 1] ? today + 1 : -1,
        when: left ? '今天' : '明天',
        event, leaveAt,
        leaveIn: leave === null ? null : leave - min,
    }
}

/** 時間整晚停在同一個地方會烙印，每分鐘挪一點點（px） */
export const nudge = (now: Date) => { const m = nowMinutes(now); return { x: (m * 7) % 13 - 6, y: (m * 5) % 11 - 5 } }

/** 兩個日期差幾天：開著過了半夜，「今天」要跟著換 */
export const daysBetween = (a: Date, b: Date) =>
    Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000)
