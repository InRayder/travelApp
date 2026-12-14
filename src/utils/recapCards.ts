/**
 * 回顧圖卡：有哪幾張、文字怎麼換行、路線怎麼縮進一個框（不碰 canvas，方便測試）。
 * 實際畫圖在 components/recap/recapCardDraw.ts。
 */
import type { Recap } from './recap'
import type { RecapText } from '../services/recapAi'

export type CardKind = 'cover' | 'stats' | 'day' | 'ratings' | 'spend' | 'story' | 'quotes'

export interface CardSpec {
    id: string
    kind: CardKind
    label: string
    /** kind === 'day' 時是第幾天（從 0 開始） */
    day?: number
}

export const CARD_SIZES = {
    story: { w: 1080, h: 1920, label: 'IG 限動（直式 9:16）' },
    post: { w: 1080, h: 1350, label: 'IG 貼文（4:5）' },
} as const
export type CardSize = keyof typeof CARD_SIZES

/** 這趟可以做哪幾張圖卡（依順序） */
export function availableCards(recap: Recap, text: RecapText | null, opts: { myUid?: string; showOthers?: boolean } = {}): CardSpec[] {
    if (recap.empty) return []
    const out: CardSpec[] = [
        { id: 'cover', kind: 'cover', label: '封面' },
        { id: 'stats', kind: 'stats', label: '數字與路線' },
    ]
    recap.days.forEach(d => {
        if (d.stops.length || d.entries.length || d.photos.length) out.push({ id: `day-${d.index}`, kind: 'day', label: `Day ${d.index + 1}`, day: d.index })
    })
    if (recap.favorites.length || recap.letdowns.length) out.push({ id: 'ratings', kind: 'ratings', label: '愛店與雷點' })
    if (recap.spend.count) out.push({ id: 'spend', kind: 'spend', label: '花了多少' })
    if (text && (text.summary || text.awards.length)) out.push({ id: 'story', kind: 'story', label: text.awards.length ? '小結與獎項' : '小結' })
    if (visibleQuotes(recap, opts).length) out.push({ id: 'quotes', kind: 'quotes', label: '語錄' })
    return out
}

/** 隱私預設：語錄只放自己的，勾了「也放旅伴的話」才放別人的 */
export function visibleQuotes(recap: Recap, opts: { myUid?: string; showOthers?: boolean }) {
    return opts.showOthers ? recap.quotes : recap.quotes.filter(q => q.uid === opts.myUid)
}

/**
 * 依寬度換行（中文一個字一個字算，英文單字盡量不拆開），超過 maxLines 用「…」收尾。
 * measure 傳 ctx.measureText(s).width。
 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number, maxLines = Infinity): string[] {
    const lines: string[] = []
    for (const para of String(text || '').split('\n')) {
        // 英數字連在一起當一個單位，其他字一個一個
        const tokens = para.match(/[A-Za-z0-9.,'’\-]+\s*|\s+|./gu) || []
        let line = ''
        for (const tok of tokens) {
            const next = line + tok
            // 標點不放在行首：寬度超過一點也接在上一行後面
            if (measure(next.trimEnd()) <= maxWidth || !line || NO_LINE_START.test(tok)) {
                line = next
                continue
            }
            lines.push(line.trimEnd())
            line = tok.trimStart()
            // 單一個單位就超過寬度：硬切
            while (measure(line.trimEnd()) > maxWidth && line.trimEnd().length > 1) {
                line = line.trimEnd()
                let cut = line.length - 1
                while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut--
                lines.push(line.slice(0, cut))
                line = line.slice(cut)
            }
        }
        lines.push(line.trimEnd())
    }
    if (lines.length <= maxLines) return lines
    const kept = lines.slice(0, maxLines)
    let last = kept[maxLines - 1]
    while (last && measure(last + '…') > maxWidth) last = last.slice(0, -1)
    kept[maxLines - 1] = last + '…'
    return kept
}

const NO_LINE_START = /^[，。、！？；：」』）》〉…,.!?;:)\]]$/

export interface Pt { x: number; y: number }

/**
 * 把每天的座標縮進一個框，保持長寬比、置中（簡化路線圖，不用地圖圖磚）。
 * 回傳每天一條線（沒有座標的天是空陣列）。
 */
export function projectRoutes(days: Array<Array<{ lat?: number; lng?: number }>>, box: { x: number; y: number; w: number; h: number }, pad = 0): Pt[][] {
    const all = days.flat().filter(p => p.lat != null && p.lng != null) as Array<{ lat: number; lng: number }>
    if (!all.length) return days.map(() => [])
    const midLat = all.reduce((s, p) => s + p.lat, 0) / all.length
    const kx = Math.cos((midLat * Math.PI) / 180)
    const xs = all.map(p => p.lng * kx)
    const ys = all.map(p => -p.lat)
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
    const spanX = Math.max(maxX - minX, 1e-6), spanY = Math.max(maxY - minY, 1e-6)
    const w = box.w - pad * 2, h = box.h - pad * 2
    const s = Math.min(w / spanX, h / spanY)
    const ox = box.x + pad + (w - spanX * s) / 2
    const oy = box.y + pad + (h - spanY * s) / 2
    return days.map(d => d
        .filter(p => p.lat != null && p.lng != null)
        .map(p => ({ x: ox + (p.lng! * kx - minX) * s, y: oy + (-p.lat! - minY) * s })))
}

/** 分享出去的檔名：easytrip-01-cover.png（只用英數字，有些瀏覽器下載中文檔名會變成「download」） */
export function cardFileName(index: number, spec: CardSpec): string {
    return `easytrip-${String(index + 1).padStart(2, '0')}-${spec.id}.png`
}
