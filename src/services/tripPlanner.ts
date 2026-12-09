/**
 * AI 開新行程精靈（P1）：問 4 題 → 先排大綱（每天主題、區域、攻略卡）→ 再逐天排細節。
 *
 * 分兩段是為了：
 * - 每次輸出都短，App 提供的 AI（Vercel 60 秒、8192 tokens）也跑得完
 * - 每天可以單獨「換一個」，不用整趟重來
 * 呼叫次數 = 1（大綱）＋ 天數；換一天再多 1 次。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Event, Guide, Transport } from '../stores/types'

export type Companion = 'solo' | 'couple' | 'friends' | 'family_kids' | 'family_elder'
export type Pace = 'relaxed' | 'normal' | 'packed'

export const COMPANIONS: { id: Companion; label: string; icon: string; hint: string }[] = [
    { id: 'solo', label: '自己', icon: 'fa-solid fa-person-walking', hint: 'solo traveler' },
    { id: 'couple', label: '兩人', icon: 'fa-solid fa-heart', hint: 'a couple' },
    { id: 'friends', label: '朋友', icon: 'fa-solid fa-user-group', hint: 'a group of friends' },
    { id: 'family_kids', label: '帶小孩', icon: 'fa-solid fa-child-reaching', hint: 'a family with young children (needs stroller-friendly spots, breaks, early dinner)' },
    { id: 'family_elder', label: '帶長輩', icon: 'fa-solid fa-person-cane', hint: 'a family with elderly parents (less walking, fewer stairs, rest stops)' },
]

export const PACES: { id: Pace; label: string; desc: string; perDay: string }[] = [
    { id: 'relaxed', label: '悠閒', desc: '一天 2–3 個點，睡飽再出門', perDay: '2-3 main stops, start around 10:00, finish by 19:00' },
    { id: 'normal', label: '剛好', desc: '一天 3–4 個點', perDay: '3-4 main stops, start around 9:00' },
    { id: 'packed', label: '充實', desc: '一天 5 個點以上，早出晚歸', perDay: '5+ stops, start around 8:00, evening activities welcome' },
]

export const INTERESTS = ['美食', '購物', '自然風景', '歷史文化', '溫泉', '拍照打卡', '親子', '動漫', '咖啡廳', '夜景', '在地市場', '博物館'] as const

export interface PlannerAnswers {
    /** 給 AI 的地點描述，例如「九州（福岡、由布院）, Japan」 */
    place: string
    startDate: string
    days: number
    companion: Companion
    travelerCount: number
    pace: Pace
    interests: string[]
    /** 自由補充：已訂的住宿、一定要去的地方、不吃什麼… */
    note?: string
    /** 當地幣別代碼（費用估算用） */
    currency: string
}

export interface OutlineDay {
    theme: string
    area: string
    /** 這天預計去的重點，逐天排細節時用來避免跟別天重複 */
    spots: string[]
    stay?: string
}

export interface PlannedGuide {
    lat?: number
    lng?: number
    title: string
    desc: string
    tags: string[]
    highlights: string[]
    tips: string
    location: string
    icon: string
    day?: number
}

export interface TripOutline {
    title: string
    summary: string
    days: OutlineDay[]
    guides: PlannedGuide[]
}

export interface PlannedDay {
    events: Event[]
}

const CATEGORIES = ['fun', 'food', 'shop', 'stay', 'transport', 'flight'] as const
const TRANSPORT_TYPES = ['walk', 'public', 'express', 'ferry', 'taxi', 'drive', 'flight'] as const

const OUTLINE_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: '行程名稱，12 字以內，例如「九州冬季 5 天」' },
        summary: { type: Type.STRING, description: '整趟路線一句話說明，40 字以內' },
        days: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    theme: { type: Type.STRING, description: '這天的主題，10 字以內' },
                    area: { type: Type.STRING, description: '主要區域，例如「博多・天神」' },
                    spots: { type: Type.ARRAY, items: { type: Type.STRING }, description: '這天的重點景點或餐廳名稱' },
                    stay: { type: Type.STRING, description: '建議住宿區域' },
                },
                required: ['theme', 'area', 'spots'],
            },
        },
        guides: {
            type: Type.ARRAY,
            description: '整趟最值得去的景點／美食攻略卡',
            items: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING, description: '景點名稱（中文，可附原文）' },
                    desc: { type: Type.STRING, description: '60 字以內介紹' },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tips: { type: Type.STRING, description: '參觀小撇步，例如公休日、最佳時段' },
                    location: { type: Type.STRING, description: '地點，例如「福岡・太宰府」' },
                    icon: { type: Type.STRING, description: 'FontAwesome 6 solid icon class，例如 fa-solid fa-torii-gate' },
                    day: { type: Type.INTEGER, description: '排在第幾天（0 起算）' },
                    lat: { type: Type.NUMBER, description: '緯度（WGS84，小數 5 位）；不確定就填 0' },
                    lng: { type: Type.NUMBER, description: '經度（WGS84，小數 5 位）；不確定就填 0' },
                },
                required: ['title', 'desc', 'tags', 'highlights', 'tips', 'location', 'icon'],
            },
        },
    },
    required: ['title', 'summary', 'days', 'guides'],
}

const DAY_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        events: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    time: { type: Type.STRING, description: 'HH:MM 24 小時制' },
                    endTime: { type: Type.STRING, description: 'HH:MM' },
                    title: { type: Type.STRING, description: '景點／餐廳名稱（中文，可附原文）' },
                    location: { type: Type.STRING, description: '可在 Google 地圖搜尋到的名稱或地址' },
                    category: { type: Type.STRING, enum: [...CATEGORIES] },
                    cost: { type: Type.NUMBER, description: '每人預估花費（當地幣別），不確定填 0' },
                    notes: { type: Type.STRING, description: '一兩句重點：必吃、公休、要預約、怎麼玩' },
                    transportType: { type: Type.STRING, enum: [...TRANSPORT_TYPES], description: '從上一站到這裡的交通方式；第一站也填（從住宿出發）' },
                    transportMinutes: { type: Type.INTEGER },
                    transportNote: { type: Type.STRING, description: '例如「JR 鹿兒島本線 博多→小倉」' },
                    lat: { type: Type.NUMBER, description: '緯度（WGS84，小數 5 位）；不確定就填 0' },
                    lng: { type: Type.NUMBER, description: '經度（WGS84，小數 5 位）；不確定就填 0' },
                },
                required: ['time', 'title', 'location', 'category', 'cost', 'notes'],
            },
        },
    },
    required: ['events'],
}

const companionHint = (a: PlannerAnswers) => {
    const c = COMPANIONS.find(x => x.id === a.companion)?.hint || 'travelers'
    return `${c}, ${a.travelerCount} ${a.travelerCount > 1 ? 'people' : 'person'}`
}

const paceHint = (a: PlannerAnswers) => PACES.find(p => p.id === a.pace)?.perDay || PACES[1].perDay

function dateOf(startDate: string, index: number): string {
    const d = new Date(startDate + 'T00:00:00')
    if (Number.isNaN(d.getTime())) return ''
    d.setDate(d.getDate() + index)
    const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（週${wd}）`
}

function brief(a: PlannerAnswers): string {
    return [
        `目的地：${a.place}`,
        `日期：${dateOf(a.startDate, 0)} 起 ${a.days} 天`,
        `旅伴：${companionHint(a)}`,
        `步調：${paceHint(a)}`,
        a.interests.length ? `喜歡：${a.interests.join('、')}` : '',
        a.note?.trim() ? `補充（一定要照做）：${a.note.trim()}` : '',
    ].filter(Boolean).join('\n')
}

/** AI 給的座標：要是合理的數字，不能是 0,0；不合理就不填（之後地圖再用地點名稱查） */
export function coordsOf(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
    const a = Number(lat), b = Number(lng)
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return null
    if (Math.abs(a) < 0.01 && Math.abs(b) < 0.01) return null
    return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 }
}

const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
const strList = (v: unknown, n: number) => (Array.isArray(v) ? v.map(x => str(x, 60)).filter(Boolean).slice(0, n) : [])

export function normalizeOutline(raw: any, a: PlannerAnswers): TripOutline {
    const days: OutlineDay[] = []
    const src = Array.isArray(raw?.days) ? raw.days : []
    for (let i = 0; i < a.days; i++) {
        const d = src[i] || {}
        days.push({ theme: str(d.theme, 30) || `第 ${i + 1} 天`, area: str(d.area, 40), spots: strList(d.spots, 8), stay: str(d.stay, 40) || undefined })
    }
    const guides: PlannedGuide[] = (Array.isArray(raw?.guides) ? raw.guides : [])
        .map((g: any) => ({
            title: str(g?.title, 60),
            desc: str(g?.desc, 300),
            tags: strList(g?.tags, 5),
            highlights: strList(g?.highlights, 5),
            tips: str(g?.tips, 300),
            location: str(g?.location, 60),
            icon: /^fa-(solid|regular) fa-[a-z0-9-]+$/.test(str(g?.icon)) ? str(g.icon) : 'fa-solid fa-location-dot',
            day: Number.isInteger(g?.day) && g.day >= 0 && g.day < a.days ? g.day : undefined,
            ...(coordsOf(g?.lat, g?.lng) || {}),
        }))
        .filter((g: PlannedGuide) => g.title)
        .slice(0, 12)
    return { title: str(raw?.title, 30) || `${a.place} ${a.days} 天`, summary: str(raw?.summary, 120), days, guides }
}

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/
const fixTime = (t: unknown) => {
    const m = HHMM.exec(str(t, 5))
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

export function normalizeDay(raw: any, currency: string): PlannedDay {
    const list = (Array.isArray(raw?.events) ? raw.events : [])
        .slice(0, 12)
        .map((e: any) => ({ e, time: fixTime(e?.time), title: str(e?.title, 80) }))
        .filter((x: { time: string; title: string }) => x.time && x.title)
        .sort((x: { time: string }, y: { time: string }) => x.time.localeCompare(y.time))
    const events: Event[] = []
    for (const { e, time, title } of list) {
        const category = (CATEGORIES as readonly string[]).includes(e?.category) ? e.category : 'fun'
        const ev: Event = {
            id: crypto.randomUUID(),
            title,
            location: str(e?.location, 120) || title,
            category,
            time,
            cost: Math.max(0, Math.round(Number(e?.cost) || 0)),
            currency,
            notes: str(e?.notes, 400),
        }
        const end = fixTime(e?.endTime)
        if (end && end > time) ev.endTime = end
        const c = coordsOf(e?.lat, e?.lng)
        if (c) Object.assign(ev, c)
        const tType = e?.transportType
        if ((TRANSPORT_TYPES as readonly string[]).includes(tType) && events.length > 0) {
            const t: Transport = { type: tType }
            const mins = Math.round(Number(e?.transportMinutes) || 0)
            if (mins > 0) t.duration = Math.min(mins, 600)
            const note = str(e?.transportNote, 120)
            if (note) t.note = note
            ev.transports = [t]
        }
        events.push(ev)
    }
    return { events }
}

export interface PlannerCtx {
    config?: AiCallConfig | null
    signal?: AbortSignal
}

export async function planOutline(a: PlannerAnswers, ctx: PlannerCtx): Promise<TripOutline> {
    const prompt = [
        '你是熟悉當地的旅遊規劃師，幫台灣旅客排一趟自由行。先排「大綱」就好，不用排時間。',
        brief(a),
        '',
        `請排 ${a.days} 天（days 陣列剛好 ${a.days} 筆，第 1 天和最後 1 天考慮抵達與離開，行程輕一點）。`,
        '同一天的景點要在同一區或順路，住宿區域盡量少換。注意公休日（日期已附星期）與季節。',
        `另外挑 6 到 10 個整趟最值得去的景點或美食做成攻略卡，day 填它排在第幾天（0 起算），附上 GPS 座標（不確定填 0）。`,
        '全部用台灣繁體中文。',
    ].join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: OUTLINE_SCHEMA, signal: ctx.signal, timeoutMs: 55_000 })
    return normalizeOutline(raw, a)
}

export async function planDay(a: PlannerAnswers, outline: TripOutline, dayIndex: number, ctx: PlannerCtx & { avoid?: string[] }): Promise<PlannedDay> {
    const day = outline.days[dayIndex]
    const others = outline.days
        .map((d, i) => (i === dayIndex ? '' : `第 ${i + 1} 天 ${d.area}：${d.spots.join('、')}`))
        .filter(Boolean)
    const prompt = [
        '你是熟悉當地的旅遊規劃師，請把這一天排成有時間的行程。',
        brief(a),
        '',
        `整趟：${outline.summary}`,
        `要排的是第 ${dayIndex + 1} 天（${dateOf(a.startDate, dayIndex)}），主題「${day.theme}」，區域 ${day.area || '自行判斷'}。`,
        day.spots.length ? `大綱的重點：${day.spots.join('、')}` : '',
        day.stay ? `晚上住 ${day.stay}。` : '',
        others.length ? `其他天已經安排（不要重複）：\n${others.join('\n')}` : '',
        ctx.avoid?.length ? `使用者想換一個版本，這些這次不要再排：${ctx.avoid.join('、')}。可以換區域或換主題，但要跟別天不重複。` : '',
        dayIndex === 0 ? '第一天可能剛抵達，從中午前後開始。' : '',
        dayIndex === a.days - 1 ? '最後一天要留時間去機場或車站，行程輕一點。' : '',
        '每一站都附上 GPS 座標（lat、lng，WGS84）；確定的才填，不確定填 0。',
        '包含午餐、晚餐（category 用 food）；最後一站如果是飯店 check-in 用 stay。時間依序不重疊，留交通時間。',
        `費用用 ${a.currency} 估每人花費。全部用台灣繁體中文。`,
    ].filter(Boolean).join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: DAY_SCHEMA, signal: ctx.signal, timeoutMs: 55_000 })
    return normalizeDay(raw, a.currency)
}

const GUIDE_COLORS = ['from-amber-500 to-orange-600', 'from-rose-500 to-pink-600', 'from-sky-500 to-blue-600', 'from-emerald-500 to-teal-600', 'from-violet-500 to-purple-600', 'from-lime-500 to-green-600']

/** 攻略卡 → 存進行程的 Guide（狀態「想去」） */
export function toGuide(g: PlannedGuide, index: number): Guide {
    return {
        id: crypto.randomUUID(),
        color: GUIDE_COLORS[index % GUIDE_COLORS.length],
        icon: g.icon,
        desc: g.desc,
        tags: g.tags,
        highlights: g.highlights,
        tips: g.tips,
        media_type: 'web',
        location: { name: g.location, ...(g.lat !== undefined && g.lng !== undefined ? { coordinates: [g.lat, g.lng] as [number, number] } : {}) },
        status: 'want_to_go',
    }
}
