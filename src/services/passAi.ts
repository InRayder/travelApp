/**
 * 票券試算用的 AI：找周遊券候選、補交通票價（都搭配 Google 搜尋，各 1 次 AI）。
 * 結果只放在記憶體給提問的人看；要留下來的由使用者核對後自己存（Google 搜尋的條款不允許自動存或自動分享）。
 */
import { reactive } from 'vue'
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { PassLeg } from '../utils/passCalc'
import { pagesFor, type SourcePage } from '../utils/aiSources'
import { groundings } from './grounding'
import type { Grounding } from '../../shared/grounding'

export interface PassCandidate {
    name: string
    price: number
    currency: string
    days: number
    flexible: boolean
    covers: string
    conditions: string
    /** 官網；AI 寫的網址常打不開，所以留空，使用者核對時自己貼 */
    source: string
    /** 這次真的讀過、對得上的網頁；只給核對用，不會存 */
    pages: SourcePage[]
    coverKeys: string[]
}

export interface FareGuess { key: string; fare: number; note: string }

/** 上網查好幾張票券常常要一分多鐘；伺服器上限是 140 秒（api/_lib/aiHandler.js） */
const PASS_TIMEOUT_MS = 130_000

/** 這次查到的候選：關掉體檢會繼續查，再打開還在；換行程或重新整理就沒了 */
export const passSearch = reactive<{ tripId: string; candidates: PassCandidate[] | null; loadingId: string | null; error: string }>({ tripId: '', candidates: null, loadingId: null, error: '' })

export interface PassAiCtx {
    config?: AiCallConfig
    place: string
    /** 每一天的日期 YYYY-MM-DD */
    dates: string[]
    people: number
    currency: string
    signal?: AbortSignal
}

const PASS_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        passes: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: '票券名稱，中文加原文' },
                    price: { type: Type.NUMBER, description: '成人一張的現行售價' },
                    currency: { type: Type.STRING, description: '售價幣別代碼，例如 JPY' },
                    days: { type: Type.INTEGER, description: '可以用幾天；24 小時券填 1' },
                    flexible: { type: Type.BOOLEAN, description: '期間內任選幾天用填 true，要連續使用填 false' },
                    covers: { type: Type.STRING, description: '能搭哪些業者、路線、車種，也寫明不能搭的，80 字以內' },
                    conditions: { type: Type.STRING, description: '購買資格、要不要先買或劃位、劃位次數限制，80 字以內' },
                    official: { type: Type.STRING, description: '營運業者官網上這張票券的頁面網址（https，有繁體中文頁就用中文頁）；搜尋結果沒出現就空字串，不要編造，也不要填部落格或代購網站' },
                    source: { type: Type.STRING, description: '實際看到票價的網頁網址（https）；沒有就空字串，不要編造' },
                    legs: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: '這張票券能搭的交通段編號' },
                },
                required: ['name', 'price', 'currency', 'days', 'flexible', 'covers', 'conditions', 'official', 'source', 'legs'],
            },
        },
    },
    required: ['passes'],
}

const FARE_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        fares: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    leg: { type: Type.INTEGER, description: '交通段編號' },
                    fare: { type: Type.NUMBER, description: '成人單程一人的票價（含特急費）；查不到填 0' },
                    note: { type: Type.STRING, description: '怎麼算的，例如「乘車券 1510＋自由席特急 600」，30 字以內' },
                },
                required: ['leg', 'fare', 'note'],
            },
        },
    },
    required: ['fares'],
}

const line = (l: PassLeg, i: number, dates: string[], currency: string) =>
    `${i}. ${dates[l.dayIndex] || `第 ${l.dayIndex + 1} 天`}：${l.route}${l.label ? `（${l.label}）` : ''}${l.fare ? `，單買 ${Math.round(l.fare)} ${currency}` : ''}`

const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

export async function findPasses(legs: PassLeg[], ctx: PassAiCtx): Promise<PassCandidate[]> {
    const prompt = [
        `你是當地交通票券專家。幫從台灣去「${ctx.place}」短期觀光的 ${ctx.people} 位旅客，用 Google 搜尋找適合這趟的交通票券（鐵路周遊券、地鐵或公車一日券等）。`,
        '這趟的交通段：',
        ...legs.map((l, i) => line(l, i, ctx.dates, ctx.currency)),
        '',
        `請找最多 4 張、最常用的，在 ${ctx.dates[0] || '出發日'} 買得到、能搭到上面任何一段的票券。票價用那時候的現行售價，已經停售或改版的不要列。`,
        'legs 只填確定能搭的編號，仔細看業者與不能搭的路線（例如有些 JR 周遊券不能搭新幹線、不同公司的地鐵和私鐵）。',
        '先看官網，查到票價和範圍就好，搜尋最多 4 次，不用反覆比對。',
        '要不要買由程式計算，你不用判斷划不划算。',
        '只根據查到的資料回答，不確定票價的就不要列。每張票券都要找到官網的票券頁填在 official，讓旅客自己核對還有沒有賣、還能去哪裡。official 和 source 只能填搜尋結果裡真的出現過的網址。全部用台灣繁體中文。',
    ].join('\n')
    const raw = await generateJson<unknown>({ config: ctx.config, prompt, schema: PASS_SCHEMA, useSearch: true, feature: 'pass-find', signal: ctx.signal, quick: true, timeoutMs: PASS_TIMEOUT_MS })
    return parsePasses(raw, legs, ctx.currency, groundings['pass-find'] || null)
}

export function parsePasses(raw: any, legs: PassLeg[], currency: string, grounding: Grounding | null): PassCandidate[] {
    const out: PassCandidate[] = []
    for (const p of Array.isArray(raw?.passes) ? raw.passes : []) {
        const name = text(p?.name, 60)
        const price = Number(p?.price)
        if (!name || !(price > 0) || out.some(o => o.name === name)) continue
        const cur = text(p.currency, 3).toUpperCase()
        out.push({
            name,
            price,
            currency: /^[A-Z]{3}$/.test(cur) ? cur : currency,
            days: Math.min(60, Math.max(1, Math.round(Number(p.days) || 1))),
            flexible: p.flexible === true,
            covers: text(p.covers, 160),
            conditions: text(p.conditions, 160),
            source: '',
            pages: pagesFor([p.official, p.source], grounding),
            coverKeys: [...new Set((Array.isArray(p.legs) ? p.legs : []).map((i: unknown) => legs[Number(i)]?.key).filter(Boolean))] as string[],
        })
        if (out.length >= 5) break
    }
    return out
}

export async function guessFares(legs: PassLeg[], ctx: PassAiCtx): Promise<FareGuess[]> {
    const prompt = [
        `你是「${ctx.place}」的當地交通專家。請用 Google 搜尋查下面每一段交通的成人單程票價（一人），幣別 ${ctx.currency}。`,
        ...legs.map((l, i) => line({ ...l, fare: 0 }, i, ctx.dates, ctx.currency)),
        '',
        '搭特急或新幹線要含特急費。查不到或看不出起訖站的填 0，不要猜。全部用台灣繁體中文。',
    ].join('\n')
    const raw = await generateJson<unknown>({ config: ctx.config, prompt, schema: FARE_SCHEMA, useSearch: true, feature: 'pass-fares', signal: ctx.signal, quick: true, timeoutMs: PASS_TIMEOUT_MS })
    return parseFares(raw, legs)
}

export function parseFares(raw: any, legs: PassLeg[]): FareGuess[] {
    const out = new Map<string, FareGuess>()
    for (const f of Array.isArray(raw?.fares) ? raw.fares : []) {
        const leg = legs[Number(f?.leg)]
        const fare = Math.round(Number(f?.fare))
        if (leg && fare > 0) out.set(leg.key, { key: leg.key, fare, note: text(f.note, 60) })
    }
    return [...out.values()]
}
