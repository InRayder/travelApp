/**
 * 分享進 App：從其他 App 分享網站、IG、YouTube 連結、文字或圖片進來，
 * 先猜要放哪裡（攻略、行程、購物清單、記帳、翻譯），使用者可以改選。
 *
 * - Android／電腦 Chrome 安裝成 App 後，分享選單會出現 Easy Trip（manifest share_target）。
 *   有圖片時走 POST，由 public/share-sw.js 把內容暫存在 Cache Storage「share-inbox」，再導到 /share。
 * - 舊版安裝或只有文字時走 GET：/?title=&text=&url= → 路由導到 /share。
 * - iPhone 不支援分享到網頁 App，可在 /share 直接貼上連結或選圖片。
 */
import { Type, generateJson, generateJsonFromImage, dataUrlToAiImage, type AiCallConfig, type Schema } from './geminiClient'
import type { Guide } from '../stores/types'
import { orderFileKind } from './orderFile'

export const SHARE_CACHE = 'share-inbox'
export const SHOPPING_CATEGORY = '購物清單'

export interface SharedContent {
    title: string
    text: string
    url: string
    /** 縮過的圖片 data URL */
    image: string
    /** 伺服器讀到的網頁標題、說明（連結預覽） */
    pageTitle?: string
    pageDescription?: string
    /** 分享進來的 PDF、行事曆檔：交給「匯入訂單」 */
    file?: File
}

export type ShareKind = 'guide' | 'itinerary' | 'shopping' | 'expense' | 'menu'

export const SHARE_KINDS: Record<ShareKind, { label: string; icon: string; desc: string; needsImage?: boolean }> = {
    guide: { label: '加到攻略', icon: 'fa-solid fa-book-open', desc: '放進攻略的「想去」，之後再排' },
    itinerary: { label: '加入行程', icon: 'fa-solid fa-calendar-plus', desc: '存成攻略，並選一天排進行程' },
    shopping: { label: '購物清單', icon: 'fa-solid fa-bag-shopping', desc: '把商品加到清單的「購物清單」' },
    expense: { label: '記一筆', icon: 'fa-solid fa-receipt', desc: '收據截圖：AI 讀金額後記帳', needsImage: true },
    menu: { label: '翻譯', icon: 'fa-solid fa-language', desc: '菜單、看板、商品說明翻成中文', needsImage: true }
}

export interface ShoppingItem {
    name: string
    price?: number
    currency?: string
    shop?: string
    note?: string
}

export interface ShareGuess {
    kind: ShareKind
    reason: string
    /** 攻略／行程用 */
    place: { title: string; location: string; desc: string; tags: string[]; highlights: string[]; tips: string }
    /** 購物清單用 */
    shopping: ShoppingItem[]
    /** 是不是 AI 判斷的（false = 本機猜的） */
    byAi: boolean
}

const has = (s: string, re: RegExp) => re.test(s)

export function mediaTypeOf(url: string): Guide['media_type'] {
    if (/instagram\.com|instagr\.am/i.test(url)) return 'instagram'
    if (/youtube\.com|youtu\.be/i.test(url)) return 'youtube'
    return 'web'
}

/** 從分享文字裡抓第一個網址（很多 App 把網址塞在 text 裡） */
export function extractUrl(c: Pick<SharedContent, 'url' | 'text' | 'title'>): string {
    if (c.url) return c.url.trim()
    const m = `${c.title} ${c.text}`.match(/https?:\/\/[^\s"'<>，。]+/)
    return m ? m[0] : ''
}

const SHOP_URL = /amazon\.|rakuten\.|shopee\.|momoshop|pchome|yahoo\.co\.jp\/(shopping|store)|shopping\.yahoo|zozo\.jp|uniqlo\.com|muji\.com|donki|matsukiyo|aliexpress|taobao|item\.|\/products?\/|\/item\/|\/dp\//i
const SHOP_WORD = /必買|伴手禮|戰利品|藥妝|代購|價格|售價|含稅|折扣|優惠價|免稅|¥\s?\d|円|商品|開箱|好物|限定版|購物清單/
const MENU_WORD = /菜單|menu|メニュー/i
const RECEIPT_WORD = /收據|發票|領収書|レシート|receipt/i

/** 本機把「A、B、C」或一行一項拆成商品（最多 15 項）；拆不出兩項以上就回傳空陣列 */
export function splitShoppingText(text: string): ShoppingItem[] {
    const parts = text.replace(/https?:\/\/\S+/g, ' ')
        .split(/[、，,\n；;／/]|\s[・•\-]\s?/)
        .map(s => s.replace(/^[\s\d.)）、・•\-#]+/, '').trim())
        .filter(s => s.length >= 2 && s.length <= 30)
    return parts.length >= 2 ? parts.slice(0, 15).map(name => ({ name })) : []
}

/** 沒有 AI 時的本機猜測：網址與關鍵字 */
export function guessShareLocal(c: SharedContent): ShareGuess {
    const url = extractUrl(c)
    const all = `${c.title}\n${c.text}\n${c.pageTitle || ''}\n${c.pageDescription || ''}\n${url}`
    let kind: ShareKind = 'guide'
    let reason = '看起來是想去的地方'
    if (has(url, SHOP_URL) || has(all, SHOP_WORD)) { kind = 'shopping'; reason = '看起來是商品或購物資訊' }
    else if (c.image && has(all, RECEIPT_WORD)) { kind = 'expense'; reason = '看起來是收據' }
    else if (c.image && has(all, MENU_WORD)) { kind = 'menu'; reason = '看起來是菜單' }
    else if (/maps\.app\.goo\.gl|google\.[a-z.]+\/maps|goo\.gl\/maps|tabelog|klook|kkday/i.test(url)) { kind = 'guide'; reason = '是地點或店家的連結' }
    const firstLine = (c.title || c.text.replace(/https?:\/\/\S+/g, '').trim().split('\n')[0] || c.pageTitle || '').replace(/https?:\/\/\S+/g, '').trim().slice(0, 40)
    return {
        kind,
        reason,
        place: { title: firstLine, location: '', desc: '', tags: [], highlights: [], tips: '' },
        shopping: kind !== 'shopping' ? [] : (splitShoppingText(c.text).length ? splitShoppingText(c.text) : firstLine ? [{ name: firstLine }] : []),
        byAi: false
    }
}

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        kind: { type: Type.STRING, enum: ['guide', 'itinerary', 'shopping', 'expense', 'menu'] },
        reason: { type: Type.STRING, description: '為什麼這樣判斷，20 字以內，繁體中文' },
        place: {
            type: Type.OBJECT,
            properties: {
                title: { type: Type.STRING, description: '景點或店家名稱（繁體中文，可附原文）' },
                location: { type: Type.STRING, description: '城市・區域，例如「福岡・天神」' },
                desc: { type: Type.STRING, description: '50 字以內介紹' },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                tips: { type: Type.STRING }
            },
            required: ['title', 'location', 'desc']
        },
        shopping: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: '商品名稱（繁體中文，可附原文）' },
                    price: { type: Type.NUMBER },
                    currency: { type: Type.STRING, description: 'ISO 4217，例如 JPY' },
                    shop: { type: Type.STRING, description: '在哪裡買' },
                    note: { type: Type.STRING, description: '口味、尺寸、限定等，15 字以內' }
                },
                required: ['name']
            }
        }
    },
    required: ['kind', 'reason', 'place', 'shopping']
}

export function sharePrompt(c: SharedContent, ctx: { place: string }): string {
    const url = extractUrl(c)
    return [
        `使用者在準備去${ctx.place || '旅行'}，從其他 App 分享了下面的內容${c.image ? '（附一張圖片）' : ''}到旅遊 App。請判斷最適合放哪裡：`,
        '- guide：想去的景點、餐廳、店家、活動（之後再排）',
        '- itinerary：明確要排進行程的地方（例如有日期、預約、門票）',
        '- shopping：想買的商品、伴手禮、藥妝、必買清單（可能一次很多樣）',
        '- expense：收據、發票、付款明細（只有圖片時）',
        '- menu：菜單、看板、商品說明這類需要翻譯的外文圖片（只有圖片時）',
        '不論判斷哪一種，place 都要填（看得出的地點或店家），shopping 列出內容中所有商品（最多 15 項，沒有就空陣列）。',
        '店名、地點只能從下面的內容、網頁說明或圖片裡看出來；只有網址、看不出來時 place.title 留空字串，不要用網址或帳號名稱亂猜。',
        '',
        `標題：${c.title || '（無）'}`,
        `網址：${url || '（無）'}`,
        `內容：${(c.text || '（無）').slice(0, 2000)}`,
        ...(c.pageTitle || c.pageDescription ? [`網頁標題：${c.pageTitle || '（無）'}`, `網頁說明：${(c.pageDescription || '（無）').slice(0, 1000)}`] : [])
    ].join('\n')
}

export function normalizeGuess(raw: any, c: SharedContent): ShareGuess {
    const local = guessShareLocal(c)
    let kind = (Object.keys(SHARE_KINDS) as ShareKind[]).includes(raw?.kind) ? raw.kind as ShareKind : local.kind
    if (SHARE_KINDS[kind].needsImage && !c.image) kind = local.kind
    const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
    const arr = (v: unknown) => (Array.isArray(v) ? v.map(x => str(x, 40)).filter(Boolean).slice(0, 5) : [])
    const p = raw?.place || {}
    const shopping: ShoppingItem[] = (Array.isArray(raw?.shopping) ? raw.shopping : [])
        .map((s: any) => ({
            name: str(s?.name, 60),
            price: Number(s?.price) > 0 ? Number(s.price) : undefined,
            currency: s?.currency ? str(s.currency, 3).toUpperCase() : undefined,
            shop: str(s?.shop, 30) || undefined,
            note: str(s?.note, 30) || undefined
        }))
        .filter((s: ShoppingItem) => s.name)
        .slice(0, 15)
    return {
        kind,
        reason: str(raw?.reason, 40) || local.reason,
        place: {
            title: str(p.title, 60) || local.place.title,
            location: str(p.location, 40),
            desc: str(p.desc, 200),
            tags: arr(p.tags),
            highlights: arr(p.highlights),
            tips: str(p.tips, 200)
        },
        shopping: shopping.length ? shopping : local.shopping,
        byAi: true
    }
}

/** 用 AI 判斷（1 次）；有圖片會一起看 */
export async function classifyShare(c: SharedContent, ctx: { config: AiCallConfig | null; place: string; signal?: AbortSignal }): Promise<ShareGuess> {
    const config = ctx.config ? { ...ctx.config, enableGoogleSearch: false } : ctx.config
    const prompt = sharePrompt(c, ctx)
    const raw = c.image
        ? await generateJsonFromImage<any>({ config, prompt, image: dataUrlToAiImage(c.image), schema: SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
        : await generateJson<any>({ config, prompt, schema: SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
    return normalizeGuess(raw, c)
}

/** 購物清單一項的文字：「名稱（店家・¥1,200・備註）」 */
export function shoppingText(s: ShoppingItem): string {
    const price = s.price ? `${s.currency === 'JPY' || !s.currency ? '¥' : s.currency + ' '}${s.price.toLocaleString('en-US')}` : ''
    const extra = [s.shop, price, s.note].filter(Boolean).join('・')
    return extra ? `${s.name}（${extra}）` : s.name
}

/** 依分享內容建一張攻略卡 */
export function guideFromShare(c: SharedContent, g: ShareGuess): Guide {
    const url = extractUrl(c)
    return {
        id: crypto.randomUUID(),
        color: 'from-amber-400 to-orange-500',
        icon: 'fa-solid fa-location-dot',
        desc: g.place.desc || (c.text.replace(/https?:\/\/\S+/g, '').trim() || c.pageDescription || '').slice(0, 120),
        tags: g.place.tags,
        highlights: g.place.highlights,
        tips: g.place.tips,
        original_url: url,
        thumbnail_url: '',
        media_type: mediaTypeOf(url),
        location: { name: g.place.location || g.place.title },
        user_notes: '',
        status: 'want_to_go'
    }
}

/** GET 分享（/?title=&text=&url=）的參數 */
export function sharedFromQuery(q: Record<string, unknown>): SharedContent | null {
    const s = (k: string) => (typeof q[k] === 'string' ? (q[k] as string) : '')
    if (!s('title') && !s('text') && !s('url')) return null
    return { title: s('title'), text: s('text'), url: s('url'), image: '' }
}

export const blobToDataUrl = (b: Blob) => new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
})

/** 讀出 service worker 暫存的分享內容（POST 分享），讀完就清掉 */
export async function takeShareInbox(): Promise<SharedContent | null> {
    if (typeof caches === 'undefined') return null
    const cache = await caches.open(SHARE_CACHE)
    const metaRes = await cache.match('/share-inbox/meta')
    if (!metaRes) return null
    const meta = await metaRes.json().catch(() => null) as any
    let image = '', file: File | undefined
    const fileKey = meta?.files?.[0]?.key
    if (fileKey) {
        const f = await cache.match(fileKey)
        if (f) {
            const blob = await f.blob(), info = meta.files[0]
            const given = new File([blob], String(info.name || ''), { type: String(info.type || blob.type) })
            if (orderFileKind(given) === 'image') image = await blobToDataUrl(blob)
            else file = given
        }
    }
    for (const req of await cache.keys()) await cache.delete(req)
    if (!meta) return null
    return { title: String(meta.title || ''), text: String(meta.text || ''), url: String(meta.url || ''), image, ...(file ? { file } : {}) }
}

/** 內容裡除了網址幾乎沒有字（IG、YouTube 分享常常只給網址） */
export function onlyLink(c: SharedContent): boolean {
    return !c.image && `${c.title} ${c.text}`.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, '').length < 8
}

/** 只有 IG 網址、伺服器也讀不到貼文時：AI 無從得知店名，請使用者補文字或截圖 */
export function needsMoreFromUser(c: SharedContent, loginWall: boolean): boolean {
    const url = extractUrl(c)
    return onlyLink(c) && (loginWall || (mediaTypeOf(url) === 'instagram' && !c.pageDescription))
}
