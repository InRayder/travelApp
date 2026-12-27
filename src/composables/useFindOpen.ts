import { useRouter } from 'vue-router'
import type { FindAct, FindLink } from '../data/findLinks'
import type { MenuItem } from '../data/menuItems'
import type { FindTarget } from '../services/findFeatures'
import { parkSheet } from '../services/parked'
import { useTripStore } from '../stores/trip'
import { openAiSnap } from './useAiSnap'
import { openListImport } from './useListImport'
import { openOrderImport } from './useOrderImport'
import { showCards } from './useShowCards'

/** 「找東西」點了一個功能，去哪裡。quick：手機才有，跟阿琵的快速動作一樣直接做 */
export function useFindOpen(o: { page: (item: MenuItem) => void; trips: () => void; quick?: (id: string) => void }) {
    const store = useTripStore(), router = useRouter()
    const acts: Record<FindAct, () => void> = {
        taxi: () => { showCards.mode = 'pick' },
        food: () => { showCards.mode = 'diet' },
        park: () => { parkSheet.open = true },
        receipt: () => { if (store.guardExpense()) openAiSnap('receipt') },
        menu: () => openAiSnap('menu'),
        ai: () => { store.isAiAssistantOpen = true },
        orders: () => { if (store.guardEdit()) openOrderImport() },
        list: () => { if (store.guardEdit()) openListImport() },
        tour: () => store.startTour(),
        trips: o.trips,
    }
    const link = (l: FindLink) => {
        if (l.quick && o.quick) return o.quick(l.quick)
        if (l.act) return acts[l.act]()
        if (l.to) void router.push(l.to)
    }
    return (t: FindTarget) => {
        if ('page' in t) return o.page(t.page)
        if ('link' in t) return link(t.link)
        if ('setting' in t) return store.setSettingsOpen(true, t.setting.tab, t.setting.at)
        void router.push({ path: '/help', query: { f: t.help } })
    }
}
