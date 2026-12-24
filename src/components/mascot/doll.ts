/** 把阿琵和身上的裝扮疊成一張 SVG */
import { WEARS } from '../../data/wardrobe'
import type { Outfit } from '../../utils/wardrobe'
import { BACKDROPS } from './backdropArt'
import { DOLL_PARTS, PART_BOX, THUMB_BOX } from './wardrobeArt'

let uid = 0
/** 同一頁放很多隻時，裡面的 id 要不一樣，不然裁切會互相影響 */
const ownIds = (svg: string) => { const p = `ap${++uid}_`; return svg.replace(/(id="|url\(#)/g, `$1${p}`) }
/** 手札和縮圖不會動 */
const still = (svg: string) => svg.replace(/ class="[^"]*"/g, '')

/** 穿好的阿琵，不含外層的 svg */
export function dollInner(on: Outfit, moving = false): string {
    const has = (w: string) => w === 'worn' || (w === 'arm:hold' ? !!on.hand : w === 'arm:fold' ? !on.hand : on[w.slice(0, w.indexOf(':')) as keyof Outfit] === w.slice(w.indexOf(':') + 1))
    const art = DOLL_PARTS.filter(([when]) => !when || when.split('&').every(has)).map(p => p[1]).join('')
    return ownIds(moving ? art : still(art))
}

/** 剛好包住這一套的 viewBox，外面留 9 給白邊 */
export function dollBox(on: Outfit): [number, number, number, number] {
    const b = [...PART_BOX.base]
    for (const [slot, id] of Object.entries(on)) {
        const p = PART_BOX[`${slot}:${id}`]
        if (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[2]); b[3] = Math.max(b[3], p[3]) }
    }
    return [b[0] - 9, b[1] - 9, b[2] - b[0] + 18, b[3] - b[1] + 18]
}
export function dollSvg(on: Outfit): string {
    const box = dollBox(on)
    return `<svg viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}" xmlns="http://www.w3.org/2000/svg">${dollInner(on)}</svg>`
}

/** 一件裝扮的縮圖，只畫那一件 */
export function wearThumb(slot: string, id: string): string {
    const key = `${slot}:${id}`, art = DOLL_PARTS.filter(([when]) => { const w = when.split('&'); return w.includes(key) && !w.includes('worn') && !w.includes('arm:hold') }).map(p => p[1]).join('')
    return `<svg viewBox="${THUMB_BOX[id]}" aria-hidden="true">${ownIds(still(art))}</svg>`
}
export const backdropThumb = (id: string) => `<svg viewBox="0 0 362 280" aria-hidden="true">${backdrop(id)}</svg>`
export const backdrop = (id: string, moving = false) => { const art = BACKDROPS[id] || BACKDROPS.meadow; return moving ? art : still(art) }

/** 今天頁的插圖畫好時戴斗笠：換成現在戴的那頂，沒戴就拿掉 */
export function swapHat(scene: string, hat?: string): string {
    const art = (id: string) => DOLL_PARTS.find(p => p[0] === `hat:${id}`)?.[1] || ''
    return hat === 'bamboo' ? scene : scene.replace(art('bamboo'), () => (hat && WEARS.some(w => w.slot === 'hat' && w.id === hat) ? art(hat) : ''))
}
