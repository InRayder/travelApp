import { markRaw, reactive } from 'vue'
import type { OrderDraft } from '../utils/orders'

export interface OrderPlanning {
    /** 核對好的訂單交給誰 */
    take: (orders: OrderDraft[]) => void
    /** 去哪個國家，讀行事曆檔換算當地時間用 */
    country: string
}

/** 匯入訂單視窗（全域一個，掛在 App.vue）：預訂總表、貼上分享、建立行程都能叫出來 */
export const orderImport = reactive<{ open: boolean; file: File | null; planning: OrderPlanning | null }>({ open: false, file: null, planning: null })

/** file：已經有的檔案（例如從其他 App 分享進來的），打開就直接讀 */
export function openOrderImport(file: File | null = null) {
    orderImport.file = file
    orderImport.planning = null
    orderImport.open = true
}

/** 還在建立行程：不管日期，核對完交回去，不碰目前打開的行程 */
export function openOrderImportFor(planning: OrderPlanning) {
    orderImport.file = null
    orderImport.planning = markRaw(planning)
    orderImport.open = true
}
