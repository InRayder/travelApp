/**
 * 回顧影片的時間安排（不碰 canvas，方便測試）：每張圖卡 2.5 秒、緩慢放大、交叉淡入，最長 30 秒。
 * 實際錄影在 components/recap/recapVideo.ts。
 */
export const VIDEO_FPS = 30
export const VIDEO_CARD_SEC = 2.5
export const VIDEO_MAX_CARDS = 12
const FADE_SEC = 0.5
const ZOOM = 0.04

export const videoSeconds = (cards: number) => Math.min(cards, VIDEO_MAX_CARDS) * VIDEO_CARD_SEC

/** 超過 12 張時留封面，其他平均挑，免得後面的花費、小結全被切掉 */
export function pickForVideo<T>(list: T[], max = VIDEO_MAX_CARDS): T[] {
    if (list.length <= max) return list
    return Array.from({ length: max }, (_, i) => list[Math.round(i * (list.length - 1) / (max - 1))])
}

export interface VideoLayer { card: number; alpha: number; scale: number }

/** 第 t 秒要畫哪幾層：平常一張，換張前半秒下一張疊在上面淡入 */
export function layersAt(t: number, cards: number): VideoLayer[] {
    const i = Math.min(cards - 1, Math.floor(t / VIDEO_CARD_SEC))
    // 淡入時就開始放大，所以每張從「上一張結束前半秒」算起
    const scaleOf = (card: number) => 1 + ZOOM * Math.max(0, t - card * VIDEO_CARD_SEC + FADE_SEC) / (VIDEO_CARD_SEC + FADE_SEC)
    const out: VideoLayer[] = [{ card: i, alpha: 1, scale: scaleOf(i) }]
    const left = (i + 1) * VIDEO_CARD_SEC - t
    if (i < cards - 1 && left < FADE_SEC) out.push({ card: i + 1, alpha: 1 - left / FADE_SEC, scale: scaleOf(i + 1) })
    return out
}
