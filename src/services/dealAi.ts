/**
 * 優惠與信用卡用的 AI（都搭配 Google 搜尋，各 1 次 AI）。
 * 結果只放在記憶體給提問的人看，使用者核對後自己存（Google 搜尋的條款不允許自動存或自動分享）。
 */
import { reactive } from 'vue'
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Day, EventDiscount } from '../stores/types'
import type { MyCard } from '../utils/cards'
import { cleanCard, isoDate } from '../utils/cards'
import { cleanDiscount } from '../utils/discounts'
import { pagesFor, type SourcePage } from '../utils/aiSources'
import { groundings } from './grounding'
import type { Grounding } from '../../shared/grounding'
import { localIsoDate } from '../utils/today'

/** 跟找票券一樣要查好幾個網站 */
const TIMEOUT_MS = 130_000

export interface DealStop { id: string; dayIndex: number; title: string; location: string; date: string }
/** 核對用、不會存起來的：網頁上的原文，和這次真的讀過的網頁 */
export interface Evidence { quote?: string; pages: SourcePage[] }
export interface DealCandidate extends Evidence { stopId: string; discount: EventDiscount }
export interface CardLookup extends Evidence { card: Omit<MyCard, 'id' | 'name'> }

const quoteOf = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)
const evidence = (raw: any, grounding: Grounding | null): Evidence => {
    const quote = quoteOf(raw.quote)
    return { ...(quote ? { quote } : {}), pages: pagesFor([raw.official, raw.source], grounding) }
}
const QUOTE = { type: Type.STRING, description: '網頁上寫這件事的原文，照抄一句、不要翻譯，100 字以內，讓使用者在網頁上搜尋核對；沒看到原文就空字串，不要編造' }

/** 關掉畫面會繼續查，回來還在；換行程或重新整理就沒了 */
export const dealSearch = reactive<{ tripId: string; candidates: DealCandidate[] | null; loadingId: string | null; error: string }>({ tripId: '', candidates: null, loadingId: null, error: '' })

const KINDS = new Set(['fun', 'food', 'shop', 'transport'])
/** 會有優惠的站（住宿、航班不找），最多 30 站 */
export const dealStops = (days: Day[], dates: string[]): DealStop[] =>
    days.flatMap((d, dayIndex) => d.events.filter(e => e.id && KINDS.has(e.category))
        .map(e => ({ id: e.id!, dayIndex, title: e.title, location: e.location || '', date: dates[dayIndex] || '' }))).slice(0, 30)

const DEAL_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        deals: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    stop: { type: Type.INTEGER, description: '用在哪一站的編號' },
                    name: { type: Type.STRING, description: '優惠名稱，寫清楚折多少，例如「外國旅客 5% OFF 優惠券」，30 字以內' },
                    terms: { type: Type.STRING, description: '怎麼用、限制（要出示護照、滿多少、要先買），80 字以內' },
                    until: { type: Type.STRING, description: '優惠到哪一天 YYYY-MM-DD；沒寫就空字串' },
                    code: { type: Type.STRING, description: '網頁上真的看得到的優惠代碼；沒有就空字串，絕對不要編造' },
                    official: { type: Type.STRING, description: '店家、景點或主辦單位官網上寫這個優惠的頁面網址（https）；搜尋結果沒出現就空字串，不要編造，也不要填部落格或代購網站' },
                    source: { type: Type.STRING, description: '實際看到這個優惠的網頁網址（https）；沒有就空字串，不要編造' },
                    quote: QUOTE,
                },
                required: ['stop', 'name', 'terms', 'until', 'code', 'official', 'source', 'quote'],
            },
        },
    },
    required: ['deals'],
}

export interface DealCtx { config?: AiCallConfig; place: string; people: number }

export async function findDeals(stops: DealStop[], ctx: DealCtx): Promise<DealCandidate[]> {
    const prompt = [
        `你是旅遊優惠達人。幫從台灣去「${ctx.place}」短期觀光的 ${ctx.people} 位旅客，用 Google 搜尋找下面這些站用得到的優惠：線上預購折扣、出示護照的外國旅客優惠、免稅、套票、官方優惠券。`,
        ...stops.map((s, i) => `${i}. ${s.date || `第 ${s.dayIndex + 1} 天`}：${s.title}${s.location ? `（${s.location}）` : ''}`),
        '',
        '請找最多 8 個，挑省最多、最好用的，旅客去的那天要還有效。信用卡活動、要辦會員月費的不要列。',
        '搜尋最多 5 次，先看官網。只根據查到的資料回答，查不到就回空清單。每個優惠都盡量找到官網填在 official。official 和 source 只能填搜尋結果裡真的出現過的網址。quote 照抄網頁原文，其他全部用台灣繁體中文。',
    ].join('\n')
    const raw = await generateJson<unknown>({ config: ctx.config, prompt, schema: DEAL_SCHEMA, useSearch: true, feature: 'deal-find', quick: true, timeoutMs: TIMEOUT_MS })
    return parseDeals(raw, stops, groundings['deal-find'] || null)
}

export function parseDeals(raw: any, stops: DealStop[], grounding: Grounding | null, today = localIsoDate(new Date())): DealCandidate[] {
    const out: DealCandidate[] = []
    for (const d of Array.isArray(raw?.deals) ? raw.deals : []) {
        const stop = stops[Number(d?.stop)]
        if (!stop) continue
        const discount = cleanDiscount({ name: d.name, url: '', terms: d.terms, code: d.code, until: isoDate(d.until), checkedAt: today })
        // 去的那天已經過期的不列
        if (!discount || (discount.until && discount.until < (stop.date || today))) continue
        if (out.some(o => o.stopId === stop.id && o.discount.name === discount.name)) continue
        out.push({ stopId: stop.id, discount, ...evidence(d, grounding) })
        if (out.length >= 10) break
    }
    return out
}

const CARD_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        found: { type: Type.BOOLEAN, description: '有沒有查到這張卡目前的海外回饋' },
        rate: { type: Type.NUMBER, description: '海外一般實體消費回饋 %，例如 3；不含要指定通路的加碼' },
        bonusRate: { type: Type.NUMBER, description: '在這個目的地的指定通路，含基本回饋總共幾 %；沒有填 0' },
        fee: { type: Type.NUMBER, description: '國外交易手續費 %，查不到填 1.5' },
        cap: { type: Type.NUMBER, description: '每期回饋上限，台幣；有指定通路加碼時填「加碼部分」的上限；沒有上限填 0' },
        until: { type: Type.STRING, description: '活動到哪一天 YYYY-MM-DD；沒寫就空字串' },
        note: { type: Type.STRING, description: '哪些通路加碼、要不要登錄或切換方案，80 字以內' },
        official: { type: Type.STRING, description: '發卡銀行官網這張卡或活動的頁面網址（https）；搜尋結果沒出現就空字串，不要編造，也不要填部落格或比較網站' },
        source: { type: Type.STRING, description: '實際看到回饋的網頁網址（https）；沒有就空字串，不要編造' },
        quote: QUOTE,
    },
    required: ['found', 'rate', 'bonusRate', 'fee', 'cap', 'until', 'note', 'official', 'source', 'quote'],
}

/** 查一張卡目前的海外回饋；查不到回傳 null */
export async function lookupCard(name: string, ctx: { config?: AiCallConfig; place: string; date: string; signal?: AbortSignal }): Promise<CardLookup | null> {
    const prompt = `請用 Google 搜尋查台灣發行的信用卡「${name}」目前的海外消費回饋，持卡人 ${ctx.date || '最近'} 要去「${ctx.place || '國外'}」旅行。\n`
        + '這類資訊常寫在銀行的活動頁，搜尋時加上「' + (ctx.date.slice(0, 4) || '今年') + ' 海外回饋 活動期間 上限 登錄」等字。以發卡銀行官網為準，回饋期間要涵蓋旅行日期。只根據查到的資料回答，不要猜；查不到就把 found 設為 false。quote 照抄網頁原文，其他全部用台灣繁體中文。'
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: CARD_SCHEMA, useSearch: true, feature: 'card-lookup', signal: ctx.signal, quick: true, timeoutMs: TIMEOUT_MS })
    return parseCard(raw, groundings['card-lookup'] || null)
}

export function parseCard(raw: any, grounding: Grounding | null): CardLookup | null {
    if (!raw || raw.found === false || !(Number(raw.rate) > 0 || Number(raw.bonusRate) > 0)) return null
    const card = cleanCard({ ...raw, source: '', id: 'x', name: 'x' })
    if (!card) return null
    const { id: _id, name: _name, ...rest } = card
    return { card: rest, ...evidence(raw, grounding) }
}
