/** 收集到的貼紙的尺寸、外框等級和資料（圖在 badgeSvg.ts，用到才載入） */
export interface StickerInfo { /** kind:shrine、food:ramen、city:jp:福岡、region:jp:靜岡縣、ach:first */ id: string; name: string; date: string; /** 外框等級，沒有就是 1 */ lv?: number }

/** 外框：累積越多次越高級 */
export const STICKER_LEVELS = [{ lv: 1, name: '基本框', from: 1 }, { lv: 2, name: '銀框', from: 3 }, { lv: 3, name: '金框', from: 5 }, { lv: 4, name: '星空框', from: 10 }] as const
/** 0 是還沒拿到 */
export const stickerLevel = (count: number) => STICKER_LEVELS.filter(l => count >= l.from).length

/** SVG 的 viewBox */
export const STICKER_BOX = { kind: [-3, -7, 126, 134], city: [0, 0, 120, 120], ach: [-7, -8, 134, 128] } as const
const TYPE_BOX: Record<string, keyof typeof STICKER_BOX> = { city: 'city', region: 'city', ach: 'ach' }
export const stickerBox = (id: string) => STICKER_BOX[TYPE_BOX[id.split(':')[0]] || 'kind']
/** 手札上的大小 */
export function stickerSize(id: string): [number, number] {
    const b = stickerBox(id)
    return [Math.round(b[2] * 1.5), Math.round(b[3] * 1.5)]
}
