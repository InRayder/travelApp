/** 把阿琵和身上的裝扮疊成一張 SVG */
import type { Outfit } from '../../utils/wardrobe'
import { DOLL_PARTS, PART_BOX, THUMB_BOX } from './wardrobeArt'

let uid = 0
/** 同一頁放很多隻時，裡面的 id 要不一樣，不然裁切會互相影響 */
const ownIds = (svg: string) => { const p = `ap${++uid}_`; return svg.replace(/(id="|url\(#)/g, `$1${p}`) }
/** 縮圖、白邊和存成圖片用的不會動 */
const still = (svg: string) => svg.replace(/ class="[^"]*"/g, '')

/** 穿好的阿琵，不含外層的 svg */
export function dollInner(on: Outfit, moving = false): string {
    const has = (w: string) => w === 'worn' || (w === 'arm:hold' ? !!on.hand : w === 'arm:fold' ? !on.hand : on[w.slice(0, w.indexOf(':')) as keyof Outfit] === w.slice(w.indexOf(':') + 1))
    const art = DOLL_PARTS.filter(([when]) => !when || when.split('&').every(has)).map(p => p[1]).join('')
    return ownIds(moving ? art : still(art))
}

/** 只剩一個顏色的影子 */
export const shade = (svg: string, c: string) => svg.replace(/(fill|stroke)="(?!none|url)[^"]*"/g, `$1="${c}"`)
/** 還不知道是誰：阿琵本人是影子，只有 on 這幾樣看得到顏色；fresh 是剛揭曉的那一樣 */
export function mysteryInner(on: Outfit, c: string, fresh = ''): string {
    const keys = Object.entries(on).map(([s, id]) => `${s}:${id}`)
    return ownIds(DOLL_PARTS.filter(([when]) => !when || when.split('&').every(w => w === 'worn' || (w === 'arm:hold' ? !!on.hand : w === 'arm:fold' ? !on.hand : keys.includes(w)))).map(([when, art]) => {
        const item = when.split('&').some(w => keys.includes(w)), s = still(art)
        return !item ? shade(s, c) : fresh && when.includes(`${fresh}:`) ? `<g class="fresh">${s}</g>` : s
    }).join(''))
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
export function dollSvg(on: Outfit, moving = false): string {
    const box = dollBox(on)
    return `<svg viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}" xmlns="http://www.w3.org/2000/svg">${dollInner(on, moving)}</svg>`
}

/** 一件裝扮的縮圖，只畫那一件 */
export function wearThumb(slot: string, id: string): string {
    const key = `${slot}:${id}`, art = DOLL_PARTS.filter(([when]) => { const w = when.split('&'); return w.includes(key) && !w.includes('worn') && !w.includes('arm:hold') }).map(p => p[1]).join('')
    return `<svg viewBox="${THUMB_BOX[id]}" aria-hidden="true">${ownIds(still(art))}</svg>`
}

const partOf = (key: string) => DOLL_PARTS.filter(p => p[0] === key).map(p => p[1]).join('')
/** 頭那一組（<g class="ap-head">）的結尾 */
function headEnd(svg: string, from: number): number {
    let depth = 0
    for (const m of svg.slice(from).matchAll(/<g[\s>]|<\/g>/g)) {
        depth += m[0] === '</g>' ? -1 : 1
        if (!depth) return from + m.index
    }
    return -1
}
/** 插圖每張姿勢都不一樣，只有頭和脖子對得上：換上主畫面那一套的（有畫斗笠的先拿掉），脖子上的疊在頭後面 */
export function dressScene(scene: string, on: Outfit): string {
    const wear = (slot: 'neck' | 'face' | 'hat') => (on[slot] ? ownIds(partOf(`${slot}:${on[slot]}`)) : '')
    let [before, ...after] = scene.split(partOf('hat:bamboo'))
    if (!after.length) {
        // 沒戴帽子的姿勢（收行李、找路、開飛機）：戴在頭那一組的最上面
        const at = scene.lastIndexOf('<g class="ap-head"'), end = at < 0 ? -1 : headEnd(scene, at)
        if (end < 0) return scene
        before = scene.slice(0, end)
        after = [scene.slice(end)]
    }
    const head = before.lastIndexOf('<g class="ap-head"')
    return `${before.slice(0, head)}${wear('neck')}${before.slice(head)}${wear('face')}${wear('hat')}${after.join('')}`
}
