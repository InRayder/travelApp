/**
 * 回顧影片的時間安排（不碰 canvas，方便測試）：一張停幾秒、最多幾張、交叉淡入。
 * 實際錄影在 components/recap/recapVideo.ts。
 */
export const VIDEO_FPS = 30
const FADE_SEC = 0.5
const ZOOM = 0.04

/** 4 秒、6 秒在每分鐘 120 拍的音樂裡剛好是 2、3 小節，換張會落在重拍上 */
export const VIDEO_SPEEDS = [
    { id: 'fast', label: '輕快', sec: 3 },
    { id: 'normal', label: '標準', sec: 4 },
    { id: 'slow', label: '慢慢看', sec: 6 },
] as const
export type VideoSpeed = typeof VIDEO_SPEEDS[number]['id']
export const secOf = (id: string | null | undefined): number => (VIDEO_SPEEDS.find(s => s.id === id) || VIDEO_SPEEDS[1]).sec

/** 最多 12 張，而且整支不超過 60 秒（IG 限動一段的上限） */
export const maxCards = (sec: number) => Math.min(12, Math.floor(60 / sec))

export const videoSeconds = (cards: number, sec: number) => Math.min(cards, maxCards(sec)) * sec

/** 太多張時留封面，其他平均挑，免得後面的花費、小結全被切掉 */
export function pickForVideo<T>(list: T[], max: number): T[] {
    if (list.length <= max) return list
    return Array.from({ length: max }, (_, i) => list[Math.round(i * (list.length - 1) / (max - 1))])
}

export interface VideoLayer { card: number; alpha: number; scale: number }

/** 第 t 秒要畫哪幾層：平常一張，換張前半秒下一張疊在上面淡入 */
export function layersAt(t: number, cards: number, sec: number): VideoLayer[] {
    const i = Math.min(cards - 1, Math.floor(t / sec))
    // 淡入時就開始放大，所以每張從「上一張結束前半秒」算起
    const scaleOf = (card: number) => 1 + ZOOM * Math.max(0, t - card * sec + FADE_SEC) / (sec + FADE_SEC)
    const out: VideoLayer[] = [{ card: i, alpha: 1, scale: scaleOf(i) }]
    const left = (i + 1) * sec - t
    if (i < cards - 1 && left < FADE_SEC) out.push({ card: i + 1, alpha: 1 - left / FADE_SEC, scale: scaleOf(i + 1) })
    return out
}
