/** 把手札的一頁畫成圖片。畫面是 HTML，這裡用 canvas 照同樣的尺寸重畫一次，不用另外裝套件 */
import { COVERS, fontOf, HAND, isDark, PAGE_H, PAGE_W, scalePath, sizeOf, type JournalItem, type JournalPage } from '../../utils/journal'
import { loadStickerArt } from '../collect/stickerArt'
import { mapShapes, shapesToCanvas, ticketShapes, TICKET_H, TICKET_W } from '../../utils/journalDraw'
import { lookOf } from '../../utils/wardrobe'
import { dollBox, dollSvg } from '../mascot/doll'
import { apBack } from './apBack'
import { iconSvg, itemElement, loadCoast, tintStamp } from './itemDom'

const SCALE = 2
type G = CanvasRenderingContext2D

async function image(src: string): Promise<HTMLImageElement | null> {
    if (!src) return null
    const im = new Image()
    im.src = src
    try { await im.decode(); return im } catch { return null }
}
const svgImage = (svg: string) => image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)

function dotGrid(g: G, dx: number, dy: number, r: number, color: string, w = PAGE_W, h = PAGE_H) {
    g.fillStyle = color
    for (let x = dx / 2; x < w; x += dx) for (let y = dy / 2; y < h; y += dy) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
}
function drawPaper(g: G, paper: string) {
    const fill = (c: string) => { g.fillStyle = c; g.fillRect(0, 0, PAGE_W, PAGE_H) }
    const cover = COVERS.find(c => c.id === paper)
    if (cover) {
        fill(cover.color)
        for (let y = 0; y < PAGE_H; y += 4) { g.fillStyle = '#ffffff0d'; g.fillRect(0, y, PAGE_W, 2); g.fillStyle = '#0000000f'; g.fillRect(0, y + 2, PAGE_W, 2) }
        for (let x = 0; x < PAGE_W; x += 4) { g.fillStyle = '#ffffff0d'; g.fillRect(x, 0, 2, PAGE_H); g.fillStyle = '#0000000f'; g.fillRect(x + 2, 0, 2, PAGE_H) }
        g.fillStyle = '#0004'; g.fillRect(0, 0, 34, PAGE_H)
        g.fillStyle = '#0005'; g.fillRect(35, 0, 3, PAGE_H)
        g.strokeStyle = '#fff5'; g.lineWidth = 2; g.setLineDash([6, 5])
        g.beginPath(); g.roundRect(61, 23, PAGE_W - 84, PAGE_H - 46, 8); g.stroke()
        g.setLineDash([])
        return
    }
    fill(paper === 'kraft' ? '#D3B48A' : paper === 'night' ? '#2C3F5C' : '#FFFDF6')
    if (paper === 'dot') dotGrid(g, 30, 30, 2.4, '#D5CDB8')
    if (paper === 'night') dotGrid(g, 30, 30, 2.4, '#4A6187')
    if (paper === 'kraft') dotGrid(g, 13, 17, 1.6, '#C4A273')
    if (paper === 'grid') { g.fillStyle = '#DCE5E3'; for (let x = 0; x < PAGE_W; x += 30) g.fillRect(x, 0, 1.5, PAGE_H); for (let y = 0; y < PAGE_H; y += 30) g.fillRect(0, y, PAGE_W, 1.5) }
    if (paper === 'line') { g.fillStyle = '#CFDDE4'; for (let y = 46; y < PAGE_H; y += 48) g.fillRect(0, y, PAGE_W, 2) }
}

/** 陰影不會跟著 canvas 的縮放走，要自己乘 */
const shadow = (g: G, s: number, y: number, blur: number, color: string) => { g.shadowColor = color; g.shadowOffsetY = y * s * SCALE; g.shadowBlur = blur * s * SCALE }
const noShadow = (g: G) => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0 }

/** 像 object-fit: cover 一樣填滿 */
function coverImage(g: G, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k
    g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

/** 文字斷行照畫面上的：放一份看不到的在頁面上，量每個字在第幾行 */
function measureText(i: JournalItem & { t: 'text' }): { w: number; h: number; lines: { text: string; x: number; y: number }[] } {
    const host = document.createElement('div'), e = itemElement({ ...i, s: 1, r: 0, x: 0, y: 0 }, () => '')
    host.className = 'jn-measure'
    e.style.transform = 'none'
    host.append(e)
    document.body.append(host)
    const box = e.firstElementChild as HTMLElement, o = box.getBoundingClientRect(), node = box.firstChild as Text, lines: { text: string; x: number; y: number }[] = []
    const range = document.createRange()
    let at = 0, last = -1e9
    for (const c of node.data) {
        range.setStart(node, at)
        range.setEnd(node, at += c.length)
        const r = range.getBoundingClientRect()
        if (c === '\n' || !r.height) continue
        if (Math.abs(r.top - last) > r.height * .4) { lines.push({ text: c, x: r.left - o.left, y: r.top - o.top + r.height / 2 }); last = r.top }
        else lines[lines.length - 1].text += c
    }
    host.remove()
    return { w: o.width, h: o.height, lines }
}
const TORN = [[0, 4], [4, 1], [9, 5], [15, 2], [22, 4], [29, 1], [37, 5], [44, 2], [52, 4], [60, 1], [67, 4], [75, 2], [83, 5], [90, 1], [96, 4], [100, 2], [100, 97], [95, 99], [89, 95], [82, 99], [74, 96], [66, 99], [58, 95], [50, 98], [42, 95], [34, 99], [26, 96], [18, 99], [10, 95], [4, 98], [0, 96]]
const EDGE = [[0, 0], [2, 12], [0, 25], [2, 37], [0, 50], [2, 62], [0, 75], [2, 87], [0, 100], [100, 100], [98, 87], [100, 75], [98, 62], [100, 50], [98, 37], [100, 25], [98, 12], [100, 0]]
const poly = (g: G, p: number[][], w: number, h: number) => { g.beginPath(); p.forEach(([x, y], n) => (n ? g.lineTo(x * w / 100, y * h / 100) : g.moveTo(x * w / 100, y * h / 100))); g.closePath() }

function drawTape(g: G, n: number, w: number, h: number) {
    g.globalAlpha = .88
    poly(g, EDGE, w, h)
    g.clip()
    g.fillStyle = ['#E3BD4A', '#8DBBD0', '#F5CDD3', '#7FA38A'][n] || '#E3BD4A'
    g.fillRect(0, 0, w, h)
    if (n === 1) dotGrid(g, 18, 18, 4.3, '#fff', w + 18, h + 18)
    else if (n === 2) { g.strokeStyle = '#E9A3AE'; g.lineWidth = 12; const L = w + h; for (let d = -L; d < L * 1.5; d += 24 / Math.cos(Math.PI / 6)) { g.beginPath(); g.moveTo(d, h + 5); g.lineTo(d + (h + 10) / Math.tan(Math.PI / 3), -5); g.stroke() } }
    else if (n === 3) { g.fillStyle = '#fff7'; g.fillRect(0, 0, w, h * .14); g.fillRect(0, h * .86, w, h * .14) }
    else { g.fillStyle = '#fff6'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 5, h); for (let y = h - 5; y > -5; y -= 16) g.fillRect(0, y, w, 5) }
}

async function drawItem(g: G, i: JournalItem, fileUrl: (id: string) => string, dark: boolean) {
    const [w, h] = sizeOf(i)
    const at = (bw: number, bh: number) => { g.translate(i.x, i.y); g.rotate(i.r * Math.PI / 180); g.scale(i.s, i.s); g.translate(-bw / 2, -bh / 2) }
    if (i.t === 'photo') {
        const im = await image(fileUrl(i.file)), pad = i.frame === 'pola' ? 14 : i.frame === 'edge' ? 12 : 0, bh = i.frame === 'pola' ? h + 68 : h + pad * 2
        at(w + pad * 2, bh)
        shadow(g, i.s, 7, 14, '#0003')
        g.fillStyle = '#fff'
        g.fillRect(0, 0, w + pad * 2, bh)
        noShadow(g)
        g.fillStyle = '#EFEADB'
        g.fillRect(pad, pad, w, h)
        if (im) coverImage(g, im, pad, pad, w, h)
        if (i.frame === 'pola' && i.cap) {
            g.beginPath(); g.rect(pad, h + pad, w, 54); g.clip()
            g.font = `27px ${HAND}`; g.fillStyle = '#2E2C29'; g.textAlign = 'center'; g.textBaseline = 'middle'
            g.fillText(i.cap, pad + w / 2, h + pad + 28)
        }
    } else if (i.t === 'text') {
        const m = measureText(i), f = fontOf(i.font), bg = { '': '', note: '#F8DD6B', pink: '#F3BFCB', torn: '#DCEAEE', label: '#FBF5E4' }[i.bg]
        at(m.w, m.h)
        if (i.bg === 'torn') { g.fillStyle = bg; poly(g, TORN, m.w, m.h); g.fill() }
        else if (i.bg === 'label') {
            shadow(g, i.s, 4, 10, '#0003'); g.fillStyle = bg; g.fillRect(-9, -9, m.w + 18, m.h + 18); noShadow(g)
            g.strokeStyle = '#2E2C29'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, m.w - 3, m.h - 3)
        } else if (bg) { shadow(g, i.s, 8, 12, '#0003'); g.fillStyle = bg; g.fillRect(0, 0, m.w, m.h); noShadow(g) }
        g.font = `${f.weight} ${i.size}px ${f.css}`
        g.fillStyle = i.color
        g.textAlign = 'left'
        // 用字型本身的上下高度把字放在行的正中間，和瀏覽器排的位置一樣
        g.textBaseline = 'alphabetic'
        const t = g.measureText('國'), up = (t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 2
        m.lines.forEach(l => g.fillText(l.text, l.x, l.y + up))
    } else if (i.t === 'stamp') {
        const src = fileUrl(i.file), im = await image(src && await tintStamp(src, i.ink, i.file).catch(() => src))
        at(w, h)
        if (!dark) g.globalCompositeOperation = 'multiply'
        if (im) g.drawImage(im, 0, 0, w, h)
    } else if (i.t === 'map') {
        const tiles = await loadCoast(i.pts, w, h), pad = i.look === 'paper' ? 9 : 0
        at(w + pad * 2, h + pad * 2)
        if (pad) { shadow(g, i.s, 6, 12, '#0003'); g.fillStyle = '#fff'; g.fillRect(0, 0, w + pad * 2, h + pad * 2); noShadow(g) }
        g.translate(pad, pad)
        g.beginPath(); g.rect(0, 0, w, h); g.clip()
        shapesToCanvas(g, mapShapes(i.pts, i.look, w, h, tiles))
    } else if (i.t === 'ticket') {
        at(TICKET_W, TICKET_H)
        const [first, ...rest] = ticketShapes(i.ticket)
        shadow(g, i.s, 4, 8, '#0003')
        shapesToCanvas(g, [first])
        noShadow(g)
        shapesToCanvas(g, rest)
    } else if (i.t === 'ap') {
        const on = lookOf(i), box = dollBox(on), [back, front] = await Promise.all([apBack(on).then(image), svgImage(dollSvg(on))])
        at(box[2], box[3])
        shadow(g, i.s, 4, 6, '#0004')
        if (back) g.drawImage(back, 0, 0, box[2], box[3])
        noShadow(g)
        if (front) g.drawImage(front, 0, 0, box[2], box[3])
    } else if (i.t === 'icon') {
        const im = await svgImage(iconSvg(i.art)), n = Math.min(w, h) - 36
        at(w, h)
        shadow(g, i.s, 4, 8, '#0003')
        g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, w, h, Math.min(w, h) / 2); g.fill()
        noShadow(g)
        if (im && n > 0) g.drawImage(im, (w - n) / 2, (h - n) / 2, n, n)
    } else if (i.t === 'badge') {
        const im = await svgImage((await loadStickerArt())({ id: i.art, name: i.name, date: i.date, lv: i.lv }))
        at(w, h)
        shadow(g, i.s, 3, 5, '#0003')
        if (im) g.drawImage(im, 0, 0, w, h)
        noShadow(g)
    } else if (i.t === 'tape') {
        at(w, h)
        drawTape(g, i.art, w, h)
    } else {
        at(0, 0)
        if (i.hl) { g.globalAlpha = .55; if (!dark) g.globalCompositeOperation = 'multiply' }
        g.lineCap = g.lineJoin = 'round'
        g.strokeStyle = i.color; g.lineWidth = i.size
        g.stroke(new Path2D(i.w || i.h ? scalePath(i.d, w / i.bw, h / i.bh) : i.d))
    }
}

/** 一頁畫成 PNG（1440×1920） */
export async function pageImage(page: JournalPage, fileUrl: (id: string) => string): Promise<Blob> {
    const c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = PAGE_W * SCALE
    c.height = PAGE_H * SCALE
    if (!g) throw new Error('這個瀏覽器不能存圖片')
    const words = page.items.map(i => (i.t === 'map' ? i.pts.map(p => p.name).join('') : i.t === 'photo' ? i.cap : '')).join('')
    if (words) await document.fonts.load(`27px ${HAND}`, words).catch(() => [])
    g.scale(SCALE, SCALE)
    g.imageSmoothingQuality = 'high'
    drawPaper(g, page.paper)
    const dark = isDark(page.paper)
    for (const i of page.items) {
        g.save()
        await drawItem(g, i, fileUrl, dark)
        g.restore()
    }
    return new Promise((resolve, reject) => c.toBlob(b => (b ? resolve(b) : reject(new Error('圖片存不起來，再試一次'))), 'image/png'))
}
