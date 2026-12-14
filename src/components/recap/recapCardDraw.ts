/**
 * 回顧圖卡的 canvas 繪圖（1080 寬，直式 1920 或 1350 高）。不加新套件，路線畫成簡化線條、不截地圖圖磚。
 *
 * 照片用 crossOrigin="anonymous" 載入：雲端日記照片要 Storage 設好 CORS 才載得到（docs/cloud-setup.md），
 * 載不到的照片直接略過，圖卡照樣產生（不會讓 canvas 變成不能匯出）。
 */
import { MOODS } from '../../services/diary'
import type { Recap } from '../../utils/recap'
import type { RecapText } from '../../services/recapAi'
import { CARD_SIZES, projectRoutes, visibleQuotes, wrapText, type CardSize, type CardSpec } from '../../utils/recapCards'
import { dayColor } from './recapColors'

export interface CardData {
    recap: Recap
    text: RecapText | null
    tripTitle: string
    travelers: string[]
    dateRange: string
    money: (n: number) => string
    myUid: string
    /** 每天的卡片與語錄也放旅伴寫的 */
    showOthers: boolean
    /** 照片網址 → 載好的圖（載不到是 null） */
    images: Map<string, HTMLImageElement | null>
}

const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC",sans-serif'
const C = {
    bg: '#FDFCF6', text: '#33312D', body: '#55504A', muted: '#6E695F', card: '#FFFFFF', line: '#EDE6D3',
    track: '#F1EDE2', dark: '#2E2C29', accent: '#C99A12', gold: '#F3D06B', good: '#3E7A35', bad: '#B5473A', bar: '#E6B422',
}
const M = 80 // 左右邊界
const W = 1080

type Ctx = CanvasRenderingContext2D

const font = (size: number, weight = 400) => `${weight} ${size}px ${FONT}`

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + rr, y)
    ctx.arcTo(x + w, y, x + w, y + h, rr)
    ctx.arcTo(x + w, y + h, x, y + h, rr)
    ctx.arcTo(x, y + h, x, y, rr)
    ctx.arcTo(x, y, x + w, y, rr)
    ctx.closePath()
}

/** 寫一段字（會換行），回傳下一行的 y */
function text(ctx: Ctx, str: string, x: number, y: number, o: { size: number; weight?: number; color?: string; maxWidth?: number; maxLines?: number; lineHeight?: number; align?: CanvasTextAlign }): number {
    ctx.font = font(o.size, o.weight)
    ctx.fillStyle = o.color || C.text
    ctx.textAlign = o.align || 'left'
    ctx.textBaseline = 'top'
    const lh = o.lineHeight || Math.round(o.size * 1.4)
    const lines = wrapText(str, o.maxWidth || W - M * 2, s => ctx.measureText(s).width, o.maxLines)
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh))
    return y + lines.length * lh
}

function drawCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, r = 0) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s
    ctx.save()
    if (r) { roundRect(ctx, x, y, w, h, r); ctx.clip() }
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
    ctx.restore()
}

function background(ctx: Ctx, h: number, color = C.bg) {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, W, h)
}

function footer(ctx: Ctx, h: number, d: CardData, dark = false) {
    ctx.font = font(30, 700)
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.7)' : C.muted
    ctx.textAlign = 'left'
    const title = wrapText(d.tripTitle, 640, s => ctx.measureText(s).width, 1)[0] || ''
    ctx.fillText(title, M, h - 60)
    ctx.textAlign = 'right'
    ctx.fillStyle = dark ? C.gold : C.accent
    ctx.fillText('Easy Trip', W - M, h - 60)
}

function heading(ctx: Ctx, str: string, y: number, color = C.text): number {
    return text(ctx, str, M, y, { size: 64, weight: 900, color, maxLines: 2 })
}

const img = (d: CardData, url?: string | null) => (url ? d.images.get(url) || null : null)
const moodEmoji = (id: string) => MOODS.find(m => m.id === id)?.emoji || '📝'

// ── 各種卡 ──

function cover(ctx: Ctx, h: number, d: CardData) {
    background(ctx, h, C.dark)
    const photo = img(d, d.recap.cover)
    if (photo) {
        drawCover(ctx, photo, 0, 0, W, h)
        ctx.fillStyle = 'rgba(0,0,0,0.25)'
        ctx.fillRect(0, 0, W, h)
    } else {
        const g = ctx.createLinearGradient(0, 0, W, h)
        g.addColorStop(0, '#3A3631')
        g.addColorStop(1, '#1E1C1A')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, h)
    }
    const g = ctx.createLinearGradient(0, h * 0.35, 0, h)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.8)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, h)

    roundRect(ctx, M, 110, 240, 64, 32)
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    ctx.fill()
    text(ctx, '旅程回顧', M + 120, 124, { size: 32, weight: 700, color: '#fff', align: 'center' })

    const title = d.text?.title || d.recap.title || '我的旅程'
    ctx.font = font(100, 900)
    const titleLines = wrapText(title, W - M * 2, s => ctx.measureText(s).width, 3)
    const sub = d.text?.title && d.recap.title ? d.recap.title : ''
    const people = d.travelers.length > 1 ? d.travelers.join('、') : ''
    const blockH = 56 + titleLines.length * 124 + (sub ? 60 : 0) + (people ? 64 : 0)
    let y = h - 150 - blockH
    y = text(ctx, `${d.dateRange}・${d.recap.stats.days} 天`, M, y, { size: 40, weight: 700, color: C.gold })
    y = text(ctx, title, M, y + 10, { size: 100, weight: 900, color: '#fff', maxLines: 3, lineHeight: 124 })
    if (sub) y = text(ctx, sub, M, y + 8, { size: 40, weight: 700, color: 'rgba(255,255,255,0.85)', maxLines: 1 })
    if (people) text(ctx, people, M, y + 16, { size: 38, color: 'rgba(255,255,255,0.85)', maxLines: 1 })
    footer(ctx, h, d, true)
}

function stats(ctx: Ctx, h: number, d: CardData) {
    background(ctx, h)
    let y = heading(ctx, '這趟的數字', 140)
    const s = d.recap.stats
    const tiles = [
        [s.days, '天'], [s.stops, '個地方'], [s.km.toLocaleString(), '公里（直線）'],
        [s.transportTypes.length, '種交通方式'], [s.diaries, '篇日記'], [s.photos, '張照片'],
    ] as const
    const gap = 24, tw = (W - M * 2 - gap * 2) / 3, th = h > 1500 ? 230 : 190
    y += 40
    tiles.forEach(([v, label], i) => {
        const x = M + (i % 3) * (tw + gap), ty = y + Math.floor(i / 3) * (th + gap)
        roundRect(ctx, x, ty, tw, th, 32)
        ctx.fillStyle = C.card
        ctx.fill()
        ctx.strokeStyle = C.line
        ctx.lineWidth = 3
        ctx.stroke()
        text(ctx, String(v), x + 32, ty + (th > 200 ? 46 : 32), { size: 88, weight: 900, maxWidth: tw - 48, maxLines: 1 })
        text(ctx, label, x + 32, ty + th - (th > 200 ? 70 : 60), { size: 32, color: C.muted, maxWidth: tw - 48, maxLines: 1 })
    })
    y += th * 2 + gap + 50

    // 簡化路線圖
    const box = { x: M, y, w: W - M * 2, h: h - y - 190 }
    if (box.h < 200) { footer(ctx, h, d); return }
    roundRect(ctx, box.x, box.y, box.w, box.h, 36)
    ctx.fillStyle = C.card
    ctx.fill()
    ctx.strokeStyle = C.line
    ctx.lineWidth = 3
    ctx.stroke()
    const routes = projectRoutes(d.recap.days.map(dd => dd.stops), { x: box.x, y: box.y, w: box.w, h: box.h - 70 }, 70)
    routes.forEach((pts, i) => {
        if (!pts.length) return
        ctx.strokeStyle = dayColor(i)
        ctx.lineWidth = 9
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
        ctx.stroke()
        pts.forEach(p => {
            ctx.beginPath()
            ctx.arc(p.x, p.y, 12, 0, Math.PI * 2)
            ctx.fillStyle = '#fff'
            ctx.fill()
            ctx.lineWidth = 6
            ctx.stroke()
        })
    })
    // 圖例
    ctx.font = font(30, 700)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    let lx = box.x + 40
    const ly = box.y + box.h - 50
    d.recap.days.forEach((_, i) => {
        if (!routes[i]?.length) return
        const label = `Day ${i + 1}`
        const w = ctx.measureText(label).width
        if (lx + w + 40 > box.x + box.w - 30) return
        ctx.fillStyle = dayColor(i)
        ctx.beginPath()
        ctx.arc(lx + 10, ly, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = C.muted
        ctx.fillText(label, lx + 28, ly)
        lx += w + 64
    })
    footer(ctx, h, d)
}

function day(ctx: Ctx, h: number, d: CardData, index: number): number {
    const dd = d.recap.days[index]
    if (!dd) return 0
    const tall = h > 1500
    ctx.fillStyle = dayColor(index)
    ctx.beginPath()
    ctx.arc(M + 44, 164, 44, 0, Math.PI * 2)
    ctx.fill()
    text(ctx, String(index + 1), M + 44, 140, { size: 44, weight: 900, color: '#fff', align: 'center' })
    text(ctx, `Day ${index + 1}`, M + 112, 118, { size: 56, weight: 900 })
    text(ctx, dd.dateStr, M + 112, 186, { size: 32, color: C.muted, maxLines: 1, maxWidth: W - M * 2 - 112 })
    let y = 260
    const line = d.text?.days[index]
    if (line) y = text(ctx, line, M, y, { size: 52, weight: 900, color: C.accent, maxLines: tall ? 3 : 2, lineHeight: 70 }) + 20
    if (dd.highlight) y = text(ctx, `★ ${dd.highlight.title}`, M, y, { size: 42, weight: 700, maxLines: 1 }) + 24

    const photos = dd.photos.map(p => img(d, p.url)).filter((p): p is HTMLImageElement => !!p).slice(0, 3)
    const entries = d.showOthers ? dd.entries : dd.entries.filter(e => e.uid === d.myUid)
    const entryRoom = entries.length ? (tall ? 360 : 230) : 0
    const area = h - y - 170 - entryRoom
    if (photos.length && area > 240) {
        const pw = W - M * 2
        const ph = Math.min(area, tall ? 900 : 560)
        if (photos.length === 1) drawCover(ctx, photos[0], M, y, pw, ph, 32)
        else if (photos.length === 2) {
            const w2 = (pw - 20) / 2
            drawCover(ctx, photos[0], M, y, w2, ph, 32)
            drawCover(ctx, photos[1], M + w2 + 20, y, w2, ph, 32)
        } else {
            const big = Math.round(ph * 0.64)
            drawCover(ctx, photos[0], M, y, pw, big, 32)
            const w2 = (pw - 20) / 2
            drawCover(ctx, photos[1], M, y + big + 20, w2, ph - big - 20, 32)
            drawCover(ctx, photos[2], M + w2 + 20, y + big + 20, w2, ph - big - 20, 32)
        }
        y += ph + 40
    } else {
        const VISIT = new Set(['fun', 'food', 'shop'])
        const stops = dd.stops.filter(s => VISIT.has(s.category))
        const maxRows = Math.max(1, Math.floor((h - y - 170 - entryRoom) / 64))
        stops.slice(0, maxRows).forEach(s => {
            ctx.fillStyle = dayColor(index)
            ctx.beginPath()
            ctx.arc(M + 12, y + 26, 10, 0, Math.PI * 2)
            ctx.fill()
            text(ctx, s.title, M + 40, y, { size: 40, maxLines: 1, maxWidth: W - M * 2 - 40 })
            y += 64
        })
        y += 20
    }
    for (const e of entries) {
        if (y > h - 230) break
        const lines = Math.max(1, Math.floor((h - 170 - y) / 54))
        y = text(ctx, `${moodEmoji(e.mood)} ${e.name}${e.text ? `：${e.text}` : ''}`, M, y, { size: 38, color: C.body, maxLines: Math.min(4, lines), lineHeight: 54 }) + 18
    }
    return y
}

function ratings(ctx: Ctx, h: number, d: CardData): number {
    let y = heading(ctx, '愛店與雷點', 140) + 40
    const tall = h > 1500
    d.recap.favorites.slice(0, 5).forEach((s, i) => {
        text(ctx, String(i + 1), M, y, { size: 60, weight: 900, color: C.accent })
        text(ctx, s.title, M + 80, y + 4, { size: 48, weight: 900, maxLines: 1, maxWidth: W - M * 2 - 80 })
        text(ctx, `👍 ${s.upBy.join('、')}`, M + 80, y + 70, { size: 32, color: C.muted, maxLines: 1, maxWidth: W - M * 2 - 80 })
        y += tall ? 150 : 122
    })
    if (d.recap.letdowns.length && y < h - 400) {
        y += 20
        ctx.fillStyle = C.line
        ctx.fillRect(M, y, W - M * 2, 3)
        y += 40
        y = text(ctx, '踩雷', M, y, { size: 36, weight: 700, color: C.bad }) + 16
        for (const s of d.recap.letdowns.slice(0, 3)) {
            if (y > h - 260) break
            text(ctx, `👎 ${s.title}`, M, y, { size: 40, weight: 700, maxLines: 1 })
            text(ctx, s.downBy.join('、'), M + 60, y + 58, { size: 30, color: C.muted, maxLines: 1 })
            y += 118
        }
    }
    return y
}

function spend(ctx: Ctx, h: number, d: CardData): number {
    const s = d.recap.spend
    let y = heading(ctx, '花了多少', 140) + 40
    text(ctx, '整趟', M, y, { size: 34, color: C.muted })
    y = text(ctx, d.money(s.total), M, y + 50, { size: 120, weight: 900, maxLines: 1 }) + 30
    const cols: Array<[string, string]> = []
    if (d.travelers.length > 1) cols.push(['每人', d.money(s.perPerson)])
    cols.push(['每天', d.money(s.perDay)])
    cols.forEach(([label, v], i) => {
        const x = M + i * 440
        text(ctx, label, x, y, { size: 32, color: C.muted })
        text(ctx, v, x, y + 46, { size: 60, weight: 900, maxLines: 1, maxWidth: 420 })
    })
    y += 150
    if (s.budgetTotal) {
        const diff = s.budgetTotal - s.total
        y = text(ctx, diff >= 0 ? `比預算少花 ${d.money(diff)}` : `超出預算 ${d.money(-diff)}`, M, y, { size: 40, weight: 700, color: diff >= 0 ? C.good : C.bad }) + 40
    }
    // 隱私預設：只放類別占比，不列每一筆明細
    for (const c of s.byCategory) {
        if (y > h - 260) break
        text(ctx, c.name, M, y, { size: 40, weight: 700 })
        text(ctx, `${c.pct}%`, W - M, y, { size: 40, weight: 700, color: C.muted, align: 'right' })
        y += 64
        roundRect(ctx, M, y, W - M * 2, 18, 9)
        ctx.fillStyle = C.track
        ctx.fill()
        if (c.pct > 0) {
            roundRect(ctx, M, y, Math.max(18, (W - M * 2) * c.pct / 100), 18, 9)
            ctx.fillStyle = C.bar
            ctx.fill()
        }
        y += 56
    }
    return y
}

function story(ctx: Ctx, h: number, d: CardData): number {
    const t = d.text
    if (!t) return 0
    let y = heading(ctx, t.title || '這趟的小結', 140) + 30
    const tall = h > 1500
    if (t.summary) y = text(ctx, t.summary, M, y, { size: 42, color: C.body, maxLines: tall ? 9 : 5, lineHeight: 66 }) + 50
    if (t.awards.length && y < h - 360) {
        y = text(ctx, t.awards.length > 1 ? '旅伴獎項' : '這趟的獎項', M, y, { size: 40, weight: 900, color: C.accent }) + 24
        for (const a of t.awards) {
            if (y > h - 260) break
            text(ctx, '🏆', M, y, { size: 52 })
            text(ctx, `${a.name}・${a.award}`, M + 84, y, { size: 44, weight: 900, maxLines: 1, maxWidth: W - M * 2 - 84 })
            y += 64
            if (a.reason) y = text(ctx, a.reason, M + 84, y, { size: 34, color: C.body, maxLines: 2, maxWidth: W - M * 2 - 84, lineHeight: 50 })
            y += 34
        }
    }
    return y
}

function quotes(ctx: Ctx, h: number, d: CardData): number {
    const list = visibleQuotes(d.recap, d)
    let y = heading(ctx, list.length > 1 ? '旅伴語錄' : '這趟說過的話', 140, '#fff') + 60
    const short = (iso: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')
    const size = list.length > 2 ? 48 : 60
    for (const q of list) {
        if (y > h - 320) break
        y = text(ctx, `「${q.text}」`, M, y, { size, weight: 700, color: '#fff', maxLines: list.length > 2 ? 4 : 6, lineHeight: Math.round(size * 1.45) }) + 14
        y = text(ctx, `— ${q.name}・${short(q.date)}`, M, y, { size: 34, color: C.gold }) + 60
    }
    return y - 60
}

/** 內容從上往下排的卡：內容不滿時整塊往下移到接近置中（IG 限動上下會被介面蓋住） */
const FLOW: Record<string, { draw: (ctx: Ctx, h: number, d: CardData, day: number) => number; dark?: boolean }> = {
    day: { draw: (ctx, h, d, i) => day(ctx, h, d, i) },
    ratings: { draw: ratings },
    spend: { draw: spend },
    story: { draw: story },
    quotes: { draw: quotes, dark: true },
}
const TOP = 140 // 標題的 y
const BOTTOM = 170 // 頁尾留白

/** 畫一張圖卡；scale 給預覽縮圖用 */
export function renderCard(spec: CardSpec, size: CardSize, d: CardData, scale = 1): HTMLCanvasElement {
    const { h } = CARD_SIZES[size]
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(h * scale)
    const ctx = canvas.getContext('2d')!
    ctx.scale(scale, scale)
    if (spec.kind === 'cover') { cover(ctx, h, d); return canvas }
    if (spec.kind === 'stats') { stats(ctx, h, d); return canvas }
    const flow = FLOW[spec.kind]
    // 先畫在透明的畫布上量出內容多高，再決定往下移多少
    const layer = document.createElement('canvas')
    layer.width = canvas.width
    layer.height = canvas.height
    const lctx = layer.getContext('2d')!
    lctx.scale(scale, scale)
    const bottom = flow.draw(lctx, h, d, spec.day ?? 0)
    const shift = Math.max(0, Math.round((h - BOTTOM - bottom - (TOP - 100)) / 2))
    background(ctx, h, flow.dark ? C.dark : C.bg)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(layer, 0, Math.round(shift * scale))
    ctx.restore()
    footer(ctx, h, d, flow.dark)
    return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('圖卡產生失敗'))), 'image/png'))
}

/** 載入圖卡要用的照片；載不到（例如雲端照片沒設 CORS）回傳 null */
export function loadImage(url: string, timeoutMs = 15_000): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
        const im = new Image()
        if (!url.startsWith('data:')) im.crossOrigin = 'anonymous'
        const timer = setTimeout(() => resolve(null), timeoutMs)
        im.onload = () => { clearTimeout(timer); resolve(im) }
        im.onerror = () => { clearTimeout(timer); resolve(null) }
        im.src = url
    })
}
