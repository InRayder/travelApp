/**
 * 讓 App 的畫圖程式在伺服器上跑：打包時把 document、Image、Blob、URL 換成這裡的（只在這包裡，不動到全域）。
 * 字型用 @fontsource 拆好的小檔，只載會用到的字；檔案由 vercel.json 的 includeFiles 帶上去。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createCanvas, GlobalFonts, Image as SkiaImage } from '@napi-rs/canvas'

// ---- 字型 ----
// 從打包後的位置（api/_lib）算
const FONTS = fileURLToPath(new globalThis.URL('../../node_modules/@fontsource/', import.meta.url))
/** 前三個是桌布用的字；缺字依序借別的，最後一個補韓文 */
const FAMILIES = [
    { name: 'Huninn', dir: 'huninn', weight: 400 },
    { name: 'LXGW WenKai TC', dir: 'lxgw-wenkai-tc', weight: 700 },
    { name: 'LXGW Marker Gothic', dir: 'lxgw-marker-gothic', weight: 400 },
    { name: 'Noto Sans KR', dir: 'noto-sans-kr', weight: 400 },
]
let parts
/** 每個小檔有哪些字：讀 @fontsource 的 css */
function readParts() {
    for (const w of [600, 800]) GlobalFonts.registerFromPath(`${FONTS}barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`, 'Barlow Condensed')
    return FAMILIES.map(({ name, dir, weight }) => {
        const css = readFileSync(`${FONTS}${dir}/${weight}.css`, 'utf8')
        return {
            name,
            files: [...css.matchAll(/url\(\.\/files\/([^)]+\.woff2)\)[\s\S]*?unicode-range:\s*([^;]+);/g)].map(([, file, range], i) => ({
                path: `${FONTS}${dir}/files/${file}`, alias: `${name.replace(/ /g, '')}${i}`, on: false,
                ranges: range.split(',').map(r => r.trim().slice(2).split('-').map(h => parseInt(h, 16))).map(([a, b = a]) => [a, b]),
            })),
        }
    })
}
const has = (file, code) => file.ranges.some(([a, b]) => code >= a && code <= b)

/** 畫之前先載會用到的字 */
export function prepareFonts(text) {
    parts ??= readParts()
    const codes = new Set([...`0123456789:/…第天週星期一二三四五六日還有站這天沒有排行程，慢慢逛自由活動・${text}`].map(c => c.codePointAt(0)))
    for (const family of parts) for (const file of family.files) {
        if (!file.on && [...codes].some(c => has(file, c))) { GlobalFonts.registerFromPath(file.path, file.alias); file.on = true }
    }
}
/** 一種字拆成很多小檔，每個檔登記成不同的名字，要一起列才找得到每個字 */
function fontList(font) {
    const names = f => f.files.filter(x => x.on).map(x => `"${x.alias}"`)
    const [main, ...rest] = [...(parts || [])].sort((a, b) => Number(font.includes(b.name)) - Number(font.includes(a.name)))
    if (!main) return font
    const own = names(main).join(), all = [own, ...rest.flatMap(names)].join()
    return font.includes(`"${main.name}"`) ? font.replace(`"${main.name}"`, all) : `${font},${all}`
}

// ---- 瀏覽器的東西 ----
export const document = {
    createElement() {
        const canvas = createCanvas(1, 1), ctx = canvas.getContext('2d')
        const font = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ctx), 'font')
        Object.defineProperty(ctx, 'font', { get: () => font.get.call(ctx), set: v => font.set.call(ctx, fontList(v)) })
        canvas.getContext = () => ctx
        return canvas
    },
}
export class Blob { constructor(chunks) { this.text = chunks.join('') } }
export const URL = { createObjectURL: blob => blob.text, revokeObjectURL() {} }
export function Image() {
    const im = new SkiaImage(), src = Object.getOwnPropertyDescriptor(SkiaImage.prototype, 'src')
    Object.defineProperty(im, 'src', { set: svg => src.set.call(im, Buffer.from(svg)) })
    return im
}
