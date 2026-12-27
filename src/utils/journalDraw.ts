/**
 * 手札裡用畫的東西（路線地圖、車票）。先算成一串圖形，畫面用 SVG 顯示、存圖片用 canvas 畫，兩邊才會一樣。
 */
import { HAND, type MapPoint, type TicketInfo } from './journal'

export type Shape =
    | { p: 'path'; d: string; fill?: string; stroke?: string; w?: number; dash?: number[]; /** 虛線從哪裡開始 */ off?: number; /** 透明度 */ a?: number; /** 疊在一起的地方也塗滿 */ nz?: boolean }
    | { p: 'circle'; x: number; y: number; r: number; fill: string; stroke?: string; w?: number }
    | { p: 'rect'; x: number; y: number; w: number; h: number; r?: number; fill: string }
    | { p: 'text'; x: number; y: number; text: string; size: number; fill: string; font?: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; halo?: string }

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'

export function shapesBody(shapes: Shape[]): string {
    return shapes.map(s => {
        if (s.p === 'path') return `<path d="${esc(s.d)}" fill="${esc(s.fill || 'none')}" fill-rule="${s.nz ? 'nonzero' : 'evenodd'}"${s.stroke ? ` stroke="${esc(s.stroke)}" stroke-width="${esc(String(s.w || 1))}" stroke-linejoin="round" stroke-linecap="round"` : ''}${s.dash ? ` stroke-dasharray="${s.dash.join(' ')}"` : ''}${s.off ? ` stroke-dashoffset="${esc(String(s.off))}"` : ''}${s.a ? ` opacity="${esc(String(s.a))}"` : ''}/>`
        if (s.p === 'circle') return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${esc(s.fill)}"${s.stroke ? ` stroke="${esc(s.stroke)}" stroke-width="${esc(String(s.w || 1))}"` : ''}/>`
        if (s.p === 'rect') return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r || 0}" fill="${esc(s.fill)}"/>`
        return `<text x="${s.x}" y="${s.y}" font-size="${s.size}" font-family="${esc(s.font || SANS)}" font-weight="${s.weight || 400}" fill="${esc(s.fill)}" text-anchor="${s.anchor || 'start'}"${s.halo ? ` stroke="${esc(s.halo)}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s.text)}</text>`
    }).join('')
}
export function shapesToSvg(shapes: Shape[], w: number, h: number, label: string): string {
    const body = shapesBody(shapes)
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`
}

export function shapesToCanvas(g: CanvasRenderingContext2D, shapes: Shape[]) {
    g.save()
    g.lineCap = g.lineJoin = 'round'
    for (const s of shapes) {
        g.setLineDash([])
        g.lineDashOffset = 0
        if (s.p === 'path') {
            const d = new Path2D(s.d), alpha = g.globalAlpha
            g.globalAlpha = alpha * (s.a ?? 1)
            if (s.fill && s.fill !== 'none') { g.fillStyle = s.fill; g.fill(d, s.nz ? 'nonzero' : 'evenodd') }
            if (s.stroke) { g.strokeStyle = s.stroke; g.lineWidth = s.w || 1; g.setLineDash(s.dash || []); g.lineDashOffset = s.off || 0; g.stroke(d) }
            g.globalAlpha = alpha
        } else if (s.p === 'circle') {
            g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7)
            g.fillStyle = s.fill; g.fill()
            if (s.stroke) { g.strokeStyle = s.stroke; g.lineWidth = s.w || 1; g.stroke() }
        } else if (s.p === 'rect') {
            g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, s.r || 0)
            g.fillStyle = s.fill; g.fill()
        } else {
            g.font = `${s.weight || 400} ${s.size}px ${s.font || SANS}`
            g.textAlign = s.anchor === 'middle' ? 'center' : s.anchor === 'end' ? 'right' : 'left'
            g.textBaseline = 'alphabetic'
            if (s.halo) { g.strokeStyle = s.halo; g.lineWidth = 5; g.strokeText(s.text, s.x, s.y) }
            g.fillStyle = s.fill; g.fillText(s.text, s.x, s.y)
        }
    }
    g.restore()
}

// ---- 海岸線（public/journal/coast，每 10 度一塊） ----
/** 一塊海岸線：座標是 0.001 度，第一點是絕對值，後面是和前一點的差 */
export interface CoastTile { f: number[][]; l: number[][] }
const TILE = 10

export interface MapView { /** 經度一度是幾點 */ kx: number; px: (lng: number) => number; py: (lat: number) => number; box: [number, number, number, number] }

/** 讓所有的站都在圖裡，四周留白；站很近時不放大過頭 */
export function mapView(pts: MapPoint[], w: number, h: number): MapView {
    // 跨過換日線時（例如斐濟到薩摩亞），負的經度加 360，不然會繞地球一圈
    const raw = pts.map(p => p.lng), over = Math.max(...raw) - Math.min(...raw) > 180
    const lat = pts.map(p => p.lat), lng = raw.map(v => (over && v < 0 ? v + 360 : v))
    const cy = (Math.min(...lat) + Math.max(...lat)) / 2, cx = (Math.min(...lng) + Math.max(...lng)) / 2, k = Math.max(.2, Math.cos(cy * Math.PI / 180))
    // 只有一個地方時看遠一點，不然整張都是陸地
    const least = new Set(pts.map(p => `${p.lat},${p.lng}`)).size > 1 ? .03 : .5
    const spanX = Math.max(least, (Math.max(...lng) - Math.min(...lng)) * k), spanY = Math.max(.02, Math.max(...lat) - Math.min(...lat))
    const u = Math.min((w - 110) / spanX, (h - 90) / spanY), hw = w / 2 / u / k, hh = h / 2 / u
    return { kx: k * u, px: v => w / 2 + (v + Math.round((cx - v) / 360) * 360 - cx) * k * u, py: v => h / 2 - (v - cy) * u, box: [cx - hw, cy - hh, cx + hw, cy + hh] }
}
/** 這張圖要用到哪幾塊海岸線；範圍太大（跨洲）就用整個世界、比較粗的那一份 */
export function coastKeys(box: MapView['box']): string[] {
    const keys: string[] = []
    for (let x = Math.floor(box[0] / TILE) * TILE; x < box[2]; x += TILE) for (let y = Math.floor(box[1] / TILE) * TILE; y < box[3]; y += TILE) {
        if (y >= -60 && y < 90) keys.push(`${((x + 180) % 360 + 360) % 360 - 180}_${y}`)
    }
    return keys.length > 30 ? ['world'] : keys
}

/** 海岸線轉成路徑：太近的點省略，不然手機畫很慢 */
function trace(run: number[], v: MapView, close: boolean, w: number, h: number): string {
    // 同一塊用同一個位移，換日線兩邊才接得起來
    let lo = Infinity, hi = -Infinity
    for (let i = 0, n = 0; i < run.length; i += 2) { n += run[i]; lo = Math.min(lo, n); hi = Math.max(hi, n) }
    const mid = (lo + hi) / 2000, dx = v.px(mid) - mid * v.kx
    let x = 0, y = 0, lx = 0, ly = 0, d = '', on = false
    const xs: number[] = [], ys: number[] = [], at = ([a, b]: [number, number]) => `${Math.round(a * 10) / 10} ${Math.round(b * 10) / 10}`
    for (let i = 0; i < run.length; i += 2) {
        x += run[i]; y += run[i + 1]
        const X = x / 1000 * v.kx + dx, Y = v.py(y / 1000)
        xs.push(X); ys.push(Y)
        if (i && i < run.length - 2 && Math.hypot(X - lx, Y - ly) < 1.2) continue
        d += `${on ? 'L' : 'M'}${at([X, Y])}`
        on = true; lx = X; ly = Y
    }
    if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) return ''
    return close ? `${d}Z` : d
}

const wide = (s: string) => [...s].reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? .55 : 1), 0)

/** 路線地圖。弧線只表示去了哪裡，不是實際道路 */
export function mapShapes(pts: MapPoint[], look: 'paper' | 'sketch', w: number, h: number, tiles: CoastTile[] | null): Shape[] {
    const out: Shape[] = [], sketch = look === 'sketch', v = mapView(pts, w, h), RED = '#C23B3B'
    // 海岸線還沒載到（或沒網路）時，先用陸地的顏色當底，不會整片是海
    if (!sketch) out.push({ p: 'rect', x: 0, y: 0, w, h, fill: tiles && (tiles.length || coastKeys(v.box).length) ? '#C3DDE5' : '#F2F0DF' })
    // 所有的陸地放同一條路徑一起塗，塊和塊之間才不會有縫
    const land = sketch ? '' : (tiles || []).flatMap(t => t.f.map(r => trace(r, v, true, w, h))).join('')
    if (land) out.push({ p: 'path', d: land, fill: '#F2F0DF' })
    for (const t of tiles || []) {
        const d = t.l.map(r => trace(r, v, false, w, h)).join('')
        if (d) out.push({ p: 'path', d, stroke: sketch ? '#2E2C29' : '#8FB1B5', w: sketch ? 2.2 : 1.6 })
    }
    const at = pts.map(p => [v.px(p.lng), v.py(p.lat)] as const), r1 = (n: number) => Math.round(n * 10) / 10
    for (let i = 1; i < at.length; i++) {
        const [ax, ay] = at[i - 1], [bx, by] = at[i], dx = bx - ax, dy = by - ay
        if (Math.hypot(dx, dy) < 1) continue
        out.push({ p: 'path', d: `M${r1(ax)} ${r1(ay)}Q${r1((ax + bx) / 2 + dy * .16)} ${r1((ay + by) / 2 - dx * .16)} ${r1(bx)} ${r1(by)}`, stroke: RED, w: 4, ...(sketch ? { dash: [1, 9] } : {}) })
    }
    // 同一個地方只標一次；字放不下、會蓋到別人就不標
    const seen = new Set<string>(), taken: [number, number, number, number][] = at.map(([x, y]) => [x - 9, y - 9, x + 9, y + 9]), labels: Shape[] = []
    pts.forEach((p, i) => {
        const [x, y] = at[i], key = `${Math.round(x)},${Math.round(y)}`
        if (seen.has(key)) return
        seen.add(key)
        out.push({ p: 'circle', x: r1(x), y: r1(y), r: 7, fill: '#fff', stroke: RED, w: 4 })
        const name = [...p.name].slice(0, 9).join(''), size = 25, len = wide(name) * size
        const spots: [number, number, 'start' | 'middle' | 'end'][] = [[x + 14, y + 9, 'start'], [x - 14, y + 9, 'end'], [x, y - 16, 'middle'], [x, y + 34, 'middle']]
        for (const [tx, ty, anchor] of spots) {
            const l = anchor === 'start' ? tx : anchor === 'end' ? tx - len : tx - len / 2, b: [number, number, number, number] = [l, ty - 21, l + len, ty + 5]
            if (b[0] < 3 || b[2] > w - 3 || b[1] < 3 || b[3] > h - 3) continue
            if (taken.some((o, n) => n !== i && at[n]?.join() !== at[i].join() && o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) continue
            taken.push(b)
            labels.push({ p: 'text', x: r1(tx), y: r1(ty), text: name, size, fill: '#2E2C29', font: HAND, anchor, halo: '#fff' })
            break
        }
    })
    return [...out, ...labels]
}

// ---- 車票、登機證 ----
export const TICKET_W = 420
export const TICKET_H = 190
const cut = (s: string, n: number) => { let w = 0, o = ''; for (const c of s) { w += /[\x20-\x7e]/.test(c) ? .55 : 1; if (w > n) return `${o}…`; o += c } return o }

export function ticketShapes(t: TicketInfo): Shape[] {
    const W = TICKET_W, H = TICKET_H, day = t.date ? t.date.replace(/-/g, '.') : ''
    const look = { flight: ['#1F5C8C', '#F7FAFC', '登機證 BOARDING PASS', '#DCE9F2'], rail: ['#2F6B4F', '#EEF5E9', '乘車紀念 TICKET', '#DDEBD5'], ferry: ['#2B6A78', '#EDF6F7', '船票 FERRY TICKET', '#D8EAED'] }[t.kind]
    const [main, paper, head, tint] = look, INK = '#2E2C29', GREY = '#5F5B52'
    // 票的左右各有一個撕口
    const out: Shape[] = [{ p: 'path', d: `M10 0H${W - 10}Q${W} 0 ${W} 10V${H / 2 - 12}A12 12 0 0 0 ${W} ${H / 2 + 12}V${H - 10}Q${W} ${H} ${W - 10} ${H}H10Q0 ${H} 0 ${H - 10}V${H / 2 + 12}A12 12 0 0 0 0 ${H / 2 - 12}V10Q0 0 10 0Z`, fill: paper, stroke: '#CFC8B6', w: 1.2 }]
    out.push({ p: 'path', d: `M10 0H${W - 10}Q${W} 0 ${W} 10V36H0V10Q0 0 10 0Z`, fill: main }, { p: 'text', x: 20, y: 25, text: head, size: 17, fill: '#fff', weight: 700 }, { p: 'text', x: W - 20, y: 25, text: day, size: 17, fill: '#fff', weight: 700, anchor: 'end' })
    if (t.kind === 'flight' && t.from) {
        out.push({ p: 'text', x: 34, y: 100, text: cut(t.from, 4), size: 48, fill: INK, weight: 900 }, { p: 'text', x: W - 34, y: 100, text: cut(t.to, 4), size: 48, fill: INK, weight: 900, anchor: 'end' })
        out.push({ p: 'path', d: 'M162 84H258', stroke: main, w: 2.5, dash: [1, 8] })
        out.push({ p: 'path', d: 'M196 84l-7-13h6l12 13h17c5 0 8 2 8 4h-25l-12 13h-6l7-13h-9l-5 5h-4l3-7-3-7h4l5 5z', fill: main })
        out.push({ p: 'text', x: 34, y: 124, text: t.dep, size: 20, fill: GREY, weight: 700 }, { p: 'text', x: W - 34, y: 124, text: t.arr, size: 20, fill: GREY, weight: 700, anchor: 'end' })
    } else {
        out.push({ p: 'text', x: 26, y: 78, text: cut(t.title, 10.5), size: 26, fill: INK, weight: 900 })
        if (t.to) out.push({ p: 'text', x: 26, y: 118, text: `往 ${cut(t.to, 9.5)}`, size: 25, fill: main, weight: 700 })
    }
    out.push({ p: 'path', d: `M24 138H${W - 24}`, stroke: '#CFC8B6', w: 2, dash: [2, 7] })
    const foot = t.kind === 'flight' && t.from ? t.title : [t.dep, t.arr].filter(Boolean).join(' → ')
    out.push({ p: 'text', x: 26, y: 170, text: cut(foot, 14), size: 22, fill: INK, weight: 700 })
    // 右下角的條碼只是裝飾；公司名放得下才寫
    if (t.note && t.kind !== 'flight') out.push({ p: 'text', x: W - 26, y: 169, text: cut(t.note, 8), size: 17, fill: GREY, anchor: 'end' })
    else for (let i = 0, x = W - 130; x < W - 26; i++) { const w = [2, 4, 2, 6, 3, 2, 5][i % 7]; out.push({ p: 'rect', x, y: 150, w: Math.min(w, W - 26 - x), h: 26, fill: INK }); x += w + [3, 2, 4, 2][i % 4] }
    if (t.kind !== 'flight') out.splice(1, 0, { p: 'path', d: `M${W - 92} 52h70v70h-70z`, fill: tint })
    if (t.kind === 'rail') out.push({ p: 'path', d: `M${W - 74} 64h34q8 0 8 8v24q0 8-8 8h-34q-8 0-8-8v-24q0-8 8-8zM${W - 75} 72v13h36v-13zM${W - 72} 107l-6 9M${W - 42} 107l6 9`, fill: main, stroke: main, w: 2.5 })
    if (t.kind === 'ferry') out.push({ p: 'path', d: `M${W - 84} 92h54l-9 17h-36zM${W - 74} 87v-13h34v13zM${W - 63} 70v-9h11v9z`, fill: main })
    return out
}
