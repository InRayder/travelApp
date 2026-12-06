import type { Day, Event } from '../types'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** 依行程開始日期與第幾天（從 0 開始）產生顯示用字串，例如 `9/10 (Tue)` */
export function formatDayDateStr(startDate: string, dayIndex: number): string {
    const start = new Date(startDate)
    const date = new Date(start)
    date.setDate(start.getDate() + dayIndex)
    return `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAYS[date.getDay()]})`
}

/** 依開始日期重新計算每一天的日期字串（就地修改） */
export function recalculateDayStrings(days: Day[], startDate: string): void {
    days.forEach((day, index) => {
        day.dateStr = formatDayDateStr(startDate, index)
    })
}

/** 依開始時間排序（就地修改） */
export function sortEventsByTime(events: Event[]): void {
    events.sort((a, b) => a.time.localeCompare(b.time))
}
