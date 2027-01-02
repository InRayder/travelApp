/** 天氣頁要擺哪一座立體小城市：有專屬模型的用那一座，其他照地方挑通用型 */
import { nearestCity } from '../../shared/places.js'
import type { Wx } from '../city3d/stage'
import { cityModel } from '../data/cityModels'

export interface Town {
    name: string
    /** 通用型是哪一種；有專屬模型的是空的 */
    base: '' | '都市' | '海邊' | '山裡' | '鄉鎮'
    country: string
    /** 寫在牌子上的字 */
    label: string
}

const WX: Wx[] = ['晴', '晴時多雲', '陰', '霧', '毛毛雨', '雨', '雪', '雷雨']
/** services/weather 的「多雲」是不認得的代碼，畫成陰天 */
export const asWx = (label: string): Wx => WX.find(w => w === label) || '陰'

/** 沒有專屬模型的城市：海邊的、小鎮，其他都當都市 */
const SEASIDE = new Set(['濟州', '江陵', '芭達雅', '華欣', '普吉', '甲米', '峴港', '芽莊', '富國島', '下龍灣', '蘭卡威', '亞庇', '檀香山', '尼斯', '黃金海岸', '凱恩斯'])
const SMALL = new Set(['大溪', '鹿港', '虎尾', '慶州', '大城', '會安', '牛津', '劍橋'])

/** 城市名單裡的城市 */
export const townOf = (c: { name: string; country: string }): Town => ({ name: c.name, country: c.country, label: c.name, base: cityModel(c.name) ? '' : SEASIDE.has(c.name) ? '海邊' : SMALL.has(c.name) ? '鄉鎮' : '都市' })

export async function weatherTown(at: { lat: number; lng: number }, elevation = 0): Promise<Town> {
    const c = nearestCity(at)
    if (c) return townOf(c)
    // 城市名單以外的地方：寫縣市，同一個縣市每次都長一樣
    const base = elevation >= 500 ? '山裡' : '鄉鎮'
    try {
        const [{ REGIONS }, { regionOf }] = await Promise.all([import('../data/regions'), import('./collection')])
        for (const [country, map] of Object.entries(REGIONS)) {
            const code = regionOf(at.lat, at.lng, map), name = map.find(r => r.c === code)?.n
            if (name) return { name, label: name, country, base }
        }
    } catch (e) { console.warn('[weather] 縣市資料載不到', e) }
    return { name: `${at.lat.toFixed(1)},${at.lng.toFixed(1)}`, label: '', country: '', base }
}
