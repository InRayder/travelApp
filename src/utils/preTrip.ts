/**
 * 「行前準備」和今天頁是同一份清單（純函式）。
 * - 內建的倒數任務放進清單，標好出發前幾天放到今天頁；清單裡已經有的只補標籤
 * - 同一件事的重複項目合成一條，有一條勾過就算完成
 * - 放過的記在 handled，使用者刪掉或拿掉標籤的不會再加回來
 * 新項目的 id 固定（task-…），兩支手機同時整理也不會多一條。
 */
import { COUNTDOWN_TASKS, taskOf, type CountdownTask } from '../data/countdownTasks'
import type { ChecklistItem } from '../stores/types'

export const PRE_TRIP = 'pre-trip'
/** 「現在就放」：不管離出發多久 */
export const TODAY_NOW = 9999
const TASK_ID = 'task-'

export interface PreTrip { items: ChecklistItem[]; handled: string[] }

/** 整理好的清單；沒有要改的回傳 null。booked＝住宿和機票都標了「已訂」；tasks：這份清單管哪些任務 */
export function tidyPreTrip(old: PreTrip, dest: string, booked = false, tasks: CountdownTask[] = COUNTDOWN_TASKS): PreTrip | null {
    const items: ChecklistItem[] = [], first = new Map<string, ChecklistItem>()
    let handled = [...old.handled]
    for (const i of old.items) {
        const item = { ...i }, task = taskOf(item.text)
        // 換了目的地：別國限定、還沒勾的內建項目收起來，換回來會再出現
        if (task?.only && !task.only.includes(dest) && item.id === TASK_ID + task.id && !item.checked) {
            handled = handled.filter(id => id !== task.id)
            continue
        }
        const same = task && first.get(task.id)
        if (!same) {
            items.push(item)
            if (task) first.set(task.id, item)
            continue
        }
        same.checked ||= item.checked
        if (same.today === undefined && item.today !== undefined) same.today = item.today
        if (!same.owner && item.owner) same.owner = item.owner
        if (!same.link && item.link) same.link = item.link
    }
    for (const task of tasks) {
        if (handled.includes(task.id) || (task.only && !task.only.includes(dest))) continue
        handled.push(task.id)
        const have = first.get(task.id)
        if (have) have.today ??= task.from
        else {
            const item = { id: TASK_ID + task.id, text: task.text, checked: false, today: task.from }
            items.push(item)
            first.set(task.id, item)
        }
    }
    const booking = first.get('booking')
    if (booked && booking) booking.checked = true
    const next = { items, handled }
    return JSON.stringify(next) === JSON.stringify({ items: old.items, handled: old.handled }) ? null : next
}

/** App 自己放進來、還沒動過的那一條 */
export const isUntouched = (i: ChecklistItem) => { const t = taskOf(i.text); return !!t && i.id === TASK_ID + t.id && i.text === t.text && !i.checked && !i.owner && !i.link && i.today === t.from }

/** 今天頁現在要列的：時間到了的，沒勾的在前面、越急的越前面 */
export function todayItems<T extends ChecklistItem>(items: T[], daysUntil: number): T[] {
    return items.filter(i => i.today !== undefined && daysUntil <= i.today)
        .sort((a, b) => Number(a.checked) - Number(b.checked) || a.today! - b.today!)
}

export const TODAY_CHOICES = [60, 30, 14, 7, 3, 1]

export function todayLabel(item: ChecklistItem, daysUntil: number): string {
    if (item.today === undefined) return '放到今天頁'
    return item.checked ? '今天頁' : daysUntil <= item.today ? '今天頁顯示中' : `今天頁・${item.today} 天前出現`
}
