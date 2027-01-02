import { useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip'
import type { Event } from '../stores/types'
import type { QuickAction, SwipeLeft } from '../utils/quickPrefs'
import type { MenuItem } from '../data/menuItems'
import { openLink, seenNew } from '../services/menu'
import { ticketsOf } from '../services/tickets'
import { askArrival, askHere, askStop } from '../services/arrive'
import { parkSheet, whereNow } from '../services/parked'
import { distanceKm } from '../services/tripCheck'
import { arrivedText, hm } from '../utils/actual'
import { countsAsPlace } from '../utils/collection'
import { activeMeet, canMeet, openMeet } from '../services/meet'
import { dayIsoDate, directionsUrl } from '../utils/today'
import { openAiSnap } from './useAiSnap'
import { openLots } from './useLots'
import { openTickets } from './useTickets'
import { buzz, openFind, openSheet, phone, phoneToast, type FindFor } from './usePhone'
import { showCards } from './useShowCards'
import { useTripNow } from './useTripNow'

/** 阿琵的快速動作和一站往左滑，按下去真的做事的地方 */
export function usePhoneActions(openTrips: () => void) {
    const store = useTripStore(), router = useRouter(), trip = useTripNow()

    const navigate = (e: Event) => { window.open(directionsUrl(e), '_blank', 'noopener') }

    function go(item: MenuItem) {
        seenNew(item)
        if (item.link) return openLink(item)
        if (item.action === 'settings') return store.setSettingsOpen(true)
        if (item.action === 'trips') return openTrips()
        if (item.action === 'snap') return openAiSnap('menu')
        if (item.to) void router.push(item.to)
    }

    /** 對某一站做事 */
    function onStop(kind: SwipeLeft, event: Event, day: number) {
        if (kind === 'nav') return navigate(event)
        if (kind === 'expense') { if (store.guardExpense()) openSheet('expense', { day, event }); return }
        openTickets(event)
    }

    function arrive(event: Event, day: number, snap = false) {
        if (!event.id) return
        const before = (store.days[day]?.events || []).filter(e => e !== event && trip.recOf(e)?.s === 'visited'), iso = dayIsoDate(store.startDate, day)
        const { time, undo } = trip.mark(event, day)
        buzz(15)
        phoneToast(`到${event.title}了${time ? `，${time}` : ''}${trip.demo.value ? '（範例，不會存）' : ''}`, undo)
        // 今天到的才問要不要拍；補記以前的不問
        if (!time) return
        if (snap) return void askStop(event, iso, time, trip.demo.value)
        void askArrival({ event, date: iso, time, text: arrivedText(time, event.time), demo: trip.demo.value, before, undo, still: () => !!trip.recOf(event) })
    }

    /** 票券：下一站、現在這站有票就直接出示，都沒有就挑一站 */
    function tickets() {
        const { next, current } = trip.live.value, has = [next, current].find(e => e && ticketsOf(e.id).length)
        if (has) return openTickets(has)
        if (store.days.some(d => d.events.some(e => ticketsOf(e.id).length || e.transports?.some(t => t.passId)))) return openFind('ticket')
        phoneToast('還沒有放票券。在行程點開一站，按「票券」就能放')
    }

    /** 拍一下：在今天某一站旁邊就拍那一站，不然看現在在哪座城市 */
    async function snap(day: number) {
        phoneToast('看一下這裡是哪裡…')
        const at = await whereNow(), iso = dayIsoDate(store.startDate, day), time = hm(new Date()), demo = trip.demo.value
        const places = trip.todayEvents.value.filter(countsAsPlace)
        const far = (e: Event) => (at && distanceKm(at, e)) ?? Infinity
        const near = places.filter(e => far(e) <= .3).sort((a, b) => far(a) - far(b))[0]
        phone.toast = null
        if (near) return trip.recOf(near) ? askStop(near, iso, time, demo) : arrive(near, day, true)
        if (at) { if (!await askHere(at, iso, time, demo)) phoneToast('這裡還認不出是哪座城市'); return }
        // 抓不到位置：拍最後到的那一站
        const last = places.filter(e => trip.recOf(e)?.s === 'visited').pop()
        if (last) return askStop(last, iso, time, demo)
        phoneToast('抓不到現在的位置。到手機設定允許定位，或先在今天頁按「到了」')
    }

    function run(a: QuickAction) {
        phone.fan = false
        if (store.isSettingsOpen) store.setSettingsOpen(false)
        if (a.item) return go(a.item)
        const { next, current, here } = trip.live.value, day = trip.today.value
        const during = (what: string) => { if (day < 0) phoneToast(`旅途中才能用「${what}」`); return day >= 0 }
        switch (a.id) {
            case 'receipt': if (store.guardExpense()) openAiSnap('receipt'); return
            case 'menu': return openAiSnap('menu')
            case 'expense': {
                if (!store.guardExpense()) return
                const event = current || next
                return openSheet('expense', event ? { day, event } : undefined)
            }
            case 'arrive': {
                if (!during('到了')) return
                const event = next || (here ? null : current)
                return event ? arrive(event, day) : phoneToast('今天的都記好了')
            }
            case 'snap': if (during('拍一下')) void snap(day); return
            case 'ticket': return tickets()
            case 'nav': return next || current ? navigate((next || current)!) : openFind('nav')
            case 'find': return openFind()
            case 'ai': store.isAiAssistantOpen = true; return
            case 'taxi': showCards.mode = 'pick'; return
            case 'food': showCards.mode = 'diet'; return
            case 'park': parkSheet.open = true; return
            case 'meet': {
                if (activeMeet(new Date())) { void router.push('/today'); return }
                if (!during('約集合')) return
                return canMeet.value ? openMeet(day) : phoneToast('要有旅伴加入這趟雲端行程，才能約集合')
            }
            case 'lot': if (during('阿琵抽籤')) openLots(day); return
            case 'stay': if (during('回住宿')) { if (trip.stay.value) openSheet('stay'); else phoneToast('行程裡還沒有今晚的住宿') } return
            case 'replan': if (during('計畫有變') && store.guardEdit()) openSheet('replan'); return
            case 'train': case 'weather': case 'diary': if (during(a.label)) openSheet(a.id); return
        }
    }
    const pickFor = (purpose: FindFor, event: Event) => purpose === 'nav' ? navigate(event) : openTickets(event)
    return { trip, run, go, onStop, arrive, pickFor }
}
