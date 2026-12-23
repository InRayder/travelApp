/**
 * AI 查末班車：從這天最後一站回住宿，最後一班電車／地鐵／公車幾點（搭配 Google 搜尋，1 次 AI）。
 * 查到的寫進 Day.lastTrain，旅途提醒會在末班前 40 分鐘提醒。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import { cleanLastTrain } from '../utils/lastTrain'
import type { LastTrain } from '../stores/types'

const SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        found: { type: Type.BOOLEAN, description: '有沒有查到可靠的末班時間' },
        time: { type: Type.STRING, description: '最後一班從上車站發車的時間 HH:MM（24 小時制，過午夜寫 00:12）' },
        line: { type: Type.STRING, description: '路線名稱，用當地常用的中文或原文，例如「地下鐵空港線」' },
        from: { type: Type.STRING, description: '上車的車站' },
        note: { type: Type.STRING, description: '要轉乘、平假日不同等補充，60 字以內，台灣繁體中文' },
        source: { type: Type.STRING, description: '實際查到這個時間的時刻表網頁網址（https，鐵道公司官網或車站時刻表優先）；沒有就空字串，不要編造' },
    },
    required: ['found', 'time', 'line', 'from', 'note', 'source'],
}

export interface LastTrainQuery {
    config?: AiCallConfig
    /** 從哪裡出發（這天最後一站的地點） */
    from: string
    /** 住宿名稱與地址 */
    to: string
    /** YYYY-MM-DD */
    date: string
    /** 城市或國家 */
    place?: string
    signal?: AbortSignal
}

/** 查不到回傳 null */
export async function findLastTrain(q: LastTrainQuery): Promise<LastTrain | null> {
    const prompt = `你是當地交通專家。請用 Google 搜尋查詢${q.place ? `在「${q.place}」` : ''}從「${q.from}」回到住宿「${q.to}」，`
        + `${q.date}（注意是平日還是假日）當天搭大眾運輸（電車、地鐵、公車）的末班車。\n`
        + '請回答最後一班「從上車站發車」的時間。要轉乘的話，回答第一段的發車時間，並在 note 說明要在哪裡轉乘。\n'
        + '只根據查到的時刻表回答，不要猜；查不到可靠資料就把 found 設為 false。\n'
        + 'source 填你實際看到這個時間的網頁網址，讓使用者可以自己點進去查證；只能填搜尋結果裡真的出現過的網址。'
    const raw = await generateJson<Record<string, unknown>>({ config: q.config, prompt, schema: SCHEMA, useSearch: true, feature: 'last-train', signal: q.signal, timeoutMs: 45_000 })
    const found = parseLastTrain(raw)
    // AI 寫的網址常打不開，不存；它真的讀過的網頁由畫面上的來源清單列出
    if (found) delete found.source
    return found
}

export function parseLastTrain(raw: Record<string, unknown> | null | undefined): LastTrain | null {
    if (!raw || raw.found === false) return null
    return cleanLastTrain(raw as Partial<LastTrain>) || null
}
