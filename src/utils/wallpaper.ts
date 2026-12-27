/** 每日桌布要放什麼：時間、站名和一張跟著地點換的圖。鎖定畫面別人也看得到，所以不放住宿、確認碼、備註 */
import type { Day, Event } from '../stores/types'
import { splitDate } from './dayLabel'
import { sceneOf, type HeroScene } from './heroScene'
import { kindOf } from './placeKind'

export type WallpaperStyle = 'poster' | 'collage' | 'railway'
export const WALLPAPERS: { id: WallpaperStyle; name: string }[] = [
    { id: 'collage', name: '桌上拼貼' },
    { id: 'poster', name: '旅行海報' },
    { id: 'railway', name: '一條鐵路' },
]
/** 再多就壓到手機下面的按鈕 */
export const MAX_ROWS = 6

export interface WallpaperData {
    /** 「1/7」；沒填日期是空的 */
    md: string
    /** 「四」 */
    week: string
    /** 第幾天，從 1 開始 */
    no: number
    area: string
    rows: { time: string; title: string }[]
    /** 列不下的還有幾站 */
    more: number
    scene: HeroScene
    /** 拍立得下面寫的地點 */
    caption: string
    backdrop: string
}

const BACKDROP: Record<HeroScene, string> = {
    shrine: 'torii', oldtown: 'oldtown', castle: 'city', mountain: 'mountain', garden: 'meadow', park: 'meadow', museum: 'city', church: 'meadow',
    aquarium: 'aquarium', zoo: 'meadow', food: 'oldtown', shop: 'city', view: 'city', train: 'meadow', onsen: 'onsen', flight: 'sky', night: 'night', sea: 'sea',
}
/** 站名後面括號裡的補充拿掉，桌布上比較好讀 */
const short = (title: string) => title.replace(/\s*[（(][^（()）]*[）)]\s*$/, '').trim() || title.trim()

export function wallpaperData(day: Pick<Day, 'dateStr' | 'events'> | undefined, index: number, area = ''): WallpaperData {
    const stops = (day?.events || []).filter(e => e.category !== 'stay' && e.title?.trim())
    const { md, w } = splitDate(day?.dateStr || '')
    // 圖用當天最有代表性的一站：景點優先，再來是吃的、逛的，最後才是交通
    const star: Event | undefined = stops.find(e => e.category === 'fun') || stops.find(e => e.category !== 'transport' && e.category !== 'flight') || stops[0]
    const scene = star ? sceneOf(star) : 'garden', kind = star && kindOf(star)
    return {
        md, week: w, no: index + 1, area,
        rows: stops.slice(0, MAX_ROWS).map(e => ({ time: e.time || '', title: short(e.title) })),
        more: Math.max(0, stops.length - MAX_ROWS),
        scene,
        caption: star ? short(star.title) : '自由活動',
        backdrop: kind === 'port' || kind === 'light' ? 'port' : BACKDROP[scene],
    }
}

/** 照這支手機的螢幕做；電腦、平板用常見的手機大小 */
export function wallpaperSize(screenW: number, screenH: number, dpr: number): { w: number; h: number } {
    const a = Math.min(screenW, screenH), b = Math.max(screenW, screenH)
    if (!(a >= 300) || a >= 600 || b / a < 1.6) return { w: 1206, h: 2622 }
    const k = Math.min(Math.max(dpr || 1, 2), 1440 / a)
    return { w: Math.round(a * k), h: Math.round(b * k) }
}
