/**
 * AI 開新行程精靈（P1）：問 4 題 → 先排大綱（每天主題、區域、攻略卡）→ 再逐天排細節。
 *
 * 分兩段是為了：
 * - 每次輸出都短，App 提供的 AI（Vercel 60 秒、8192 tokens，思考也算在內）也跑得完
 * - 每天可以單獨「換一個」，不用整趟重來
 * 呼叫次數 = 1（大綱）＋ 天數；換一天再多 1 次。
 */
import { generateJson, Type, type AiCallConfig, type Schema } from './geminiClient'
import type { Event, Guide, Transport } from '../stores/types'
import { bookedBrief, fixedForDay, mergeFixed, stayOnNight, type Booked } from './bookings'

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
    /** 第二輪追問的回答（選填），每筆「問題：回答」 */
    followUps?: string[]
    /** 已經訂好的航班、住宿（選填）：排行程的固定點 */
    booked?: Booked
}

export interface FollowUpQuestion {
    q: string
    options: string[]
    multi: boolean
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
                    stay: { type: Type.STRING, description: '建議住宿區域（連住同一間就寫一模一樣的字）；最後一天留空' },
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
                    transportNote: { type: Type.STRING, description: '例如「博多→小倉，2 號月台」' },
                    transportCompany: { type: Type.STRING, description: '交通業者，例如「JR 九州」「西鐵巴士」；走路留空' },
                    transportLine: { type: Type.STRING, description: '路線或車種，例如「鹿兒島本線」「特急音速號」「100 円循環巴士」' },
                    transportDirection: { type: Type.STRING, description: '往哪個方向，例如「往小倉」' },
                    transportCost: { type: Type.NUMBER, description: '交通費每人（當地幣別），走路填 0' },
                    link: { type: Type.STRING, description: '官方網站或 Google 地圖網址；不確定留空，不要編' },
                    guide: { type: Type.STRING, description: '如果這站就是某張攻略卡，填攻略卡標題（一字不差）；沒有留空' },
                    stayCheckIn: { type: Type.STRING, description: '住宿才填：入住時間 HH:MM' },
                    stayCheckOut: { type: Type.STRING, description: '住宿才填：退房時間 HH:MM' },
                    stayNotes: { type: Type.STRING, description: '住宿才填：地址、離車站多遠、早餐、停車、行李寄放等' },
                    lat: { type: Type.NUMBER, description: '緯度（WGS84，小數 5 位）；不確定就填 0' },
                    lng: { type: Type.NUMBER, description: '經度（WGS84，小數 5 位）；不確定就填 0' },
                },
                required: ['time', 'endTime', 'title', 'location', 'category', 'cost', 'notes', 'lat', 'lng'],
            },
        },
    },
    required: ['events'],
}

/** 精簡版：逾時重試用，只留排行程一定要的欄位，輸出量大約少一半 */
const SLIM_DROP = ['transportCompany', 'transportLine', 'transportDirection', 'transportCost', 'link', 'guide']
const DAY_SCHEMA_SLIM: Schema = (() => {
    const items: any = (DAY_SCHEMA.properties as any).events.items
    const props = Object.fromEntries(Object.entries(items.properties).filter(([k]) => !SLIM_DROP.includes(k)))
    return { type: Type.OBJECT, properties: { events: { type: Type.ARRAY, items: { ...items, properties: props } } }, required: ['events'] }
})()

/**
 * 排行程用低思考深度：Gemini 3 預設會先想很久，思考的 token 也算在每次 8192 的輸出上限裡，
 * 內容多的那幾天（入住新飯店、最後一天趕飛機）想完就沒額度寫 JSON，會被截斷或超過 55 秒。
 * 行程的「規則」都寫在 prompt 裡了，不需要深度推理。
 */
export const PLAN_THINKING = 'low' as const

/** 每天最多幾站（含吃飯、住宿），避免一天的輸出太長而逾時 */
export const MAX_STOPS: Record<Pace, number> = { relaxed: 7, normal: 8, packed: 10 }

/** 其他天的摘要：前後一天列出景點避免重複，再遠的只寫區域跟前三個點，天數多時 prompt 不會一直變長 */
export function othersSummary(outline: TripOutline, dayIndex: number): string[] {
    return outline.days
        .map((d, i) => {
            if (i === dayIndex) return ''
            const near = Math.abs(i - dayIndex) <= 1
            const spots = near ? d.spots : d.spots.slice(0, 3)
            return `第 ${i + 1} 天 ${d.area}：${spots.join('、')}`
        })
        .filter(Boolean)
}

const FOLLOWUP_SCHEMA: Schema = {
    type: Type.OBJECT,
    properties: {
        questions: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    q: { type: Type.STRING, description: '問題，20 字以內' },
                    options: { type: Type.ARRAY, items: { type: Type.STRING }, description: '3 到 5 個選項，每個 12 字以內' },
                    multi: { type: Type.BOOLEAN, description: '可以複選就 true' },
                },
                required: ['q', 'options', 'multi'],
            },
        },
    },
    required: ['questions'],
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
        bookedBrief(a.booked),
        a.followUps?.length ? `使用者另外回答（請照著排）：\n${a.followUps.map(x => `- ${x}`).join('\n')}` : '',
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

export interface DayCtx {
    /** 這天的日期 YYYY-MM-DD，住宿的入住日 */
    date?: string
    /** 這天要入住的話住幾晚 */
    nights?: number
    /** 攻略卡標題，AI 的 guide 對得上才連結 */
    guideTitles?: string[]
    /** 第一站也保留交通（抵達日：從機場出發） */
    keepFirstTransport?: boolean
}

const addDays = (iso: string, n: number) => {
    const d = new Date(iso + 'T00:00:00')
    if (Number.isNaN(d.getTime())) return ''
    d.setDate(d.getDate() + n)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const minusMinutes = (t: string, m: number) => {
    const [h, mm] = t.split(':').map(Number)
    const v = Math.max(0, h * 60 + mm - m)
    return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}
const url = (v: unknown) => {
    const u = str(v, 300)
    return /^https?:\/\/[^\s]+\.[^\s]+$/.test(u) ? u : ''
}

export function normalizeDay(raw: any, currency: string, ctx: DayCtx = {}): PlannedDay {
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
        const link = url(e?.link)
        if (link) ev.link = link
        const guide = str(e?.guide, 60)
        if (guide && ctx.guideTitles?.includes(guide)) ev.linkedGuide = guide
        const tType = e?.transportType
        if ((TRANSPORT_TYPES as readonly string[]).includes(tType) && (events.length > 0 || ctx.keepFirstTransport)) {
            const t: Transport = { type: tType }
            const mins = Math.round(Number(e?.transportMinutes) || 0)
            if (mins > 0) {
                t.duration = Math.min(mins, 600)
                t.dep = minusMinutes(time, t.duration)
                t.arr = time
            }
            const note = str(e?.transportNote, 120)
            if (note) t.note = note
            if (tType !== 'walk') {
                const company = str(e?.transportCompany, 40)
                const line = str(e?.transportLine, 40)
                const direction = str(e?.transportDirection, 40)
                const cost = Math.max(0, Math.round(Number(e?.transportCost) || 0))
                if (company) t.company = company
                if (line) t.line = line
                if (direction) t.direction = direction
                if (cost) t.cost = cost
            }
            ev.transports = [t]
        }
        if (category === 'stay' && ctx.date) {
            ev.stayInfo = {
                startDate: ctx.date,
                endDate: addDays(ctx.date, Math.max(1, ctx.nights || 1)),
                checkIn: fixTime(e?.stayCheckIn) || '15:00',
                checkOut: fixTime(e?.stayCheckOut) || '11:00',
                ...(str(e?.stayNotes, 300) ? { notes: str(e?.stayNotes, 300) } : {}),
            }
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
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: OUTLINE_SCHEMA, signal: ctx.signal, timeoutMs: 55_000, thinkingLevel: PLAN_THINKING })
    return withBookedStays(normalizeOutline(raw, a), a)
}

/** 已訂的住宿蓋過 AI 建議的住宿區域，逐天排時才知道哪天入住 */
export function withBookedStays(o: TripOutline, a: PlannerAnswers): TripOutline {
    if (!a.booked) return o
    o.days.forEach((d, i) => {
        const s = stayOnNight(a.booked, addDays(a.startDate, i))
        if (s) d.stay = s.name
    })
    return o
}

export async function planDay(a: PlannerAnswers, outline: TripOutline, dayIndex: number, ctx: PlannerCtx & { avoid?: string[]; slim?: boolean }): Promise<PlannedDay> {
    const day = outline.days[dayIndex]
    const date = addDays(a.startDate, dayIndex)
    const fixed = fixedForDay(a.booked, date)
    const bookedStay = fixed.skip.includes('stay')
    const stay = bookedStay ? { checkIn: false, nights: 0 } : stayPlan(outline, dayIndex)
    const others = othersSummary(outline, dayIndex)
    const slim = !!ctx.slim
    const maxStops = Math.min(MAX_STOPS[a.pace] || 8, slim ? 7 : 99)
    const prompt = [
        '你是熟悉當地的旅遊規劃師，請把這一天排成有時間的行程。',
        brief(a),
        '',
        `整趟：${outline.summary}`,
        `要排的是第 ${dayIndex + 1} 天（${dateOf(a.startDate, dayIndex)}），主題「${day.theme}」，區域 ${day.area || '自行判斷'}。`,
        day.spots.length ? `大綱的重點：${day.spots.join('、')}` : '',
        ...fixed.rules,
        stay.checkIn
            ? `今晚要入住新住宿（${day.stay || '自行建議'}，住 ${stay.nights} 晚）：最後放一筆 category=stay，title 寫建議的具體飯店名，stayCheckIn／stayCheckOut 填該飯店的入住退房時間，stayNotes 寫地址、離車站多遠、早餐、行李寄放。`
            : bookedStay ? '' : day.stay ? `晚上住 ${day.stay}（前一晚已入住，不用再排 stay）。` : '',
        outline.guides.length && !slim ? `攻略卡：${outline.guides.map(g => g.title).join('、')}。行程裡去到攻略卡的地方，guide 填它的標題。` : '',
        others.length ? `其他天已經安排（不要重複）：\n${others.join('\n')}` : '',
        ctx.avoid?.length ? `使用者想換一個版本，這些這次不要再排：${ctx.avoid.join('、')}。可以換區域或換主題，但要跟別天不重複。` : '',
        dayIndex === 0 && !fixed.skip.includes('flight') ? '第一天可能剛抵達，從中午前後開始。' : '',
        dayIndex === a.days - 1 && !fixed.skip.includes('flight') ? '最後一天要留時間去機場或車站，行程輕一點。' : '',
        fixed.skip.includes('flight') ? '航班事件程式會自己加，不用輸出 category=flight。' : '',
        '每一站都附上 GPS 座標（lat、lng，WGS84）；確定的才填，不確定填 0。',
        `整天最多 ${maxStops} 筆（含吃飯、住宿）。`,
        slim
            ? 'notes 一句話就好（30 字內），交通只填方式和分鐘數。'
            : '欄位盡量填滿：endTime、交通（業者、路線、方向、每人費用、分鐘數）、notes（必吃、公休、要不要預約、門票，40 字內），link 只填確定存在的官網。',
        '包含午餐、晚餐（category 用 food）；最後一站如果是飯店 check-in 用 stay。時間依序不重疊，留交通時間。',
        `費用用 ${a.currency} 估每人花費。全部用台灣繁體中文。`,
    ].filter(Boolean).join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: slim ? DAY_SCHEMA_SLIM : DAY_SCHEMA, signal: ctx.signal, timeoutMs: 55_000, thinkingLevel: PLAN_THINKING })
    const planned = normalizeDay(raw, a.currency, {
        date,
        nights: stay.nights,
        guideTitles: outline.guides.map(g => g.title),
        keepFirstTransport: !!a.booked?.outbound && a.booked.outbound.date === date,
    })
    return { events: mergeFixed(planned.events, fixed, a.booked, date) }
}

/** 這天要不要入住、住幾晚：第一天或住宿區域換了才入住，最後一天不住 */
export function stayPlan(outline: TripOutline, dayIndex: number): { checkIn: boolean; nights: number } {
    const days = outline.days
    if (dayIndex >= days.length - 1) return { checkIn: false, nights: 0 }
    const same = (i: number) => (days[i]?.stay || '') === (days[dayIndex].stay || '')
    if (dayIndex > 0 && same(dayIndex - 1)) return { checkIn: false, nights: 0 }
    let nights = 1
    while (dayIndex + nights < days.length - 1 && same(dayIndex + nights)) nights++
    return { checkIn: true, nights }
}

export function normalizeFollowUps(raw: any): FollowUpQuestion[] {
    return (Array.isArray(raw?.questions) ? raw.questions : [])
        .map((q: any) => ({ q: str(q?.q, 40), options: strList(q?.options, 5).map(o => o.slice(0, 20)), multi: !!q?.multi }))
        .filter((q: FollowUpQuestion) => q.q && q.options.length >= 2)
        .slice(0, 5)
}

/** 第二輪：AI 依前 4 題的回答追問 3–5 題，讓行程更貼近需求 */
export async function askFollowUps(a: PlannerAnswers, ctx: PlannerCtx): Promise<FollowUpQuestion[]> {
    const prompt = [
        '你是旅遊規劃師，使用者剛回答了下面的基本需求。排行程前，再問 3 到 5 個最能讓行程更貼近他需求的問題。',
        brief(a),
        '',
        '問題要具體、跟這個目的地和旅伴有關，例如：住宿預算與類型、要不要自駕或買周遊券、一定要去或不想去的地方、飲食限制、早上幾點出門、要不要留購物時間、有沒有已訂的機票時間。',
        '已經回答過的不要再問。每題附 3 到 5 個簡短選項。全部用台灣繁體中文。',
    ].join('\n')
    const raw = await generateJson<any>({ config: ctx.config, prompt, schema: FOLLOWUP_SCHEMA, signal: ctx.signal, timeoutMs: 40_000 })
    return normalizeFollowUps(raw)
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
