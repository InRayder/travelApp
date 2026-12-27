/** 伺服器畫每日桌布的入口，由 scripts/build-wallpaper.mjs 打包成 api/_lib/wallpaperArt.js。畫法和 App 是同一份 */
import type { Day } from '../../src/stores/types'
import { drawWallpaper } from '../../src/components/takeout/wallpaperDraw'
import { dayArea } from '../../src/utils/dayLabel'
import { wallpaperData, WALLPAPERS, type WallpaperStyle } from '../../src/utils/wallpaper'
import { cleanOutfit, cleanWardrobe, homeOf } from '../../src/utils/wardrobe'
import { prepareFonts } from './host.mjs'

export const STYLES = WALLPAPERS.map(s => s.id)

/** 伺服器沒有表情符號的字型，畫出來會是方框 */
const plain = (s: unknown) => String(s ?? '').replace(/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, '').trim().slice(0, 200)

/** wardrobe：衣櫃的文件，沒有就是一開始那一套。回傳 JPEG */
export async function renderWallpaper(o: { style: WallpaperStyle; w: number; h: number; day: Day; index: number; wardrobe?: unknown }): Promise<Buffer> {
    const events = (o.day.events || []).filter(Boolean).map(e => ({ ...e, title: plain(e.title) || '（未命名）', time: plain(e.time) }))
        .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
    const day = { ...o.day, dateStr: plain(o.day.dateStr), events }
    const data = wallpaperData(day, o.index, dayArea(day))
    const closet = cleanWardrobe(o.wardrobe)
    prepareFonts(JSON.stringify(data))
    const canvas = await drawWallpaper(o.style, data, cleanOutfit(homeOf(closet.saved)?.on || closet.on), o.w, o.h)
    return (canvas as unknown as { encode(type: 'jpeg', quality: number): Promise<Buffer> }).encode('jpeg', 92)
}
