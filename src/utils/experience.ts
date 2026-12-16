/**
 * 經驗回流（R2 第二部分）：把旅行護照裡過去的經驗用在下一趟。
 *
 * - 上次沒去成的想去：同一個國家的帶到新行程（精靈、攻略頁）
 * - 偏好摘要：給 AI 排行程、AI 助理、依票數排時參考（600 字以內）
 * - 踩雷提醒：行程裡有踩雷過的地方，體檢提醒（不用 AI）
 *
 * 純函式；讀護照、開關放在 services/experience。
 */
import type { Day, Guide } from '../stores/types'
import type { PassportEntry, PassportPlace, PassportWish } from './passport'
import { distanceKm, type CheckIssue } from '../services/tripCheck'

/** 偏好摘要的字數上限 */
export const SUMMARY_MAX = 600
/** 踩雷提醒：距離多近算同一個地方（公里） */
export const DISLIKE_RADIUS_KM = 0.15

/** 比對地名用：去掉括號裡的原文、空白與標點，英文轉小寫 */
export function normName(s: string): string {
    return (s || '')
        .replace(/[（(][^）)]*[）)]/g, '')
        .replace(/[\s・·•\-_.,，、。!！?？'"「」『』【】/／&＆:：]/g, '')
        .toLowerCase()
}

/** 兩個地名算同一個：去標點後一樣，或短的那個至少 3 個字、而且被長的包含（太短的名字容易誤判） */
export function sameName(a: string, b: string): boolean {
    const x = normName(a)
    const y = normName(b)
    if (!x || !y) return false
    if (x === y) return true
    const [short, long] = x.length <= y.length ? [x, y] : [y, x]
    return short.length >= 3 && long.includes(short)
}

type Entries = Record<string, PassportEntry>

/** 同一個國家：預設目的地比代號，自訂目的地比國名 */
export function sameCountry(e: PassportEntry, country: string, countryName?: string): boolean {
    if (country && country !== 'custom') return e.country === country
    return !!countryName && normName(e.countryName) === normName(countryName)
}

export interface CarryWish extends PassportWish {
    /** 比對用的名字 */
    key: string
    fromTripId: string
    fromTitle: string
    fromStart: string
}

/**
 * 過去沒去成的想去。
 * - country 有給就只列同一個國家；不給列全部
 * - 同一個地方在好幾趟都沒去成，只列一次（留最近那趟；有一趟標「一定要」就算一定要）
 * - 後來哪一趟按過讚或踩雷（代表去過了）就不列
 * - existing：新行程已經有的攻略名稱，跳過
 */
export function carryOverWishes(entries: Entries, opts: { country?: string; countryName?: string; excludeTripId?: string; existing?: string[] } = {}): CarryWish[] {
    const list = Object.entries(entries)
        .filter(([id]) => id !== opts.excludeTripId)
        .sort((a, b) => b[1].start.localeCompare(a[1].start))
    const existing = (opts.existing || []).filter(Boolean)
    const out = new Map<string, CarryWish>()
    for (const [tripId, e] of list) {
        if (opts.country !== undefined && !sameCountry(e, opts.country, opts.countryName)) continue
        // 這趟之後去過的地方
        const visitedLater = list
            .filter(([, o]) => o.start > e.start)
            .flatMap(([, o]) => [...o.liked, ...o.disliked].map(p => p.name))
        for (const w of e.wishlist || []) {
            const key = normName(w.name)
            if (!key) continue
            if (visitedLater.some(n => sameName(n, w.name))) continue
            if (existing.some(n => sameName(n, w.name))) continue
            const prev = [...out.values()].find(p => sameName(p.name, w.name))
            if (prev) {
                if (w.must) prev.must = true
                continue
            }
            out.set(key, { ...w, key, fromTripId: tripId, fromTitle: e.title, fromStart: e.start })
        }
    }
    return [...out.values()].sort((a, b) => Number(b.must) - Number(a.must) || b.fromStart.localeCompare(a.fromStart))
}

const GUIDE_COLORS = ['from-amber-500 to-orange-600', 'from-rose-500 to-pink-600', 'from-sky-500 to-blue-600', 'from-emerald-500 to-teal-600', 'from-violet-500 to-purple-600', 'from-lime-500 to-green-600']

/** 沒去成的想去 → 新行程的攻略（狀態「想去」，筆記寫從哪一趟帶來的） */
export function wishToGuide(w: CarryWish, index: number): Guide {
    return {
        id: crypto.randomUUID(),
        color: GUIDE_COLORS[index % GUIDE_COLORS.length],
        icon: 'fa-solid fa-bookmark',
        desc: w.desc || '',
        tags: [...(w.tags || [])],
        highlights: [],
        tips: '',
        media_type: 'web',
        ...(w.thumb ? { thumbnail_url: w.thumb } : {}),
        location: { name: w.name, ...(w.lat != null && w.lng != null ? { coordinates: [w.lat, w.lng] as [number, number] } : {}) },
        user_notes: `上次「${w.fromTitle}」沒去成${w.must ? '（當時標一定要）' : ''}`,
        status: 'want_to_go',
    }
}

const CAT_NAMES: Record<string, string> = { food: '美食', fun: '景點', shop: '購物', stay: '住宿' }

const uniqNames = (places: PassportPlace[], n: number) => {
    const out: string[] = []
    for (const p of places) if (p.name && !out.some(x => sameName(x, p.name))) out.push(p.name)
    return out.slice(0, n)
}

const avg = (nums: number[]) => (nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0)

/**
 * 把過去的旅行整理成給 AI 的偏好摘要（600 字以內）。只用我自己的評價。
 * 沒有任何一趟就回傳空字串。
 */
export function preferenceSummary(entries: Entries, opts: { excludeTripId?: string } = {}): string {
    const list = Object.entries(entries)
        .filter(([id]) => id !== opts.excludeTripId)
        .map(([, e]) => e)
        .sort((a, b) => b.start.localeCompare(a.start))
    if (!list.length) return ''
    const countries = new Map<string, number>()
    list.forEach(e => countries.set(e.countryName, (countries.get(e.countryName) || 0) + 1))
    const liked = list.flatMap(e => e.liked || [])
    const disliked = list.flatMap(e => e.disliked || [])
    const catCount = new Map<string, number>()
    liked.forEach(p => { const c = CAT_NAMES[p.cat]; if (c) catCount.set(c, (catCount.get(c) || 0) + 1) })
    const cats = [...catCount.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`)
    const pace = avg(list.map(e => e.spotsPerDay).filter(n => n > 0))
    const spend = avg(list.map(e => e.perDayTwd || 0).filter(n => n > 0))
    const drives = list.filter(e => e.drive).length

    const lines = [
        `過去 ${list.length} 趟（${[...countries.entries()].map(([c, n]) => `${c} ${n}`).join('、')}）`,
        liked.length ? `按讚過：${uniqNames(liked, 12).join('、')}${cats.length ? `（類型：${cats.join('、')}）` : ''}` : '',
        disliked.length ? `踩雷過，不要再排：${uniqNames(disliked, 12).join('、')}` : '',
        pace ? `實際步調：每天約 ${Math.round(pace * 10) / 10} 站` : '',
        spend ? `每人每天約 NT$${Math.round(spend / 100) * 100}` : '',
        drives ? `自駕過 ${drives} 趟` : '',
    ].filter(Boolean)
    let text = lines.join('\n')
    if (Array.from(text).length > SUMMARY_MAX) text = Array.from(text).slice(0, SUMMARY_MAX - 1).join('') + '…'
    return text
}

/** 給 AI 提示用的一段（空的就不加） */
export function historyPrompt(summary: string): string {
    return summary ? `這位使用者過去的旅行經驗（參考就好，這次的要求優先；踩雷過的不要排）：\n${summary}` : ''
}

/** 有幾趟可以參考（給「參考我過去的旅行（3 趟）」） */
export function historyCount(entries: Entries, excludeTripId?: string): number {
    return Object.keys(entries).filter(id => id !== excludeTripId).length
}

export interface DislikedPlace extends PassportPlace { tripTitle: string }

/** 所有踩雷過的地方（排除目前這趟自己的） */
export function dislikedPlaces(entries: Entries, excludeTripId?: string): DislikedPlace[] {
    return Object.entries(entries)
        .filter(([id]) => id !== excludeTripId)
        .flatMap(([, e]) => (e.disliked || []).map(p => ({ ...p, tripTitle: e.title })))
}

/** 這一站是不是踩雷過的地方：名字一樣，或同類型而且 150 公尺內 */
export function matchDisliked(ev: { title: string; category?: string; lat?: number; lng?: number }, places: DislikedPlace[]): { place: DislikedPlace; meters?: number } | null {
    for (const p of places) if (sameName(ev.title, p.name)) return { place: p }
    if (ev.lat == null || ev.lng == null) return null
    let best: { place: DislikedPlace; meters: number } | null = null
    for (const p of places) {
        if (p.lat == null || p.lng == null || p.cat !== ev.category) continue
        const d = distanceKm(ev, p)
        if (d != null && d <= DISLIKE_RADIUS_KM && (!best || d * 1000 < best.meters)) best = { place: p, meters: Math.round(d * 1000) }
    }
    return best
}

/** 體檢：行程裡有踩雷過的地方 */
export function dislikedChecks(days: Day[], places: DislikedPlace[]): CheckIssue[] {
    if (!places.length) return []
    const out: CheckIssue[] = []
    days.forEach((day, di) => {
        for (const ev of day.events || []) {
            if (!ev.id || ev.category === 'flight' || ev.category === 'transport') continue
            const hit = matchDisliked(ev, places)
            if (!hit) continue
            const where = hit.meters != null ? `離你踩雷過的「${hit.place.name}」只有 ${hit.meters} 公尺` : `跟你踩雷過的「${hit.place.name}」同名`
            out.push({
                id: `${di}:disliked:${ev.id}`, dayIndex: di, eventId: ev.id, kind: 'disliked', level: 'warn', source: 'local',
                title: `你上次在這裡踩雷：「${ev.title}」`,
                detail: `${where}（${hit.place.tripTitle}）。確定還要去嗎？`,
                fix: { kind: 'backup', label: '移到備案' },
            })
        }
    })
    return out
}
