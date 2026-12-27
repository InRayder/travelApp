import type { TripPhase } from './today'

/** 愚人節影片：4 月 1 日打開 App 時，假裝改版成像素 RPG。一年一次，只記在這台裝置 */
const KEY = 'easy_trip_fools_year_v1'

export const isFoolsDay = (now: Date) => now.getMonth() === 3 && now.getDate() === 1

/** 網址加 ?fools=1：不用等到 4 月就能先看，也不算看過 */
export const isFoolsPreview = (search: string) => new URLSearchParams(search).get('fools') === '1'

export function markFoolsSeen(now: Date): void {
    try { localStorage.setItem(KEY, String(now.getFullYear())) } catch { /* 無痕模式存不了，下次再出現一次 */ }
}

function seenThisYear(now: Date): boolean {
    try { return localStorage.getItem(KEY) === String(now.getFullYear()) } catch { return false }
}

export interface FoolsContext {
    now: Date
    pathname: string
    search: string
    phase: TripPhase['phase']
    /** 第一次打開的開場影片、「帶我走一圈」先出現 */
    busy: boolean
    online: boolean
    reducedMotion: boolean
}

/** 直接打開 App 才播：從通知、捷徑、分享連結進來的有事要做；旅途中的人可能在趕車，也不擋 */
export function shouldPlayFools(c: FoolsContext): boolean {
    if (c.busy) return false
    if (isFoolsPreview(c.search)) return true
    return isFoolsDay(c.now) && !seenThisYear(c.now)
        && c.pathname === '/' && !c.search
        && c.phase !== 'during' && c.online && !c.reducedMotion
}
