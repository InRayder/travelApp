/** 口袋書的插圖：阿琵、背景。同一張紙會放很多份，漸層的 id 要各自不同，不然藏起來的那份會讓印的變成空白 */
import { backdropStill } from '../mascot/backdrop'
import { dollSvg } from '../mascot/doll'
import type { Outfit } from '../../utils/wardrobe'

let uid = 0
const ownIds = (svg: string) => { const p = `bk${++uid}_`; return svg.replace(/(id="|url\(#|href="#)/g, `$1${p}`) }
export const coverBack = (bg: string) => `<svg viewBox="66 0 198 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ownIds(backdropStill(bg))}</svg>`
export const dollArt = (on: Outfit) => dollSvg(on).replace('<svg ', '<svg aria-hidden="true" ')
export const poseArt = (pose: string) => `<svg viewBox="0 0 220 210" aria-hidden="true">${pose.replace(/ class="[^"]*"/g, '')}</svg>`
