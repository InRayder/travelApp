/** 立體小城市（three.js），比較大，用到才載入 */
export type Wx = '晴' | '晴時多雲' | '陰' | '霧' | '毛毛雨' | '雨' | '雪' | '雷雨'
export interface Sky { sky: string; night: number; /** 天空很暗，上面的字要用白色 */ dark: boolean }
export function skyAt(hour: number, wx: Wx): Sky
export class Stage {
    constructor(canvas: HTMLCanvasElement, options?: { dpr?: number; still?: boolean })
    /** 轉到哪個角度 */
    rot: number
    /** 減少動態效果：東西不動，轉的時候才重畫 */
    calm: boolean
    setCity(name: string, base?: string, country?: string, label?: string): void
    set(look: { hour?: number; wx?: Wx }): Sky
    size(width: number, height: number): void
    draw(seconds: number): void
    lite(): void
    dispose(): void
}
