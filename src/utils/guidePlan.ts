/** 手機攻略頁：排好了沒看行程、離哪一天最近、一句重點、搜尋。都只看手上的資料，不用 AI、不連網路 */
import { distanceKm } from '../services/tripCheck'
import type { Day, Event, Guide } from '../stores/types'
import { dateText } from './dayLabel'
import { kmText } from './routeOrder'

export interface GuideStop { day: number; event: Event }
export interface Point { lat: number; lng: number }
export interface NearDay { day: number; km: number | null; event: Event | null }

/** 直線距離在這以內算順路 */
export const ON_WAY_KM = 5
const MOVING = new Set<string>(['flight', 'transport'])

/** 每一篇攻略排在行程的哪幾站：先看站連到哪篇攻略，沒連的看站名；「搭車到由布院」不算排了由布院 */
export function stopsByGuide(days: Day[], keys: string[]): Map<string, GuideStop[]> {
    const have = new Set(keys), names = keys.filter(k => k.length > 1).sort((a, b) => b.length - a.length)
    const out = new Map<string, GuideStop[]>()
    days.forEach((d, day) => (d.events || []).forEach(event => {
        const key = event.linkedGuide && have.has(event.linkedGuide) ? event.linkedGuide
            : MOVING.has(event.category) ? undefined : names.find(k => event.title?.includes(k))
        if (key) out.set(key, [...(out.get(key) || []), { day, event }])
    }))
    return out
}

const at = (x: { lat?: number; lng?: number }): Point | null => x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng } : null

/** 攻略的位置；自己沒有就借行程上那一站的 */
export function guidePoint(g: Guide, stops: GuideStop[] = []): Point | null {
    const c = g.location?.coordinates
    if (Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])) return { lat: c[0], lng: c[1] }
    return stops.map(s => at(s.event)).find(Boolean) || null
}

/** 每一天離這裡最近的一站（直線距離） */
export function nearDays(p: Point | null, days: Day[]): NearDay[] {
    return days.map((d, day) => {
        let best: NearDay = { day, km: null, event: null }
        for (const event of d.events || []) {
            if (MOVING.has(event.category)) continue
            const km = p && distanceKm(p, event)
            if (km != null && (best.km === null || km < best.km)) best = { day, km, event }
        }
        return best
    })
}
export const nearest = (list: NearDay[]): NearDay | null =>
    list.reduce<NearDay | null>((a, b) => b.km !== null && (!a || b.km < a.km!) ? b : a, null)

const md = (days: Day[], i: number) => dateText(days[i]?.dateStr || '').replace(/（.*/, '')
/** 「1/5 順路」「離 1/9 41 公里」 */
export const nearText = (n: NearDay | null, days: Day[]): string =>
    !n || n.km === null ? '' : n.km < ON_WAY_KM ? `${md(days, n.day)} 順路` : `離 ${md(days, n.day)} ${kmText(n.km)}`

/** 整趟的中心：找位置時用來認「附近」，同名的地方才不會跑到別的城市 */
export function tripCenter(days: Day[], guides: Guide[]): Point | null {
    const ps = [...days.flatMap(d => (d.events || []).filter(e => e.category !== 'flight').map(at)), ...guides.map(g => guidePoint(g))].filter((p): p is Point => !!p)
    if (!ps.length) return null
    return { lat: ps.reduce((n, p) => n + p.lat, 0) / ps.length, lng: ps.reduce((n, p) => n + p.lng, 0) / ps.length }
}

/** 排進那天的時間：接在最近那一站後面；空的一天從早上 10 點開始 */
export function suggestTime(n: NearDay | undefined): string {
    if (!n?.event?.time) return '10:00'
    const min = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0) }
    const start = min(n.event.time), end = n.event.endTime ? min(n.event.endTime) : start + 60
    if (!Number.isFinite(end)) return '10:00'
    const t = Math.min(end > start ? end : start + 60, 21 * 60)
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const clean = (s: string) => s.trim().replace(/^(?:[-•・*✓]|\d{1,2}[.、)）])\s*/, '')
/** 撇步常常是一大段，拆成一條一條 */
export const tipLines = (tips: string): string[] => (tips || '').split(/\n|(?<=[。；！])/).map(t => clean(t).replace(/[。；]$/, '')).filter(Boolean)
/** 「金鱗湖晨霧：氣溫低的早晨最明顯」拆成標題和說明；網址裡的冒號不拆 */
export function splitPoint(h: string): [string, string] {
    const m = /^([^：:]{1,24})(?:：|:(?!\/\/)\s*)(.+)$/.exec(h.trim())
    return m ? [m[1].trim(), m[2].trim()] : [h.trim(), '']
}
/** 清單上的一句話：自己的筆記最優先 */
export const keyLine = (g: Guide): string =>
    g.user_notes?.trim().split('\n')[0] || g.highlights?.[0] || g.desc?.trim().split(/[。\n]/)[0] || ''

export function guideHit(key: string, g: Guide, q: string): boolean {
    const text = [key, g.location?.name, g.user_notes, g.desc, g.tips, ...(g.tags || []), ...(g.highlights || [])].join(' ').toLowerCase()
    return q.trim().toLowerCase().split(/\s+/).every(w => text.includes(w))
}

/** 排進行程後的分類：吃的、買的、住的看攻略的圖示，其他當景點 */
export function guideCategory(g: Guide): Event['category'] {
    const i = g.icon || ''
    if (/utensils|bowl|mug|beer|burger|pizza|fish|ice-cream|wine/.test(i)) return 'food'
    if (/bag|cart|store|shop/.test(i)) return 'shop'
    return /hotel|bed/.test(i) ? 'stay' : 'fun'
}
