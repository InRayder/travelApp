import { reactive } from 'vue'
import { ticketsOf } from '../services/tickets'

/** 票夾視窗（全域一個，掛在 App.vue）：行程、今天、預訂總表都能叫出來 */
export const ticketBox = reactive({ mode: '' as '' | 'show' | 'edit', id: '', title: '', at: 0 })

type Stop = { id?: string; title: string }
/** 已經有票就直接全螢幕出示，還沒有就打開來放 */
export function openTickets(ev: Stop, mode?: 'edit') {
    if (!ev.id) return
    Object.assign(ticketBox, { id: ev.id, title: ev.title, at: 0, mode: mode || (ticketsOf(ev.id).length ? 'show' : 'edit') })
}
/** 按鈕上的字 */
export const ticketLabel = (ev: Stop) => {
    const n = ticketsOf(ev.id).length
    return n ? n > 1 ? `出示票券 ${n} 張` : '出示票券' : '放票券截圖'
}
