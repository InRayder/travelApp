/** 左上角阿琵頭像的背景要畫哪裡：旅途中看下一站，其他時候每天從這趟的景點挑一個 */
import type { Day, Event } from '../stores/types'
import type { DayWeather } from '../services/weather'
import { liveNowNext, type ActualStops } from './actual'
import { heroScene, sceneOf, type HeroScene } from './heroScene'
import { localIsoDate, nowMinutes, tripPhase } from './today'

export type AvatarSky = 'clear' | 'cloud' | 'rain' | 'snow'

/** 跟今天頁天氣格同一套分法；還查不到天氣就當晴天 */
export function skyOf(w: Pick<DayWeather, 'code' | 'rain'> | null): AvatarSky {
    if (!w) return 'clear'
    const c = w.code
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow'
    if (c >= 51 || (w.rain ?? 0) >= 50) return 'rain'
    return c <= 2 ? 'clear' : 'cloud'
}

export interface AvatarPlace { scene: HeroScene; spot: { lat: number; lng: number } | null }

const PLAIN: HeroScene[] = ['flight', 'train', 'night']
const spotOf = (events: (Event | null | undefined)[]) => {
    const e = events.find(x => x?.lat && x?.lng)
    return e ? { lat: e.lat!, lng: e.lng! } : null
}
const byTime = (a: Event, b: Event) => a.time.localeCompare(b.time)

export function avatarPlace(startDate: string, days: Day[], stops: ActualStops, now: Date): AvatarPlace {
    const phase = tripPhase(startDate, days.length, now)
    if (phase.phase === 'during') {
        const events = [...(days[phase.dayIndex]?.events || [])].sort(byTime), min = nowMinutes(now)
        const { next, current } = liveNowNext(events, min, stops)
        // 天氣和今天頁一樣，看今天第一個有座標的地點
        return { scene: heroScene(next || current, events[events.length - 1], min), spot: spotOf(events) }
    }
    const all = days.flatMap(d => d.events)
    const seen = new Map<HeroScene, Event>()
    for (const e of all) { const s = sceneOf(e); if (!PLAIN.includes(s) && !seen.has(s)) seen.set(s, e) }
    if (!seen.size) return { scene: 'flight', spot: null }
    const day = Math.floor(Date.parse(`${localIsoDate(now)}T00:00:00Z`) / 86_400_000)
    const [scene, event] = [...seen][day % seen.size]
    // 回國後不用再看那邊的天氣
    return { scene, spot: phase.phase === 'after' ? null : spotOf([event, ...all]) }
}
