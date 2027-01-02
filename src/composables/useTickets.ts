import { reactive } from 'vue'
import { ticketsOf } from '../services/tickets'

/** 票夾視窗（全域一個，掛在 App.vue）：行程、今天、預訂總表都能叫出來 */
export const ticketBox = reactive({ mode: '' as '' | 'show' | 'edit', id: '', title: '', at: 0, boarding: false })

type Stop = { id?: string; title: string; category?: string }
/** 航班那一站放的是登機證，按鈕和說明都換個說法 */
export const isBoarding = (ev: Pick<Stop, 'category'>) => ev.category === 'flight'
/** 已經有票就直接全螢幕出示，還沒有就打開來放 */
export function openTickets(ev: Stop, mode?: 'edit') {
    if (!ev.id) return
    Object.assign(ticketBox, { id: ev.id, title: ev.title, at: 0, boarding: isBoarding(ev), mode: mode || (ticketsOf(ev.id).length ? 'show' : 'edit') })
}
/** 按鈕上的字 */
export const ticketLabel = (ev: Stop) => {
    const n = ticketsOf(ev.id).length, name = isBoarding(ev) ? '登機證' : '票券'
    return n ? n > 1 ? `出示${name} ${n} 張` : `出示${name}` : `放${name}截圖`
}
/** 手機上三、四顆並排的小按鈕 */
export const ticketShort = (ev: Stop) => isBoarding(ev) ? '登機證' : ticketsOf(ev.id).length ? '票券' : '放票券'
