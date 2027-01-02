/** 到新地方拍一下：第一次到的判斷、標題和照片明暗（純函式，存取在 services/arrive.ts） */
import type { Town } from './weatherTown'
import { CITIES, COUNTRY_NAMES } from '../data/cities'
import { CITY_MODELS, cityModel } from '../data/cityModels'

const LISTED = new Set(CITIES.map(c => `${c[1]}:${c[0]}`))
/** 和圖鑑的城市貼紙同一個 id；名單以外的是縣市貼紙 */
export const townId = (t: Pick<Town, 'name' | 'country'>) => `${LISTED.has(`${t.country}:${t.name}`) ? 'city' : 'region'}:${t.country}:${t.name}`

export interface Been { date: string; tripId: string }
/**
 * 是第幾次來，決定怎麼說；每一趟第一次到都會問。
 * new：第一次。back：別趟去過，這趟又來了。again：這趟前幾天來過，只是還沒拍
 */
export type Visit = 'new' | 'back' | 'again'
export function visitOf(places: Been[], date: string, tripId: string): Visit {
    const before = places.filter(p => p.date < date)
    return before.some(p => p.tripId === tripId) ? 'again' : before.length ? 'back' : 'new'
}

export const visitText = (v: Visit, city: string) => v === 'new' ? `第一次到${city}！` : v === 'back' ? `又來到${city}了！` : `到${city}了！`

/** 地名上面那一行：九州・沖繩、韓國 */
export function regionLine(t: Town): string {
    const at = Object.entries(CITY_MODELS).find(([, l]) => t.name in l)?.[0]
    return at && at !== t.name ? at.replace('、', '・') : COUNTRY_NAMES[t.country] || ''
}
/** 地名下面那一行：模型裡有什麼，沒有專屬模型就寫現在這一站 */
export const noteLine = (t: Town, stop = '') => cityModel(t.name) || stop

/** 照片的平均亮度（0–255）：晚上拍的，模型就亮燈。讀不到是 null */
export function brightness(src: CanvasImageSource): number | null {
    try {
        const c = document.createElement('canvas')
        c.width = c.height = 24
        const x = c.getContext('2d', { willReadFrequently: true })!
        x.drawImage(src, 0, 0, 24, 24)
        const d = x.getImageData(0, 0, 24, 24).data
        let s = 0
        for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11
        return s / 576
    } catch { return null }
}
export const hourOf = (lum: number | null, hour: number) => lum == null ? hour : lum < 62 ? 21 : lum < 92 ? 18 : 12
