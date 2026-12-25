/** 衣櫃的背景。跟阿琵分開放：手札和今天頁只用到阿琵，不用載入背景 */
import { BACKDROPS, GRAIN } from './backdropArt'

const artOf = (id: string) => BACKDROPS[id] || BACKDROPS.meadow
/** 舞台用：不動的底、會動的部分分開疊，動的時候不用整張重畫 */
export const backdropLayers = (id: string): { still: string; moving: string } => { const [still, moving] = artOf(id); return { still: still + GRAIN, moving } }
/** 小圖用：整張不會動 */
export const backdropStill = (id: string) => artOf(id).join('').replace(/ class="[^"]*"/g, '') + GRAIN
export const backdropThumb = (id: string) => `<svg viewBox="0 0 362 280" aria-hidden="true">${backdropStill(id)}</svg>`
