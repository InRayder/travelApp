/** 收集到的貼紙的尺寸和資料（圖在 badgeSvg.ts，用到才載入） */
export interface StickerInfo { /** kind:shrine、city:jp:福岡、ach:first */ id: string; name: string; date: string }
/** SVG 的 viewBox */
export const STICKER_BOX = { kind: [-3, -7, 126, 134], city: [4, 4, 112, 112], ach: [-2, -3, 124, 118] } as const
/** 手札上的大小 */
export function stickerSize(id: string): [number, number] {
    const b = STICKER_BOX[id.split(':')[0] as keyof typeof STICKER_BOX] || STICKER_BOX.kind
    return [Math.round(b[2] * 1.5), Math.round(b[3] * 1.5)]
}
