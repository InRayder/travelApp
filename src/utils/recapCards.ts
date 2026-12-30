/**
 * 回顧圖卡：有哪幾張、版型配色、文字怎麼換行、路線怎麼縮進一個框（不碰 canvas，方便測試）。
 *
 * 設計規範（IG）：4:5（1080×1350）為主；左右留 80px、上下留 100px；封面標題放在中間 1012×1012 的正方形裡
 * （個人頁格狀預覽會裁成 3:4 或 1:1）；一頁一個重點、最多 3 個資訊區塊、內頁 60 字內；
 * 內文靠左；最後一頁以外右邊緣放半個圓形提示往左滑，右上角放頁碼。
 * 實際畫圖在 components/recap/recapCardDraw.ts。
 */
import type { Recap } from './recap'
import type { RecapText } from '../services/recapAi'

export type CardKind = 'cover' | 'stats' | 'day' | 'ratings' | 'spend' | 'summary' | 'awards' | 'quote' | 'end'

export interface CardSpec {
    id: string
    kind: CardKind
    label: string
    /** kind === 'day' 時是第幾天（從 0 開始） */
    day?: number
    /** kind === 'quote' 時是誰的語錄 */
    uid?: string
}

/** 4:5 是 IG 動態最大的比例（預設）；9:16 給限動 */
export const CARD_SIZES = {
    post: { w: 1080, h: 1350, label: 'IG 貼文 4:5' },
    story: { w: 1080, h: 1920, label: 'IG 限動 9:16' },
} as const
export type CardSize = keyof typeof CARD_SIZES

/**
 * 圖卡版型（60-30-10 配色）：bg 是 60% 主色、surface/line 是 30% 輔助色、accent 只用在關鍵數字和滑動提示（10%）。
 * 文字顏色對 bg 的對比度都要 4.5:1 以上（recapCards.test.ts 會檢查）。
 */
export interface CardTheme {
    id: 'collage' | 'railway' | 'notebook' | 'night' | 'breeze'
    /** 整張用畫的、影片會動的風格（components/recap/styles） */
    art?: 'collage' | 'railway'
    name: string
    desc: string
    bg: string
    surface: string
    line: string
    text: string
    body: string
    muted: string
    accent: string
    onAccent: string
    /** 照片怎麼擺：framed 圓角相框、split 上半部滿版、bleed 整張滿版加漸層 */
    photo: 'framed' | 'split' | 'bleed'
    /** 圖卡地圖用的 OpenFreeMap 樣式（深色版型配深色地圖） */
    map: 'positron' | 'dark'
}

export const CARD_THEMES: CardTheme[] = [
    {
        id: 'collage', art: 'collage', name: '桌上拼貼', desc: '照片、紙膠帶、貼紙和手寫字，影片會一件件貼上去',
        bg: '#24645B', surface: '#FBFCFB', line: '#F8DC6A', text: '#FFFFFF', body: '#FFFFFF', muted: '#FFFFFF', accent: '#F8DC6A', onAccent: '#26313A',
        photo: 'framed', map: 'positron',
    },
    {
        id: 'railway', art: 'railway', name: '一條鐵路', desc: '一天一站的旅行海報，左右接成一條路線',
        bg: '#FBF2DF', surface: '#5590A3', line: '#73996A', text: '#1E313B', body: '#1E313B', muted: '#3F535B', accent: '#B5362A', onAccent: '#FFFFFF',
        photo: 'framed', map: 'positron',
    },
    {
        id: 'notebook', name: '手帳米白', desc: '米白紙感、圓角相框，像旅行手帳',
        bg: '#F4F1EA', surface: '#E9E3D5', line: '#DCD3C0', text: '#2B2925', body: '#47423B', muted: '#68625A', accent: '#B8430F', onAccent: '#FFF8F0',
        photo: 'framed', map: 'positron',
    },
    {
        id: 'night', name: '夜色極簡', desc: '深色底、照片在上半部，夜景和美食很顯色',
        bg: '#1A1D20', surface: '#25292E', line: '#343A40', text: '#F2EFE8', body: '#D6D2CA', muted: '#A7A39C', accent: '#F3C64B', onAccent: '#1A1D20',
        photo: 'split', map: 'dark',
    },
    {
        id: 'breeze', name: '海風雜誌', desc: '照片滿版加漸層，像旅遊雜誌',
        bg: '#EEF2F5', surface: '#DEE6ED', line: '#CBD6E0', text: '#14212E', body: '#31445A', muted: '#53687E', accent: '#0B63B5', onAccent: '#F4F8FB',
        photo: 'bleed', map: 'positron',
    },
]
export type CardThemeId = CardTheme['id']
export const themeOf = (id: string | null | undefined): CardTheme => CARD_THEMES.find(t => t.id === id) || CARD_THEMES[0]

/** WCAG 對比度 */
export function contrastRatio(a: string, b: string): number {
    const lum = (hex: string) => {
        const n = parseInt(hex.replace('#', ''), 16)
        const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
            const c = v / 255
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
    }
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
}

/** 超過 n 個字就截斷加「…」（中文一個字算一個） */
export function clipChars(s: string, n: number): string {
    const arr = Array.from(String(s || '').trim())
    return arr.length <= n ? arr.join('') : arr.slice(0, Math.max(1, n - 1)).join('') + '…'
}

/** 小結這種長文：取完整的句子，總長不超過 n 個字（一句都放不下就截斷） */
export function clipSentences(s: string, n: number): string {
    const sentences = String(s || '').trim().match(/[^。！？!?]+[。！？!?]*/gu) || []
    let out = ''
    for (const sen of sentences) {
        if (Array.from(out + sen).length > n) break
        out += sen
    }
    return out || clipChars(s, n)
}

/** 這趟可以做哪幾張圖卡（依順序）。一頁一個重點：小結和獎項分開，語錄一人一張 */
export function availableCards(recap: Recap, text: RecapText | null, opts: { myUid?: string; showOthers?: boolean; qr?: boolean } = {}): CardSpec[] {
    if (recap.empty) return []
    const out: CardSpec[] = [
        { id: 'cover', kind: 'cover', label: '封面' },
        { id: 'stats', kind: 'stats', label: '數字與路線' },
    ]
    recap.days.forEach(d => {
        if (d.stops.length || d.entries.length || d.photos.length) out.push({ id: `day-${d.index}`, kind: 'day', label: `Day ${d.index + 1}`, day: d.index })
    })
    if (recap.favorites.length) out.push({ id: 'ratings', kind: 'ratings', label: '愛店與雷點' })
    if (recap.spend.count) out.push({ id: 'spend', kind: 'spend', label: '花了多少' })
    if (text?.summary) out.push({ id: 'summary', kind: 'summary', label: '小結' })
    if (text?.awards.length) out.push({ id: 'awards', kind: 'awards', label: '旅伴獎項' })
    visibleQuotes(recap, opts).forEach(q => out.push({ id: `quote-${q.uid}`, kind: 'quote', label: `語錄・${q.name}`, uid: q.uid }))
    if (opts.qr) out.push({ id: 'end', kind: 'end', label: 'QR Code' })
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
