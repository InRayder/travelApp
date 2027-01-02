import { Stage } from './stage'
/** 抵達動畫的舞台：模型從地面升起、光圈、光點；也能跟著手機的方向轉（鏡頭 AR） */
export class Arrive extends Stage {
    /** 鏡頭 AR：背景是鏡頭，視角跟著手機 */
    ar: boolean
    /** AR 裡用兩指放大縮小 */
    zoom: number
    /** 從第幾秒開始播；沒在播是 null */
    t: number | null
    resize(width: number, height: number): void
    /** deviceorientation 的三個角度和螢幕轉向 */
    turn(alpha: number, beta: number, gamma: number, screenAngle: number): void
    /** 重新開始：AR 會把模型放在現在鏡頭對著的地方 */
    start(seconds: number): void
    /** 開場的轉圈，e 是播了幾秒。轉完回傳 false */
    spin(e: number): boolean
    stop(): void
    frame(seconds: number): void
}
