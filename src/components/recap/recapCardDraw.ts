/**
 * 回顧圖卡的 canvas 繪圖。不加新套件，路線畫成簡化線條、不截地圖圖磚。
 *
 * 設計規範（見 utils/recapCards.ts 開頭）：
 * - 1080 寬；左右 80px、上下 100px 安全邊界；封面標題在中間 1012×1012 正方形內。
 * - 字級：H1 72–96（900）、H2 44–56（600–700）、內文 32–38（400–500，行高 1.5–1.6）、標籤 24–28（500，膠囊底）。
 * - 一頁一個重點、最多 3 個資訊區塊、內頁 60 字內；內文靠左，只有封面標題置中。
 * - 版型配色 60-30-10；照片上的字一律疊 65–85% 漸層遮罩。
 * - 最後一頁以外，右邊緣放半個圓形箭頭提示往左滑；右上角頁碼「01 / 08」。
 *
 * 照片用 crossOrigin="anonymous" 載入：雲端日記照片要 Storage 設好 CORS 才載得到（docs/cloud-setup.md），
 * 載不到的照片直接略過，圖卡照樣產生（不會讓 canvas 變成不能匯出）。
 */
import { MOODS } from '../../services/diary'
import type { Recap } from '../../utils/recap'
import type { RecapText } from '../../services/recapAi'
import { CARD_SIZES, clipChars, clipSentences, projectRoutes, visibleQuotes, wrapText, type CardSize, type CardSpec, type CardTheme } from '../../utils/recapCards'
import { dayColor } from './recapColors'
import type { MapShot } from './recapMapShot'
import type { Landmark } from '../../utils/landmarkShapes'
import { drawQr, type RecapQr } from './recapQr'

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
    /** 封面（沒照片時）和數字卡要不要畫路線地圖 */
    showMap: boolean
    /** 預先畫好的地圖底圖，key 用 mapShotKey()；沒有就只畫路線線條 */
    maps: Map<string, MapShot | null>
    /** 封面用哪張照片的網址；'map' 是用地圖當封面（沒給就用第一張日記照片） */
    cover?: string
    /** AI 畫的當地景點（只有「桌上拼貼」「一條鐵路」會用） */
    landmarks?: Landmark[]
    /** 最後一張的 QR Code（沒算好就沒有那張） */
    qr?: RecapQr
    /** 照片網址 → 載好的圖（載不到是 null） */
    images: Map<string, HTMLImageElement | null>
}

const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC",sans-serif'
const W = 1080
const X = 80 // 左右邊界
const TOP = 100 // 上邊界
const BOT = 100 // 下邊界
const CW = W - X * 2 // 內容寬 920
const BODY_TOP = 200 // 頁首膠囊下面開始放內容
const SHADE = '18,18,18' // 照片遮罩（不用純黑）

type Ctx = CanvasRenderingContext2D
interface Page { ctx: Ctx; h: number; size: CardSize; d: CardData; t: CardTheme; page: number; total: number }

/** 數字卡上地圖的位置（固定，才能先在背景把地圖畫好） */
const STATS_MAP_Y = 472
export function statsMapBox(size: CardSize, theme: CardTheme) {
    if (theme.art) return { x: X, y: 0, w: CW, h: size === 'story' ? 900 : 760 }
    return { x: X, y: STATS_MAP_Y, w: CW, h: CARD_SIZES[size].h - BOT - 80 - STATS_MAP_Y }
}
export const mapShotKey = (size: CardSize, theme: CardTheme) => `${size}:${theme.map}:${statsMapBox(size, theme).h}`
/** 封面地圖的大小（兩種尺寸一樣，都在中間的正方形裡） */
export const COVER_MAP = { w: CW, h: Math.round(1012 * 0.56) }
export const coverMapKey = (theme: CardTheme) => `cover:${theme.map}`

/** 把地圖底圖＋路線畫進圓角框；沒有預先畫好的地圖就只畫路線線條 */
function mapBox(ctx: Ctx, d: CardData, t: CardTheme, box: { x: number; y: number; w: number; h: number }, shot: MapShot | null | undefined, pad = 70) {
    ctx.save()
    roundRect(ctx, box.x, box.y, box.w, box.h, 40)
    ctx.clip()
    ctx.fillStyle = t.surface
    ctx.fillRect(box.x, box.y, box.w, box.h)
    if (shot) {
        ctx.drawImage(shot.image, box.x, box.y, box.w, box.h)
        drawRoutes(ctx, d, box, 0, shot.routes.map(r => r.map(q => ({ x: box.x + q.x, y: box.y + q.y }))))
        ctx.font = font(20, 500)
        ctx.textAlign = 'right'
        ctx.textBaseline = 'bottom'
        ctx.fillStyle = t.map === 'dark' ? 'rgba(242,239,232,0.75)' : 'rgba(43,41,37,0.7)'
        ctx.fillText('© OpenStreetMap', box.x + box.w - 24, box.y + box.h - 18)
    } else {
        drawRoutes(ctx, d, box, pad)
    }
    ctx.restore()
}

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

interface TextOpt { size: number; weight?: number; color: string; maxWidth?: number; maxLines?: number; lh?: number; align?: CanvasTextAlign; tracking?: number }

/** 寫一段字（會換行），回傳下一行的 y */
function text(ctx: Ctx, str: string, x: number, y: number, o: TextOpt): number {
    ctx.font = font(o.size, o.weight)
    ctx.fillStyle = o.color
    ctx.textAlign = o.align || 'left'
    ctx.textBaseline = 'top'
    const c = ctx as Ctx & { letterSpacing?: string }
    if ('letterSpacing' in c) c.letterSpacing = `${o.tracking || 0}px`
    const lh = Math.round(o.size * (o.lh || 1.4))
    const lines = wrapText(str, o.maxWidth || CW, s => ctx.measureText(s).width, o.maxLines)
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh))
    if ('letterSpacing' in c) c.letterSpacing = '0px'
    return y + lines.length * lh
}

/** 先量會佔幾行（排版置中用） */
function lineCount(ctx: Ctx, str: string, o: TextOpt): number {
    ctx.font = font(o.size, o.weight)
    return wrapText(str, o.maxWidth || CW, s => ctx.measureText(s).width, o.maxLines).length
}

function drawPhoto(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, r = 0) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s
    ctx.save()
    if (r) { roundRect(ctx, x, y, w, h, r); ctx.clip() } else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip() }
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
    ctx.restore()
}

/** 照片上的字底下的漸層遮罩（65–85%） */
function shade(ctx: Ctx, y0: number, y1: number, from = 0.15, to = 0.82) {
    const g = ctx.createLinearGradient(0, y0, 0, y1)
    g.addColorStop(0, `rgba(${SHADE},${from})`)
    g.addColorStop(0.45, `rgba(${SHADE},${Math.min(to, (from + to) / 2 + 0.1)})`)
    g.addColorStop(1, `rgba(${SHADE},${to})`)
    ctx.fillStyle = g
    ctx.fillRect(0, y0, W, y1 - y0)
}

/** 膠囊標籤（24–28pt）；回傳寬度 */
function pill(ctx: Ctx, str: string, x: number, y: number, o: { bg: string; color: string; align?: 'left' | 'right' | 'center'; size?: number }): number {
    const size = o.size || 26
    ctx.font = font(size, 500)
    const w = ctx.measureText(str).width + 44
    const h = size + 26
    const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x
    roundRect(ctx, left, y, w, h, h / 2)
    ctx.fillStyle = o.bg
    ctx.fill()
    ctx.fillStyle = o.color
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(str, left + 22, y + h / 2 + 1)
    return w
}

/**
 * 只有文字的內容區塊：先在草稿畫布量高度，再放在安全區中間偏上（避免內容全擠在上半部、下面一大片空白）。
 * draw 收 ctx 與起點 y，回傳結束的 y。
 */
function centered(p: Page, draw: (ctx: Ctx, y0: number) => number) {
    const probe = document.createElement('canvas')
    probe.width = W
    probe.height = p.h
    const height = draw(probe.getContext('2d')!, 0)
    const top = BODY_TOP + 40, bottom = p.h - BOT - 80
    draw(p.ctx, Math.max(BODY_TOP, Math.round(top + (bottom - top - height) * 0.42)))
}

const img = (d: CardData, url?: string | null) => (url ? d.images.get(url) || null : null)
const moodEmoji = (id: string) => MOODS.find(m => m.id === id)?.emoji || ''
const shortDate = (iso: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')

/** 頁首（標籤＋頁碼）、頁尾、右邊緣的滑動提示 */
function frame(p: Page, label: string, onPhoto = false) {
    const { ctx, h, t, page, total, d } = p
    const pillBg = onPhoto ? `rgba(${SHADE},0.55)` : t.surface
    const pillFg = onPhoto ? '#F5F3EE' : t.body
    if (label) pill(ctx, label, X, TOP, { bg: pillBg, color: pillFg })
    if (total > 1) pill(ctx, `${String(page + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, W - X, TOP, { bg: pillBg, color: pillFg, align: 'right' })
    // 頁尾
    ctx.font = font(24, 500)
    ctx.textBaseline = 'bottom'
    ctx.fillStyle = onPhoto ? 'rgba(245,243,238,0.85)' : t.muted
    ctx.textAlign = 'left'
    ctx.fillText(wrapText(d.tripTitle, 600, s => ctx.measureText(s).width, 1)[0] || '', X, h - BOT + 30)
    ctx.textAlign = 'right'
    ctx.fillText('Easy Trip', W - X, h - BOT + 30)
    // 往左滑的提示：被右邊界切一半的圓＋箭頭（最後一頁不放）
    if (page < total - 1) {
        const cy = h / 2
        ctx.beginPath()
        ctx.arc(W + 6, cy, 64, 0, Math.PI * 2)
        ctx.fillStyle = t.accent
        ctx.fill()
        ctx.strokeStyle = t.onAccent
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(W - 40, cy - 16)
        ctx.lineTo(W - 24, cy)
        ctx.lineTo(W - 40, cy + 16)
        ctx.stroke()
    }
}

function fill(p: Page) {
    p.ctx.fillStyle = p.t.bg
    p.ctx.fillRect(0, 0, W, p.h)
}

function drawRoutes(ctx: Ctx, d: CardData, box: { x: number; y: number; w: number; h: number }, pad: number, given?: Array<Array<{ x: number; y: number }>>) {
    const routes = given || projectRoutes(d.recap.days.map(dd => dd.stops), box, pad)
    routes.forEach((pts, i) => {
        if (!pts.length) return
        ctx.strokeStyle = dayColor(i)
        ctx.lineWidth = 9
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        pts.forEach((pt, j) => (j ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)))
        ctx.stroke()
        pts.forEach(pt => {
            ctx.beginPath()
            ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2)
            ctx.fillStyle = '#F7F5F0'
            ctx.fill()
            ctx.lineWidth = 6
            ctx.stroke()
        })
    })
}

// ── 封面（大字報型）：標題與焦點都在中間 1012×1012 的正方形內 ──

export function coverTitle(d: CardData): string {
    const ai = d.text?.title || ''
    const n = Array.from(ai).length
    return n && n <= 16 ? ai : clipChars(d.recap.title || '我的旅程', 16)
}

function cover(p: Page) {
    const { ctx, h, d, t } = p
    const photo = d.cover === 'map' ? null : img(d, d.cover || d.recap.cover)
    const sqTop = (h - 1012) / 2, sqBottom = sqTop + 1012
    const title = coverTitle(d)
    const n = Array.from(title).length
    const tSize = n <= 8 ? 96 : n <= 12 ? 88 : 76
    const full = `${d.dateRange}・${d.recap.stats.days}天`
    const sub = Array.from(full).length <= 15 ? full : clipChars(d.dateRange || `${d.recap.stats.days}天`, 15)
    const people = d.travelers.length > 1 ? clipChars(d.travelers.join('、'), 15) : ''
    const titleOpt = { size: tSize, weight: 900, maxLines: 2, lh: 1.2, align: 'center' as const, tracking: -1 }
    const blockH = lineCount(ctx, title, { ...titleOpt, color: '' }) * Math.round(tSize * 1.2) + 24 + 62 + (people ? 84 : 0)

    if (photo && t.photo !== 'framed') {
        // 滿版照片＋漸層遮罩，字放在正方形安全區的下半部
        fill(p)
        drawPhoto(ctx, photo, 0, 0, W, h)
        shade(ctx, 0, h, 0.2, 0.82)
        let y = sqBottom - 60 - blockH
        y = text(ctx, title, W / 2, y, { ...titleOpt, color: '#F7F5F0' }) + 24
        y = text(ctx, sub, W / 2, y, { size: 44, weight: 600, color: '#F7F5F0', align: 'center', maxLines: 1 }) + 22
        if (people) pill(ctx, people, W / 2, y, { bg: 'rgba(247,245,240,0.18)', color: '#F7F5F0', align: 'center', size: 28 })
        frame(p, '旅程回顧', true)
        return
    }
    fill(p)
    let y: number
    if (photo) {
        // 圓角相框放在正方形上半部，標題接在下面（仍在正方形內）
        const ph = Math.round(1012 * 0.56)
        drawPhoto(ctx, photo, X, sqTop + 20, CW, ph, 40)
        y = sqTop + 20 + ph + Math.max(40, (sqBottom - (sqTop + 20 + ph) - blockH) / 2)
    } else if (d.showMap || d.cover === 'map') {
        // 用地圖當封面（或沒有照片）：地圖＋每天的路線當主視覺
        const box = { x: X, y: sqTop + 20, ...COVER_MAP }
        mapBox(ctx, d, t, box, d.maps.get(coverMapKey(t)))
        y = box.y + box.h + Math.max(40, (sqBottom - box.y - box.h - blockH) / 2)
    } else {
        // 沒照片也不放地圖：標題放正方形正中間
        y = sqTop + (1012 - blockH) / 2
    }
    y = text(ctx, title, W / 2, y, { ...titleOpt, color: t.text }) + 24
    y = text(ctx, sub, W / 2, y, { size: 44, weight: 600, color: t.body, align: 'center', maxLines: 1 }) + 22
    if (people) pill(ctx, people, W / 2, y, { bg: t.surface, color: t.body, align: 'center', size: 28 })
    frame(p, '旅程回顧')
}

// ── 數字與路線（數據圖表型）：1 個大數字＋1 行小數字＋路線圖 ──

function stats(p: Page) {
    const { d, t } = p
    fill(p)
    const s = d.recap.stats
    const head = (ctx: Ctx, y: number) => {
        y = text(ctx, '這趟一共走了', X, y, { size: 36, weight: 500, color: t.body }) + 6
        const km = s.km.toLocaleString()
        text(ctx, km, X, y, { size: 96, weight: 900, color: t.accent, tracking: -2 })
        ctx.font = font(96, 900)
        const kw = ctx.measureText(km).width - 2 * km.length
        text(ctx, '公里', X + kw + 20, y + 44, { size: 44, weight: 600, color: t.text })
        y += 124
        return text(ctx, `${s.days} 天・${s.stops} 個地方${s.diaries ? `・${s.diaries} 篇日記` : ''}`, X, y, { size: 34, color: t.muted, maxLines: 1 })
    }
    if (!d.showMap) {
        centered(p, head)
        frame(p, '旅程數據')
        return
    }
    head(p.ctx, BODY_TOP)
    const box = statsMapBox(p.size, t)
    // 真的地圖當底圖，路線用地圖自己的投影疊上去
    mapBox(p.ctx, d, t, box, d.maps.get(mapShotKey(p.size, t)))
    frame(p, '旅程數據')
}

// ── 每天一張：1 句標題＋1 張照片＋1 句日記（60 字內） ──

function day(p: Page, index: number) {
    const { ctx, h, d, t } = p
    const dd = d.recap.days[index]
    if (!dd) { fill(p); return }
    const label = `DAY ${index + 1}・${dd.dateStr}`
    const VISIT = new Set(['fun', 'food', 'shop'])
    const stops = dd.stops.filter(s => VISIT.has(s.category))
    const headline = clipChars(d.text?.days[index] || dd.highlight?.title || stops.slice(0, 2).map(s => s.title).join('、') || '自由活動', 30)
    const entry = (d.showOthers ? dd.entries : dd.entries.filter(e => e.uid === d.myUid)).find(e => e.text)
    const quote = entry ? clipChars(`${moodEmoji(entry.mood)} ${entry.name}：${entry.text}`.trim(), 30) : ''
    const photo = dd.photos.map(ph => img(d, ph.url)).find((x): x is HTMLImageElement => !!x) || null
    const hOpt = { size: 52, weight: 700, lh: 1.3, maxLines: 2, tracking: -1 }
    const bOpt = { size: 34, weight: 400, lh: 1.55, maxLines: 2 }

    if (photo && t.photo === 'bleed') {
        fill(p)
        drawPhoto(ctx, photo, 0, 0, W, h)
        const textH = lineCount(ctx, headline, { ...hOpt, color: '' }) * 68 + (quote ? 24 + lineCount(ctx, quote, { ...bOpt, color: '' }) * 53 : 0)
        const y0 = h - BOT - 80 - textH
        shade(ctx, Math.max(0, y0 - 360), h, 0, 0.85)
        const g = ctx.createLinearGradient(0, 0, 0, 320) // 頁首膠囊底下也壓暗一點，漸層收掉不留邊
        g.addColorStop(0, `rgba(${SHADE},0.45)`)
        g.addColorStop(1, `rgba(${SHADE},0)`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, 320)
        const y = text(ctx, headline, X, y0, { ...hOpt, color: '#F7F5F0' })
        if (quote) text(ctx, quote, X, y + 24, { ...bOpt, color: 'rgba(247,245,240,0.92)' })
        frame(p, label, true)
        return
    }
    fill(p)
    if (!photo) {
        // 沒照片：標題＋條列今天去的地方（最多 4 個）＋一句日記，放在中間
        centered(p, (ctx, y) => {
            y = text(ctx, headline, X, y, { ...hOpt, color: t.text })
            if (stops.length) {
                y += 40
                stops.slice(0, 4).forEach(s => {
                    ctx.fillStyle = dayColor(index)
                    ctx.beginPath()
                    ctx.arc(X + 12, y + 28, 11, 0, Math.PI * 2)
                    ctx.fill()
                    text(ctx, clipChars(s.title, 14), X + 44, y, { size: 38, weight: 500, color: t.body, maxLines: 1 })
                    y += 80
                })
            }
            if (quote) y = text(ctx, quote, X, y + 28, { ...bOpt, color: t.body })
            return y
        })
        frame(p, label)
        return
    }
    let y = BODY_TOP
    let onPhoto = false
    if (photo && t.photo === 'split') {
        // 照片佔上半部滿版，頁首膠囊壓在照片上
        const ph = Math.round(h * 0.52)
        drawPhoto(ctx, photo, 0, 0, W, ph)
        const g = ctx.createLinearGradient(0, 0, 0, 260)
        g.addColorStop(0, `rgba(${SHADE},0.45)`)
        g.addColorStop(1, `rgba(${SHADE},0)`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, 260)
        y = ph + 64
        onPhoto = true
    } else if (photo) {
        const ph = Math.round((h - BODY_TOP - BOT) * 0.56)
        drawPhoto(ctx, photo, X, BODY_TOP, CW, ph, 36)
        y = BODY_TOP + ph + 56
    }
    y = text(ctx, headline, X, y, { ...hOpt, color: t.text })
    if (quote) text(ctx, quote, X, y + 28, { ...bOpt, color: t.body })
    frame(p, label, onPhoto)
}

// ── 愛店與雷點（清單型）：前 3 名＋1 個雷 ──

function ratings(p: Page) {
    const { d, t } = p
    fill(p)
    const bad = d.recap.letdowns[0]
    centered(p, (ctx, y) => {
        y = text(ctx, '大家最愛', X, y, { size: 52, weight: 700, color: t.text }) + 44
        d.recap.favorites.slice(0, 3).forEach((s, i) => {
            text(ctx, String(i + 1), X, y - 6, { size: 72, weight: 900, color: t.accent })
            text(ctx, clipChars(s.title, 12), X + 90, y, { size: 46, weight: 700, color: t.text, maxLines: 1, maxWidth: CW - 90 })
            text(ctx, `👍 ${clipChars(s.upBy.join('、'), 12)}`, X + 90, y + 68, { size: 28, weight: 500, color: t.muted, maxLines: 1 })
            y += 160
        })
        if (bad) {
            y += 24
            roundRect(ctx, X, y, CW, 108, 28)
            ctx.fillStyle = t.surface
            ctx.fill()
            text(ctx, `踩雷　${clipChars(bad.title, 14)}`, X + 36, y + 32, { size: 34, weight: 500, color: t.body, maxLines: 1 })
            y += 108
        }
        return y
    })
    frame(p, '愛店與雷點')
}

// ── 花費（數據型）：總額＋每人每天＋前 3 類（不列明細） ──

function spend(p: Page) {
    const { d, t } = p
    fill(p)
    const s = d.recap.spend
    centered(p, (ctx, y) => {
        y = text(ctx, '這趟一共花了', X, y, { size: 36, weight: 500, color: t.body }) + 6
        y = text(ctx, d.money(s.total), X, y, { size: 96, weight: 900, color: t.accent, maxLines: 1, tracking: -2 }) + 16
        const parts = [d.travelers.length > 1 ? `每人 ${d.money(s.perPerson)}` : '', `每天 ${d.money(s.perDay)}`].filter(Boolean)
        y = text(ctx, parts.join('　'), X, y, { size: 38, weight: 500, color: t.text, maxLines: 1 }) + 12
        if (s.budgetTotal) {
            const diff = s.budgetTotal - s.total
            y = text(ctx, diff >= 0 ? `比預算少花 ${d.money(diff)}` : `超出預算 ${d.money(-diff)}`, X, y, { size: 30, weight: 500, color: t.muted, maxLines: 1 })
        }
        y += 72
        s.byCategory.slice(0, 3).forEach((c, i) => {
            text(ctx, c.name, X, y, { size: 36, weight: 500, color: t.text })
            text(ctx, `${c.pct}%`, W - X, y, { size: 36, weight: 700, color: t.text, align: 'right' })
            y += 64
            roundRect(ctx, X, y, CW, 22, 11)
            ctx.fillStyle = t.surface
            ctx.fill()
            if (c.pct > 0) {
                roundRect(ctx, X, y, Math.max(22, CW * c.pct / 100), 22, 11)
                ctx.fillStyle = i === 0 ? t.accent : t.muted
                ctx.fill()
            }
            y += 72
        })
        return y
    })
    frame(p, '花費')
}

// ── 小結（大字報型）：60 字內 ──

function summary(p: Page) {
    const { ctx, h, d, t } = p
    fill(p)
    const body = clipSentences(d.text?.summary || '', 60)
    const opt = { size: 46, weight: 600, lh: 1.5, maxLines: 5, color: t.text }
    const bh = lineCount(ctx, body, opt) * 69
    const y0 = Math.max(BODY_TOP + 140, (h - bh) / 2 - 40)
    text(ctx, '「', X - 10, y0 - 150, { size: 140, weight: 900, color: t.accent })
    const y = text(ctx, body, X, y0, opt)
    if (d.text?.title) text(ctx, `— ${clipChars(d.text.title, 16)}`, X, y + 36, { size: 30, weight: 500, color: t.muted, maxLines: 1 })
    frame(p, '這趟的小結')
}

// ── 旅伴獎項（清單型）：最多 3 個，只放獎項名稱 ──

function awards(p: Page) {
    const { d, t } = p
    fill(p)
    const list = d.text?.awards || []
    centered(p, (ctx, y) => {
        y = text(ctx, list.length > 1 ? '這趟的 MVP' : '這趟的獎項', X, y, { size: 52, weight: 700, color: t.text }) + 60
        list.slice(0, 3).forEach(a => {
            text(ctx, clipChars(a.name, 8), X, y, { size: 28, weight: 500, color: t.muted })
            const award = clipChars(a.award, 12)
            ctx.font = font(56, 900)
            const w = Math.min(CW, ctx.measureText(award).width)
            // 螢光筆標記（強調色只用在這裡）
            ctx.fillStyle = t.accent
            ctx.globalAlpha = 0.22
            ctx.fillRect(X - 6, y + 46 + 38, w + 12, 28)
            ctx.globalAlpha = 1
            text(ctx, award, X, y + 46, { size: 56, weight: 900, color: t.text, maxLines: 1, tracking: -1 })
            y += 180
        })
        return y - 30
    })
    frame(p, '旅伴獎項')
}

// ── 語錄（大字報型）：一人一張，60 字內 ──

function quote(p: Page, uid: string) {
    const { ctx, h, d, t } = p
    fill(p)
    const q = visibleQuotes(d.recap, d).find(x => x.uid === uid)
    if (!q) { frame(p, '語錄'); return }
    const body = clipChars(q.text, 60)
    const opt = { size: 50, weight: 700, lh: 1.45, maxLines: 5, color: t.text, tracking: -1 }
    const bh = lineCount(ctx, body, opt) * 73
    const y0 = Math.max(BODY_TOP + 140, (h - bh) / 2 - 40)
    text(ctx, '「', X - 10, y0 - 150, { size: 140, weight: 900, color: t.accent })
    const y = text(ctx, body, X, y0, opt)
    text(ctx, `— ${q.name}・${shortDate(q.date)}`, X, y + 36, { size: 32, weight: 500, color: t.muted, maxLines: 1 })
    frame(p, '語錄')
}

// ── 最後一張：QR Code，掃了打開 Easy Trip ──

function end(p: Page) {
    const { ctx, h, d, t } = p
    fill(p)
    const box = p.size === 'story' ? 640 : 540, x = (W - box) / 2
    let y = (h - box - 330) / 2 + 20
    y = text(ctx, '下一趟，換你出發', W / 2, y, { size: 76, weight: 900, color: t.text, align: 'center', maxLines: 1, tracking: -1 }) + 6
    y = text(ctx, '這趟用 Easy Trip 排的', W / 2, y, { size: 38, weight: 500, color: t.body, align: 'center', maxLines: 1 }) + 48
    // 底一定是白的，深色版型也掃得到
    roundRect(ctx, x, y, box, box, 40)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    if (d.qr) {
        drawQr(ctx, d.qr, x, y, box, '#1A1D20')
        text(ctx, d.qr.host, W / 2, y + box + 28, { size: 30, weight: 500, color: t.muted, align: 'center', maxLines: 1 })
    }
    frame(p, '下一趟')
}

/**
 * 畫一張圖卡。page／total 是這張在要分享的那一疊裡的位置（頁碼、最後一頁不放滑動提示）；
 * scale 給預覽縮圖用。
 */
export function renderCard(spec: CardSpec, size: CardSize, d: CardData, o: { theme: CardTheme; page: number; total: number; scale?: number }): HTMLCanvasElement {
    const { h } = CARD_SIZES[size]
    const scale = o.scale ?? 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(h * scale)
    const ctx = canvas.getContext('2d')!
    ctx.scale(scale, scale)
    const p: Page = { ctx, h, size, d, t: o.theme, page: o.page, total: o.total }
    switch (spec.kind) {
        case 'cover': cover(p); break
        case 'stats': stats(p); break
        case 'day': day(p, spec.day ?? 0); break
        case 'ratings': ratings(p); break
        case 'spend': spend(p); break
        case 'summary': summary(p); break
        case 'awards': awards(p); break
        case 'quote': quote(p, spec.uid || ''); break
        case 'end': end(p); break
    }
    return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('圖卡產生失敗'))), 'image/png'))
}

/** 載入圖卡要用的照片；載不到（例如雲端照片沒設 CORS）回傳 null */
export async function loadImage(url: string, timeoutMs = 15_000): Promise<HTMLImageElement | null> {
    const first = await loadOnce(url, timeoutMs)
    if (first || !/^https?:/.test(url)) return first
    // 頁面上先看過這張照片的話，瀏覽器可能拿快取裡「沒有跨網域許可」的那份來用而失敗，重新抓一次
    try {
        const res = await fetch(url, { mode: 'cors', cache: 'reload', signal: AbortSignal.timeout(timeoutMs) })
        if (!res.ok) return null
        const local = URL.createObjectURL(await res.blob())
        const im = await loadOnce(local, timeoutMs)
        URL.revokeObjectURL(local)
        return im
    } catch {
        return null
    }
}

function loadOnce(url: string, timeoutMs: number): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
        const im = new Image()
        if (!url.startsWith('data:')) im.crossOrigin = 'anonymous'
        const timer = setTimeout(() => resolve(null), timeoutMs)
        im.onload = () => { clearTimeout(timer); resolve(im) }
        im.onerror = () => { clearTimeout(timer); resolve(null) }
        im.src = url
    })
}
