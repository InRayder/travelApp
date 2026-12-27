/** 把每日桌布畫成圖。座標以 402×874 為準：上面 290 留給時鐘和小工具，760 以下留給手機的按鈕 */
import type { Outfit } from '../../utils/wardrobe'
import type { WallpaperData, WallpaperStyle } from '../../utils/wallpaper'
import { backdropStill } from '../mascot/backdrop'
import { dollInner, dressScene } from '../mascot/doll'
import { at, box, fitLines, grain, newCanvas, NUM, HAND, MARKER, rnd, shadow, text, type Ctx, type TextStyle } from '../recap/styles/kit'
import { TD_HERO } from '../today/art'
import { PLACE_SCENES } from '../today/placeScenes'

const W = 402, H = 874
const ROUND = '"Huninn",sans-serif'
const CREAM = '#FFF6E2'

/** 畫圖時要知道的範圍：手機比較矮時整個縮小置中，左右會多出 side */
interface Frame { c: Ctx; px: number; side: number; top: number; bottom: number }

/** 把要用的字先載好；抓不到就用系統字型 */
export async function loadWallpaperFonts(style: WallpaperStyle, d: WallpaperData, timeoutMs = 12_000): Promise<void> {
    if (typeof document === 'undefined' || !document.fonts) return
    const sample = [...new Set(`0123456789:/第天週星期還有站這天沒有排行程慢慢逛・${JSON.stringify(d)}`)].join('')
    const fonts = async () => {
        const [, name] = await Promise.all([
            Promise.all([import('@fontsource/barlow-condensed/latin-600.css'), import('@fontsource/barlow-condensed/latin-800.css')]),
            style === 'collage' ? import('@fontsource/lxgw-wenkai-tc/700.css').then(() => '700 40px "LXGW WenKai TC"')
                : style === 'poster' ? import('@fontsource/huninn/400.css').then(() => '400 40px "Huninn"')
                    : import('@fontsource/lxgw-marker-gothic/400.css').then(() => '400 40px "LXGW Marker Gothic"'),
        ])
        await Promise.all([name, '600 40px "Barlow Condensed"', '800 40px "Barlow Condensed"'].map(f => document.fonts.load(f, sample)))
    }
    await Promise.race([fonts().catch(e => console.warn('桌布字型載入失敗，改用系統字型', e)), new Promise(r => setTimeout(r, timeoutMs))])
}

const still = (svg: string) => svg.replace(/ class="[^"]*"/g, '').replace(/animation:[^;"]*;?/g, '')
/** SVG 先照最後的大小轉成圖，放大才不會糊 */
function svgImage(inner: string, viewBox: string, w: number, h: number): Promise<HTMLImageElement> {
    return new Promise((ok, fail) => {
        const im = new Image()
        const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBox}" width="${Math.round(w)}" height="${Math.round(h)}">${inner}</svg>`], { type: 'image/svg+xml' }))
        im.onload = () => { URL.revokeObjectURL(url); ok(im) }
        im.onerror = () => { URL.revokeObjectURL(url); fail(new Error('桌布的圖畫不出來')) }
        im.src = url
    })
}

/** 一行放得下的站名：先縮小一點，再不行就加刪節號 */
function line(c: Ctx, s: string, x: number, y: number, max: number, o: TextStyle) {
    const f = fitLines(c, s, max, [o.s, o.s * 0.92, o.s * 0.84], 1, o)
    text(c, f.lines[0] || '', x, y, { ...o, s: f.s })
}
const rowsOf = (d: WallpaperData) => d.rows.length ? d.rows : [{ time: '', title: '這天沒有排行程，慢慢逛' }]
const moreText = (d: WallpaperData) => d.more ? `還有 ${d.more} 站` : ''

async function poster({ c, px, side, top, bottom }: Frame, d: WallpaperData, on: Outfit) {
    const w = W + side * 2 + 14, h = w * 280 / 362, foot = 498, y = foot - h
    const im = await svgImage(still(backdropStill(d.backdrop)), '0 0 362 280', w * px, h * px)
    // 天空往上接到螢幕最上面：顏色從圖的最上緣取
    const [, one] = newCanvas(1, 1)
    one.drawImage(im, 0, 0, im.width, 3, 0, 0, 1, 1)
    const [r, g, b] = one.getImageData(0, 0, 1, 1).data
    const sky = c.createLinearGradient(0, top, 0, y + 24)
    sky.addColorStop(0, `rgb(${[r, g, b].map(v => Math.round(v * 0.62)).join()})`)
    sky.addColorStop(1, `rgb(${r},${g},${b})`)
    c.fillStyle = sky
    c.fillRect(-side, top, W + side * 2, foot - top)
    const [el, m] = newCanvas(im.width, im.height)
    m.drawImage(im, 0, 0)
    m.globalCompositeOperation = 'destination-in'
    const fade = m.createLinearGradient(0, 0, 0, im.height * 0.09)
    fade.addColorStop(0, 'rgba(0,0,0,0)')
    fade.addColorStop(1, '#000')
    m.fillStyle = fade
    m.fillRect(0, 0, im.width, im.height)
    c.drawImage(el, W / 2 - w / 2, y, w, h)

    const apei = await svgImage(still(dollInner(on)), '-60 -60 340 290', 340 * 0.84 * px, 290 * 0.84 * px)
    c.fillStyle = 'rgba(20,32,42,.3)'
    c.beginPath(); c.ellipse(196, foot - 34, 53, 6, 0, 0, Math.PI * 2); c.fill()
    c.drawImage(apei, 113 - 60 * 0.84, foot - 36 - 200 * 0.84 - 60 * 0.84, 340 * 0.84, 290 * 0.84)

    c.fillStyle = '#17323F'
    c.fillRect(-side, foot, W + side * 2, bottom - foot)
    grain(c, -side, top, W + side * 2, bottom - top, 0.5)
    const date = [d.md, d.week && `週${d.week}`].filter(Boolean).join(' ')
    line(c, d.area || `第 ${d.no} 天`, 34, 542, 210, { s: 27, w: 400, f: ROUND, c: CREAM })
    text(c, date, 368, 541, { s: 21, w: 600, f: `"Barlow Condensed",${ROUND}`, c: '#F2CB9A', al: 'right' })
    c.fillStyle = 'rgba(242,203,154,.55)'
    c.fillRect(34, 554, 334, 2)
    const rows = rowsOf(d), dy = 30
    rows.forEach((s, i) => {
        text(c, s.time, 34, 582 + i * dy, { s: 21, w: 600, f: NUM, c: '#F2CB9A' })
        line(c, s.title, s.time ? 96 : 34, 582 + i * dy, s.time ? 272 : 334, { s: 19, w: 400, f: ROUND, c: CREAM })
    })
    if (d.more) text(c, moreText(d), 96, 582 + rows.length * dy - 3, { s: 15, w: 400, f: ROUND, c: '#F2CB9A' })
}

function paper(c: Ctx, x: number, y: number, w: number, h: number, rot: number, color: string, inside: () => void) {
    at(c, x + w / 2, y + h / 2, rot, 1, () => {
        c.translate(-w / 2, -h / 2)
        c.save(); shadow(c, 'rgba(11,42,34,.4)', 10, 0, 5); c.fillStyle = color; c.fillRect(0, 0, w, h); c.restore()
        inside()
    })
}
function tape(c: Ctx, x: number, y: number, rot: number, color: string) {
    at(c, x, y, rot, 1, () => {
        c.globalAlpha = 0.88
        c.beginPath()
        c.moveTo(-43, -12)
        for (let i = 0; i <= 6; i++) c.lineTo(43 - (i % 2 ? 3 : 0), -12 + i * 4)
        for (let i = 6; i >= 0; i--) c.lineTo(-43 + (i % 2 ? 3 : 0), -12 + i * 4)
        c.clip()
        c.fillStyle = color; c.fillRect(-43, -12, 86, 24)
        c.fillStyle = 'rgba(255,255,255,.3)'
        for (let i = -34; i < 43; i += 12) c.fillRect(i, -12, 3, 24)
    })
}

async function collage({ c, px, side, top, bottom }: Frame, d: WallpaperData, on: Outfit) {
    c.fillStyle = '#2F6A5B'
    c.fillRect(-side, top, W + side * 2, bottom - top)
    for (const [step, a] of [[20, 0.07], [100, 0.12]]) {
        c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1; c.beginPath()
        for (let x = Math.ceil(-side / step) * step; x < W + side; x += step) { c.moveTo(x, top); c.lineTo(x, bottom) }
        for (let y = Math.ceil(top / step) * step; y < bottom; y += step) { c.moveTo(-side, y); c.lineTo(W + side, y) }
        c.stroke()
    }
    const s = d.scene === 'sea' ? { bg: '#CFE6EE', art: TD_HERO } : PLACE_SCENES[d.scene]
    const im = await svgImage(`<rect width="600" height="490" fill="${s.bg}"/>${still(dressScene(s.art, on))}`, '0 0 600 490', 200 * px, 163 * px)
    const ink = '#2E2C29', red = '#B5382F', t = (o: Partial<TextStyle> & { s: number }): TextStyle => ({ w: 700, f: HAND, c: ink, ...o })
    paper(c, 150, 290, 222, 212, 0.052, '#FFFDF6', () => {
        c.drawImage(im, 11, 11, 200, 163)
        line(c, d.caption, 111, 194, 200, t({ s: 17, al: 'center' }))
    })
    paper(c, 28, 318, 134, 140, -0.07, '#F6D66B', () => {
        text(c, `第 ${d.no} 天`, 16, 34, t({ s: 18 }))
        if (d.md) line(c, d.md, 14, 86, 108, t({ s: 46, c: red }))
        if (d.week) text(c, `星期${d.week}`, 16, 118, t({ s: 18 }))
    })
    const rows = rowsOf(d)
    const dy = d.more ? 33 : 36
    // 站少的時候紙條短一點，不要留一大片空白
    paper(c, 30, 508, 342, d.more ? 248 : Math.max(104, 32 + rows.length * dy), -0.0175, '#F8F4E8', () => {
        rows.forEach((r, i) => {
            const y = 43 + i * dy
            text(c, r.time, 24, y, t({ s: 20, c: red }))
            line(c, r.title, r.time ? 90 : 24, y, r.time ? 230 : 296, t({ s: 21 }))
            c.fillStyle = '#BFD3DC'; c.fillRect(24, y + 9, 294, 1.5)
        })
        if (d.more) text(c, moreText(d), 90, 43 + rows.length * dy - 3, t({ s: 16, c: '#6E695F' }))
    })
    tape(c, 95, 508, -0.14, '#E9A5A0')
    tape(c, 327, 290, 0.21, '#8FBFD0')
    grain(c, -side, top, W + side * 2, bottom - top, 0.5)
}

/** 今天頁那張電車圖只拿車和坐在上面的阿琵，不要天空、草地和鐵軌 */
export function trainArt(): string {
    const all = PLACE_SCENES.train.art, from = all.indexOf('<g', all.indexOf('<path d="M0 358h600')), to = all.indexOf('<rect x="0" y="408"')
    return all.slice(from, to)
}

async function railway({ c, px, side, top, bottom }: Frame, d: WallpaperData, on: Outfit) {
    const sky = c.createLinearGradient(0, top, 0, bottom)
    ;[[0, '#0E1B3D'], [0.62, '#22305C'], [0.84, '#4A4A76'], [1, '#7A5478']].forEach(([p, v]) => sky.addColorStop(p as number, v as string))
    c.fillStyle = sky
    c.fillRect(-side, top, W + side * 2, bottom - top)
    c.fillStyle = CREAM
    for (let i = 0; i < 60; i++) {
        const y = top + rnd(i + 40) * (650 - top), x = -side + rnd(i + 3) * (W + side * 2)
        // 有字的地方不放星星，才不會像標點
        if (y > 300 && x > 60 && x < 372) continue
        c.globalAlpha = 0.3 + rnd(i + 9) * 0.4
        c.beginPath(); c.arc(x, y, 0.8 + rnd(i + 70) * 0.7, 0, 7); c.fill()
    }
    c.globalAlpha = 1
    const hill = (y: number, a: number, color: string) => {
        c.fillStyle = color; c.beginPath(); c.moveTo(-side, bottom); c.lineTo(-side, y)
        c.quadraticCurveTo(W * 0.2, y - a, W * 0.5, y - a * 0.2); c.quadraticCurveTo(W * 0.8, y + a * 0.7, W + side, y - a * 0.3)
        c.lineTo(W + side, bottom); c.fill()
    }
    hill(740, 48, '#33345C'); hill(786, 32, '#1D2446')

    const rows = rowsOf(d), y0 = 338, dy = d.more ? 50 : 55, last = y0 + (rows.length - 1) * dy, rail = 750, gold = '#F6CF57'
    c.strokeStyle = gold; c.lineWidth = 9; c.beginPath()
    c.moveTo(84, y0); c.lineTo(84, Math.max(last, rail - 137)); c.quadraticCurveTo(84, rail, 164, rail); c.lineTo(W + side, rail); c.stroke()
    rows.forEach((r, i) => {
        const y = y0 + i * dy
        c.lineWidth = 5; c.fillStyle = i === rows.length - 1 && !d.more ? gold : '#0E1B3D'
        c.beginPath(); c.arc(84, y, 10, 0, 7); c.fill(); c.stroke()
        const max = i < 2 ? 140 : 256
        if (r.time) text(c, r.time, 112, y - 4, { s: 19, w: 600, f: NUM, c: gold })
        line(c, r.title, 112, y + (r.time ? 20 : 8), r.time ? max : 256, { s: 22, w: 400, f: MARKER, c: CREAM })
    })
    if (d.more) text(c, moreText(d), 112, last + 46, { s: 16, w: 400, f: MARKER, c: gold })
    const label = [d.week && `週${d.week}`, `第 ${d.no} 天`].filter(Boolean).join('・')
    if (rows[0].time) {
        if (d.md) text(c, d.md, 370, 354, { s: 46, w: 800, f: NUM, c: CREAM, al: 'right' })
        text(c, label, 370, d.md ? 380 : 344, { s: 17, w: 400, f: MARKER, c: CREAM, al: 'right' })
    } else text(c, [d.md, label].filter(Boolean).join('  '), 112, 380, { s: 17, w: 400, f: MARKER, c: gold })
    const im = await svgImage(still(dressScene(trainArt(), on)), '-170 60 770 350', 285 * px, 129.5 * px)
    c.save()
    box(c, 164, 600, W + side - 164, 160, 0); c.clip()
    c.drawImage(im, 109, 623, 285, 129.5)
    c.restore()
    grain(c, -side, top, W + side * 2, bottom - top, 0.4)
}

const DRAW = { poster, collage, railway }

export async function drawWallpaper(style: WallpaperStyle, d: WallpaperData, on: Outfit, w: number, h: number): Promise<HTMLCanvasElement> {
    await loadWallpaperFonts(style, d)
    const [el, c] = newCanvas(w, h)
    // 螢幕比較長：多的空間六成放上面；比較矮：整個縮小置中
    const fit = Math.min(w / W, h / H), side = (w / fit - W) / 2, extra = h / fit - H, top = -extra * 0.6
    c.scale(fit, fit)
    c.translate(side, -top)
    await DRAW[style]({ c, px: fit, side, top, bottom: H + extra * 0.4 }, d, on)
    return el
}
