import { describe, expect, it } from 'vitest'
import { trainArt } from '../../components/takeout/wallpaperDraw'
import type { Event } from '../../stores/types'
import { MAX_ROWS, wallpaperData, wallpaperSize } from '../wallpaper'

const ev = (title: string, category: Event['category'], more: Partial<Event> = {}) => ({ title, category, time: '10:00', location: '', notes: '', cost: 0, ...more }) as Event

describe('每日桌布', () => {
    it('住宿、確認碼、備註不會出現在桌布上', () => {
        const d = wallpaperData({ dateStr: '1/7 (Thu)', events: [
            ev('Hotel Hakata', 'stay', { booking: { status: 'booked', code: 'HKT-0104' } as Event['booking'] }),
            ev('小倉城（天守閣）', 'fun', { notes: '門鎖密碼 1234', booking: { status: 'booked', code: 'ABC999' } as Event['booking'] }),
        ] }, 3)
        expect(d).toMatchObject({ md: '1/7', week: '四', no: 4, rows: [{ time: '10:00', title: '小倉城' }], more: 0, scene: 'castle', caption: '小倉城' })
        expect(JSON.stringify(d)).not.toMatch(/Hakata|HKT|ABC999|1234/)
    })

    it('最多列 6 站，其他的算成還有幾站', () => {
        const d = wallpaperData({ dateStr: '', events: Array.from({ length: 9 }, (_, i) => ev(`第${i}站`, 'food')) }, 0)
        expect(d.rows).toHaveLength(MAX_ROWS)
        expect(d.more).toBe(3)
    })

    it('圖優先用景點，沒行程也畫得出來', () => {
        expect(wallpaperData({ dateStr: '', events: [ev('去程', 'flight'), ev('拉麵', 'food'), ev('櫛田神社', 'fun')] }, 0)).toMatchObject({ scene: 'shrine', backdrop: 'torii', caption: '櫛田神社' })
        expect(wallpaperData(undefined, 0)).toMatchObject({ rows: [], more: 0, caption: '自由活動' })
    })

    it('照手機螢幕做，電腦和平板用一般手機大小', () => {
        expect(wallpaperSize(412, 915, 2.625)).toEqual({ w: 1082, h: 2402 })
        expect(wallpaperSize(915, 412, 2.625)).toEqual({ w: 1082, h: 2402 })
        expect(wallpaperSize(1920, 1080, 1)).toEqual({ w: 1206, h: 2622 })
        expect(wallpaperSize(820, 1180, 2)).toEqual({ w: 1206, h: 2622 })
    })

    it('電車那張只拿到車和阿琵，標籤有收好', () => {
        const art = trainArt()
        expect(art.startsWith('<g')).toBe(true)
        expect(art).not.toContain('#A9A79B')
        expect(art.match(/<g[\s>]/g)!.length).toBe(art.match(/<\/g>/g)!.length)
    })
})
