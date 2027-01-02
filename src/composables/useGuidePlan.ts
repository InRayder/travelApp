import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { poolIdOf, rankPool } from '../services/ideaPool'
import { searchPlaces } from '../services/placeSearch'
import { distanceKm } from '../services/tripCheck'
import { useTripStore } from '../stores/trip'
import type { Event, Guide } from '../stores/types'
import { dateText } from '../utils/dayLabel'
import { guideCategory, guidePoint, nearDays, nearest, stopsByGuide, suggestTime, tripCenter, type GuideStop, type NearDay, type Point } from '../utils/guidePlan'
import { buzz, phoneToast } from './usePhone'

export interface GuideItem {
    key: string
    guide: Guide
    /** 投票、留言用的代號 */
    poolId: string
    /** 排在行程的哪幾站，沒排是空的 */
    stops: GuideStop[]
    point: Point | null
    near: NearDay | null
}

/** 找位置時，離這趟多遠以內才算是同一個地方 */
const TRIP_KM = 150

/** 手機的攻略頁和詳細頁共用：排好了沒、離哪天最近、排進去、找位置 */
export function useGuidePlan() {
    const store = useTripStore(), router = useRouter()

    const items = computed<GuideItem[]>(() => {
        const guides = store.attractionGuides || {}, stops = stopsByGuide(store.days, Object.keys(guides))
        return Object.entries(guides).map(([key, guide]) => {
            const s = stops.get(key) || [], point = guidePoint(guide, s)
            return { key, guide, poolId: poolIdOf(key, guide), stops: s, point, near: s.length ? null : nearest(nearDays(point, store.days)) }
        })
    })
    const isDone = (g: GuideItem) => g.stops.length > 0 || g.guide.status === 'visited'
    const todo = computed(() => rankPool(items.value.filter(g => !isDone(g))))
    /** 照行程的順序；標了去過、但行程上沒有的放最後 */
    const placed = computed(() => items.value.filter(isDone).sort((a, b) => {
        const x = a.stops[0], y = b.stops[0]
        return (x ? x.day : 999) - (y ? y.day : 999) || (x?.event.time || '').localeCompare(y?.event.time || '')
    }))
    const itemOf = (key: string) => items.value.find(g => g.key === key) || null

    /** 排進某一天，回傳幾點和怎麼復原。沒填時間就接在那天最近的一站後面 */
    function place(key: string, day: number, time = '') {
        const g = itemOf(key), d = store.days[day]
        if (!g || !d || !store.guardEdit()) return null
        const id = crypto.randomUUID(), { guide, point } = g
        const event: Event = {
            id, title: key, location: guide.location?.name || key, category: guideCategory(guide), cost: 0,
            time: time || timeFor(point, day),
            notes: guide.user_notes || guide.desc || '', linkedGuide: key,
            ...(point ? { lat: point.lat, lng: point.lng } : {}),
        }
        store.addEvent(day, event)
        const was = guide.status
        if (was === 'want_to_go') store.updateGuide(key, { ...guide, status: 'planned' })
        return { time: event.time, undo() {
            const i = store.days.findIndex(x => x.events.some(e => e.id === id))
            if (i >= 0) store.removeEvent(i, id)
            const now = store.attractionGuides[key]
            if (now && now.status !== was) store.updateGuide(key, { ...now, status: was })
        } }
    }
    function put(key: string, day: number, time = '') {
        const r = place(key, day, time)
        if (!r) return false
        buzz(15)
        phoneToast(`${key}排進 ${dateText(store.days[day].dateStr)} ${r.time}`, r.undo)
        return true
    }
    /** 接在那天最近的一站後面；不知道位置就接在最後一站後面 */
    function timeFor(point: Point | null, day: number) {
        const near = nearDays(point, store.days)[day]
        const last = store.days[day].events.filter(e => e.category !== 'stay' && e.category !== 'flight').slice(-1)[0] as Event | undefined
        return suggestTime(near.event ? near : last && { day, km: null, event: last })
    }

    const patch = (key: string, p: Partial<Guide>) => {
        const g = store.attractionGuides[key]
        if (g) store.updateGuide(key, { ...g, ...p })
    }

    // ---- 找位置：按了才查，一次一個 ----
    const center = computed(() => tripCenter(store.days, Object.values(store.attractionGuides || {})))
    /** 沒位置、又還沒查過的 */
    const tried = ref(new Set<string>())
    const lost = computed(() => center.value && store.canEditTrip ? todo.value.filter(g => !g.point && !tried.value.has(g.key)) : [])
    const finding = ref(false)
    async function locate(keys: string[]) {
        const near = center.value
        if (!near || finding.value || !store.guardEdit()) return
        finding.value = true
        const hit: string[] = [], trip = store.id
        try {
            for (const key of keys.slice(0, 10)) {
                const best = (await searchPlaces(key, { near }))[0]
                if (store.id !== trip) return
                tried.value = new Set(tried.value).add(key)
                const g = store.attractionGuides[key]
                if (!best || !g || distanceKm(near, best)! > TRIP_KM) continue
                store.updateGuide(key, { ...g, location: { ...g.location, name: g.location?.name || best.name, coordinates: [best.lat, best.lng] } })
                hit.push(key)
            }
            phoneToast(!hit.length ? '查不到位置，編輯時把名稱改成當地的寫法再試' : keys.length === 1 ? '找到位置了' : `找到 ${hit.length} 個地方的位置`, hit.length ? () => {
                for (const key of hit) {
                    const g = store.attractionGuides[key]
                    if (g) { const { coordinates: _c, ...location } = g.location; store.updateGuide(key, { ...g, location }) }
                }
            } : undefined)
        } catch (e) {
            console.warn('找攻略位置失敗', e)
            phoneToast(navigator.onLine === false ? '沒有網路，連上後再試一次' : '搜尋服務沒有回應，等一下再試')
        } finally {
            finding.value = false
        }
    }

    const openStop = (s: GuideStop) => router.push({ path: '/', query: { day: String(s.day), ...(s.event.id ? { stop: s.event.id } : {}) } })

    return { store, items, todo, placed, itemOf, place, put, patch, center, lost, finding, locate, openStop }
}
