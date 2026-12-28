import { useAiAvailable } from '../../composables/useAiAvailable'
import { openAiSnap } from '../../composables/useAiSnap'
import { showCards } from '../../composables/useShowCards'
import type { Event } from '../../stores/types'
import { webUrl } from '../../utils/discounts'
import { placeLink } from '../../utils/foodLink'

export type StopLink = { id: string; label: string; icon: string; url?: string; act?: () => void }

/** 一站的連結，有資料才出現：Tabelog／官網、拍菜單、飲食卡、買門票、訂房頁 */
export function useStopLinks() {
    const ai = useAiAvailable()
    return (e: Event): StopLink[] => {
        const p = placeLink(e), out: StopLink[] = []
        if (p) out.push({ id: 'link', label: p.label, icon: p.icon, url: webUrl(e.link) })
        if (e.category === 'food' && ai.value) out.push({ id: 'menu', label: '拍菜單', icon: 'fa-solid fa-language', act: () => openAiSnap('menu') })
        if (e.category === 'food') out.push({ id: 'food', label: '飲食卡', icon: 'fa-solid fa-utensils', act: () => { showCards.mode = 'diet' } })
        if (webUrl(e.ticketLink)) out.push({ id: 'buy', label: '買門票', icon: 'fa-solid fa-ticket', url: webUrl(e.ticketLink) })
        if (webUrl(e.bookingLink)) out.push({ id: 'booking', label: '訂房頁', icon: 'fa-solid fa-calendar-check', url: webUrl(e.bookingLink) })
        return out
    }
}
