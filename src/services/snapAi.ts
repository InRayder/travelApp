/**
 * AI 拍拍：拍收據自動記帳、拍菜單／看板翻譯。
 * 圖片先縮到長邊 1600px 再送出（App 提供的 AI 有大小上限，也比較快）。
 */
import { Type, generateJsonFromImage, type AiCallConfig, type AiImage, type Schema } from './geminiClient'
import type { Expense } from '../stores/types'

export interface ReceiptItem { name: string; nameZh?: string; price?: number }
export interface ReceiptResult {
    store: string
    storeZh?: string
    total: number
    currency: string
    category: string
    /** 收據上的日期，M/D 格式；看不到就是空字串 */
    date: string
    items: ReceiptItem[]
}

const RECEIPT_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        store: { type: Type.STRING, description: '店名（原文）' },
        storeZh: { type: Type.STRING, description: '店名的繁體中文說明，例如「全家便利商店」' },
        total: { type: Type.NUMBER, description: '實付總金額（含稅），只要數字' },
        currency: { type: Type.STRING, description: 'ISO 4217 幣別代碼，例如 JPY' },
        category: { type: Type.STRING, enum: ['food', 'shop', 'transport', 'stay', 'fun', 'flight'] },
        date: { type: Type.STRING, description: '收據日期 M/D（例如 1/5），看不到就空字串' },
        items: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    nameZh: { type: Type.STRING, description: '繁體中文翻譯' },
                    price: { type: Type.NUMBER },
                },
                required: ['name'],
            },
        },
    },
    required: ['store', 'total', 'currency', 'category', 'date', 'items'],
}

export async function readReceipt(image: AiImage, ctx: { config?: AiCallConfig | null; country: string; currencyHint: string; signal?: AbortSignal }): Promise<ReceiptResult> {
    const prompt = [
        `這是一張在${ctx.country}旅行時拍的收據或發票。請讀出：店名、實付總金額（含稅、扣掉折扣後實際付的錢；有「合計」「お会計」「Total」就用那個）、幣別、消費類別、日期、品項。`,
        `幣別看不出來時用 ${ctx.currencyHint}。類別：餐廳咖啡超商食物用 food、買東西用 shop、車票交通卡計程車用 transport、住宿用 stay、門票體驗用 fun。`,
        '品項最多列 15 項，每項附繁體中文翻譯。如果照片不是收據，total 填 0。',
    ].join('\n')
    const r = await generateJsonFromImage<ReceiptResult>({ config: ctx.config, prompt, image, schema: RECEIPT_SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
    return {
        store: String(r.store || '').trim(),
        storeZh: r.storeZh ? String(r.storeZh).trim() : undefined,
        total: Math.max(0, Number(r.total) || 0),
        currency: String(r.currency || ctx.currencyHint).toUpperCase().trim(),
        category: String(r.category || 'food'),
        date: String(r.date || '').trim(),
        items: Array.isArray(r.items) ? r.items.slice(0, 15) : [],
    }
}

/** 收據 → 新記帳草稿（還沒有 id，交給記帳視窗確認） */
export function receiptToExpense(r: ReceiptResult, ctx: {
    currencies: Record<string, unknown>
    baseCurrency: string
    categories: string[]
    dayKeys: string[]
    defaultDate: string
    travelers: string[]
    payer: string
}): { expense: Expense; currencyMissing: boolean } {
    const currencyMissing = !(r.currency in ctx.currencies)
    const title = r.storeZh && r.storeZh !== r.store ? `${r.storeZh}（${r.store}）` : (r.store || '收據')
    return {
        currencyMissing,
        expense: {
            id: '',
            title: title.slice(0, 60),
            amount: r.total,
            currency: currencyMissing ? ctx.baseCurrency : r.currency,
            category: ctx.categories.includes(r.category) ? r.category : 'food',
            date: ctx.dayKeys.includes(r.date) ? r.date : ctx.defaultDate,
            payer: ctx.payer,
            split: [],
            splitMethod: 'average',
            involved: [...ctx.travelers],
            customShares: {},
        },
    }
}

export interface MenuItem { original: string; zh: string; price?: string; note?: string }
export interface MenuResult { kind: string; items: MenuItem[]; summary: string; tips: string[] }

const MENU_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        kind: { type: Type.STRING, description: '這是什麼：菜單、看板、藥妝說明、告示…' },
        summary: { type: Type.STRING, description: '一兩句繁體中文說明重點' },
        items: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    original: { type: Type.STRING, description: '原文' },
                    zh: { type: Type.STRING, description: '繁體中文翻譯' },
                    price: { type: Type.STRING, description: '價格（照片上有才填）' },
                    note: { type: Type.STRING, description: '補充：是什麼料理、口味、有生食、會辣、含酒精、過敏原等' },
                },
                required: ['original', 'zh'],
            },
        },
        tips: { type: Type.ARRAY, items: { type: Type.STRING }, description: '給台灣旅客的建議，例如推薦點什麼、要注意什麼，最多 3 點' },
    },
    required: ['kind', 'summary', 'items', 'tips'],
}

export async function readMenu(image: AiImage, ctx: { config?: AiCallConfig | null; languageName: string; signal?: AbortSignal }): Promise<MenuResult> {
    const prompt = [
        `把照片裡的文字（多半是${ctx.languageName}）翻成繁體中文，給在當地旅行的台灣人看。`,
        '如果是菜單：每道菜一項，附價格與補充說明（是什麼、有沒有生食、會不會辣、份量）。如果是看板或說明：每段重要文字一項。',
        '最多 30 項。tips 給最多 3 點實用建議，例如招牌菜、點餐方式、要注意的事。',
    ].join('\n')
    const r = await generateJsonFromImage<MenuResult>({ config: ctx.config, prompt, image, schema: MENU_SCHEMA, signal: ctx.signal, timeoutMs: 45_000 })
    return {
        kind: String(r.kind || ''),
        summary: String(r.summary || ''),
        items: Array.isArray(r.items) ? r.items.slice(0, 30) : [],
        tips: Array.isArray(r.tips) ? r.tips.slice(0, 3) : [],
    }
}
