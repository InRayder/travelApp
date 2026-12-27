import raw from './helpShots.json'

/**
 * 使用說明的配圖。圖在 public/help/，資料由 scripts/help-shots.cjs 拍畫面時一起量出來，不要手改 json。
 * 改了畫面、按鈕名稱或步驟，就重拍那一項。
 */
export type ShotDevice = 'phone' | 'desktop'
export interface HelpShot {
  text: string
  /** public/help/ 裡的檔名，不含 .webp */
  img: string
  /** 要圈的地方：左、上、寬、高，都是整張圖的百分比 */
  mark: number[]
}

export const HELP_SHOTS = raw as Record<string, Record<ShotDevice, HelpShot[]>>

/** 整張畫面的高 ÷ 寬，跟拍的時候一樣 */
export const SHOT_RATIO: Record<ShotDevice, number> = { phone: 800 / 390, desktop: 760 / 1180 }

/** 小圖的高 ÷ 寬 */
export const WINDOW_RATIO = 0.8

/** 小圖要放大幾倍、往哪裡移，才會剛好看到要圈的地方（單位都是小圖的寬） */
export function cropFor(mark: number[], device: ShotDevice): { zoom: number; left: number; top: number } {
  const [x, y, w, h] = mark.map(v => v / 100), ratio = SHOT_RATIO[device]
  const wide = device === 'phone' ? 1 : Math.min(2.1, Math.max(1, 0.86 / Math.max(w, 0.01)))
  const zoom = Math.min(wide, WINDOW_RATIO * 0.86 / Math.max(h * ratio, 0.01))
  const tall = zoom * ratio
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
  return {
    zoom,
    left: zoom < 1 ? (1 - zoom) / 2 : clamp(0.5 - (x + w / 2) * zoom, 1 - zoom, 0),
    // 圖比小窗矮就放中間，不然只露出圖裡面
    top: tall < WINDOW_RATIO ? (WINDOW_RATIO - tall) / 2 : clamp(WINDOW_RATIO / 2 - (y + h / 2) * tall, WINDOW_RATIO - tall, 0),
  }
}
