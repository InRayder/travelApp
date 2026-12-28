import { reactive } from 'vue'
import type { Expense } from '../stores/types'
import { useNotificationStore } from '../stores/notification'

/** 同一筆帳旅伴先改了：我的修改先放在這台裝置，讓使用者選要用哪個 */
export interface ExpenseClash { id: string; title: string; mine: Partial<Expense> }

export const CLASH_KEY_PREFIX = 'easy_trip_clash_v1:'
export const expenseClashes = reactive({ tripId: '', list: [] as ExpenseClash[] })

const save = () => {
    const key = CLASH_KEY_PREFIX + expenseClashes.tripId
    if (expenseClashes.list.length) localStorage.setItem(key, JSON.stringify(expenseClashes.list))
    else localStorage.removeItem(key)
}

export function loadClashes(tripId: string) {
    if (expenseClashes.tripId === tripId) return
    expenseClashes.tripId = tripId
    try { expenseClashes.list = JSON.parse(localStorage.getItem(CLASH_KEY_PREFIX + tripId) || '[]') || [] } catch { expenseClashes.list = [] }
}

export function addClash(tripId: string, id: string, title: string, mine: Partial<Expense>) {
    loadClashes(tripId)
    const old = expenseClashes.list.find(c => c.id === id)
    const next = { id, title, mine: { ...old?.mine, ...mine } }
    if (JSON.stringify(old) === JSON.stringify(next)) return
    expenseClashes.list = [...expenseClashes.list.filter(c => c.id !== id), next]
    save()
    useNotificationStore().add(`「${title || '這筆帳'}」旅伴也剛改過，先留旅伴的。到記帳頁選要用哪一個`, 'warning', 8000)
}

export function dropClash(id: string) {
    expenseClashes.list = expenseClashes.list.filter(c => c.id !== id)
    save()
}
