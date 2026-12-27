/** 年度回顧影片的時間安排（不碰 canvas，方便測試）。配樂每分鐘 120 拍，一小節 2 秒，換幕都落在小節上 */
import { yearCards, type YearCard, type YearRecap } from './yearRecap'
import type { Spot } from './yearMap'

/** 換幕時鏡頭移動幾秒，前後各一半 */
export const PAN = 0.7
export interface FilmScene { id: YearCard; start: number; sec: number }
/** 飛機要飛的一站：那趟玩的中間位置 */
export interface FilmStop { trip: number; lat: number; lng: number; country: string }

/** 最多飛幾站，太多就平均挑 */
const MAX_STOPS = 8
export function stopsOf(r: YearRecap, inCountry: (p: Spot) => string): FilmStop[] {
    const all = r.trips.flatMap(({ entry: e }, trip) => {
        // 路過的機場不在那一國，不算；沒有位置就跳過
        const path = e.path.map(p => ({ ...p, c: inCountry(p) })), mine = path.filter(p => p.c && p.c === e.country), use = mine.length ? mine : path.filter(p => p.c)
        const p = use[Math.floor(use.length / 2)]
        return p ? [{ trip, lat: p.lat, lng: p.lng, country: p.c }] : []
    })
    if (all.length <= MAX_STOPS) return all
    return Array.from({ length: MAX_STOPS }, (_, i) => all[Math.round(i * (all.length - 1) / (MAX_STOPS - 1))])
}
/** 一站飛幾秒 */
export const legSec = (stops: number) => (stops > 5 ? 0.75 : 1)
/** 飛完之後，留多久看整張地圖 */
const MAP_REST = 2.5

export function filmPlan(r: YearRecap, stops: number): { scenes: FilmScene[]; seconds: number } {
    let start = 0
    const scenes = yearCards(r).map(id => {
        const sec = id !== 'map' ? 4 : Math.ceil((0.8 + stops * legSec(stops) + MAP_REST) / 2) * 2
        const s = { id, start, sec }
        start += sec
        return s
    })
    return { scenes, seconds: start }
}
