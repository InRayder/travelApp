/**
 * 用連結給朋友之前，在手機上檢查頁面裡有沒有寫進個人資料。只比對文字，圖片裡的字看不出來。
 * 找到只是提醒：名字剛好和程式裡的字一樣時會多報，由使用者看過再決定。
 */
import type { PaymentAccount } from '../stores/types'

export interface PrivateHit { kind: string; text: string }
/** 一趟行程存在手機裡的樣子，只寫這裡用得到的 */
interface StoredTrip {
    title?: string
    travelerNames?: Record<string, string>
    travelers?: string[]
    days?: { events?: { title?: string; location?: string; local?: { name?: string; addr?: string }; booking?: { code?: string } }[] }[]
}
/** 名字、代號、地點：kind 是顯示給使用者看的分類 */
export type PrivateWord = PrivateHit

const len = (s: string) => Array.from(s).length
const latin = (s: string) => /^[\x20-\x7e]+$/.test(s)

/** 從手機裡的行程挑出要找的字。太短、太常見的不找，不然到處都是 */
export function tripWords(t: StoredTrip): PrivateWord[] {
    const out: PrivateWord[] = [], add = (kind: string, v: unknown, min: number) => {
        const s = typeof v === 'string' ? v.trim() : ''
        if (len(s) >= (latin(s) ? Math.max(3, min) : min)) out.push({ kind, text: s })
    }
    for (const n of [...Object.values(t.travelerNames || {}), ...(t.travelerNames ? [] : t.travelers || [])]) if (!/^(我|自己|旅伴.*)$/.test(n)) add('旅伴名字', n, 2)
    add('行程名稱', t.title, 4)
    for (const d of t.days || []) for (const e of d?.events || []) {
        add('訂位代號', e.booking?.code, 4)
        add('行程裡的地點', e.title, 4)
        for (const p of [e.location, e.local?.name, e.local?.addr]) add('行程裡的地點', p, 5)
    }
    return out
}
export const accountWords = (u: { name?: string | null }, pays: PaymentAccount[] = []): PrivateWord[] => [
    ...(u.name && len(u.name.trim()) >= 2 ? [{ kind: '你的名字', text: u.name.trim() }] : []),
    ...pays.flatMap(p => [p.account, p.payLink].flatMap(v => v && v.trim().length >= 5 ? [{ kind: '收款帳號', text: v.trim() }] : [])),
]

const entity = (code: number) => { try { return String.fromCodePoint(code) } catch { return '' } }
/** 圖片資料和 SVG 線條都是亂數般的字，先拿掉；\uXXXX 和 &#…; 換回看得懂的字 */
function readable(html: string) {
    return html.replace(/data:[a-z]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/gi, ' ').replace(/\b(d|points|viewBox|transform)\s*=\s*(["'])[^"']*\2/g, ' ')
        .replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})/gi, (_, a, b) => entity(parseInt(a || b, 16)))
        .replace(/&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi, (_, x, d) => entity(x ? parseInt(x, 16) : Number(d)))
}
function luhn(digits: string) {
    let sum = 0
    for (let i = 0; i < digits.length; i++) {
        const n = Number(digits[digits.length - 1 - i]) * (i % 2 ? 2 : 1)
        sum += n > 9 ? n - 9 : n
    }
    return sum % 10 === 0
}
const PATTERNS: [kind: string, re: RegExp, ok?: (s: string) => boolean][] = [
    ['Email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi, s => !/@(example|test)\./i.test(s)],
    ['電話', /(?<![\d.])(?:09\d{2}[- ]?\d{3}[- ]?\d{3}|0\d{1,3}-\d{2,4}-\d{4}|\+\d{1,3}[- ]?\d{1,4}(?:[- ]?\d{3,4}){2})(?![\d.])/g],
    ['身分證字號', /(?<![A-Za-z0-9])[A-Z][1289]\d{8}(?![A-Za-z0-9])/g],
    ['卡號', /(?<![\d.])\d{4}([- ]?)\d{4}\1\d{4}\1\d{1,7}(?![\d.])/g, s => { const d = s.replace(/\D/g, ''); return d.length >= 14 && d.length <= 19 && !/^(\d)\1+$/.test(d) && luhn(d) }],
]
/** 同一種最多列幾個 */
const MOST = 8

/** 頁面裡找到的個人資料，同樣的字只列一次 */
export function findPrivate(html: string, words: PrivateWord[]): PrivateHit[] {
    const body = readable(html), out = new Map<string, PrivateHit>(), count: Record<string, number> = {}
    const add = (kind: string, text: string) => {
        if (out.has(text) || (count[kind] = (count[kind] || 0) + 1) > MOST) return
        out.set(text, { kind, text })
    }
    for (const w of words) {
        if (out.has(w.text)) continue
        let at = body.indexOf(w.text)
        // 英文字要是完整的一個字，「Ken」不會對到「token」
        const word = latin(w.text), inWord = (i: number) => word && (/\w/.test(body[i - 1] || '') || /\w/.test(body[i + w.text.length] || ''))
        while (at >= 0 && inWord(at)) at = body.indexOf(w.text, at + 1)
        if (at >= 0) add(w.kind, w.text)
    }
    for (const [kind, re, ok] of PATTERNS) for (const m of body.matchAll(re)) if (!ok || ok(m[0])) add(kind, m[0])
    return [...out.values()]
}
/** 請 Claude 拿掉的說明 */
export const removePrivateWish = (hits: PrivateHit[]) => `我要把這一頁給朋友用，請拿掉寫在程式裡的個人資料：${hits.map(h => `「${h.text}」（${h.kind}）`).join('、')}。需要行程、旅伴這些資料的地方，改用 ET.get() 讀，或讓使用者自己填。`
