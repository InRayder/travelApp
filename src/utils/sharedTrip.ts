/**
 * 用連結給朋友的行程：一欄一欄挑，挑過的才放上雲端；打開連結的人也用同一份再挑一次，因為連結的內容是別人寫的。
 * 不給出去：日期、備註、旅伴、花費、確認碼、訂房和票券連結、優惠碼、照片、攻略的筆記。住宿和清單要自己勾才給。
 */
import { FOOD_KINDS } from '../data/foodKinds'
import { PLACE_KINDS } from '../data/placeKinds'
import type { ChecklistCategory, Currency, Destination, Event, Guide, Transport, TransportPass } from '../stores/types'
import type { CopySource } from './copyTrip'
import { webUrl } from './discounts'
import { dayIsoDate } from './today'

export interface ShareOptions { stays: boolean; guides: boolean; lists: boolean }
type Raw = Record<string, unknown>

const obj = (v: unknown): Raw => v && typeof v === 'object' && !Array.isArray(v) ? v as Raw : {}
const list = (v: unknown, max: number): Raw[] => (Array.isArray(v) ? v : []).slice(0, max).map(obj)
const str = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : ''
const num = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max ? v : undefined
const oneOf = <T extends string>(v: unknown, all: readonly T[]) => all.includes(v as T) ? v as T : undefined
const url = (v: unknown) => str(webUrl(v), 1000)
/** 沒有值的欄位不要留著 */
const tidy = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T
/** 一定要有的欄位，沒有值時補上 */
const fill = <D extends object, T extends object>(blank: D, o: T) => ({ ...blank, ...tidy(o) }) as { [K in keyof (D & T)]: K extends keyof D ? Exclude<(D & T)[K], undefined> : (D & T)[K] }
const entries = (v: unknown, max: number) => Object.entries(obj(v)).filter(([k]) => k !== '__proto__' && k.length <= 200).slice(0, max)

const CATEGORIES = ['fun', 'food', 'shop', 'stay', 'transport', 'flight'] as const
const LEGS = ['walk', 'public', 'express', 'ferry', 'taxi', 'drive', 'flight'] as const
const KINDS = [...PLACE_KINDS.map(k => k.id), 'none' as const], DISHES = [...FOOD_KINDS.map(k => k.id), 'none' as const]
const money = (v: unknown) => num(v, 0, 1e9)

function leg(t: Raw): Transport | [] {
    const type = oneOf(t.type, LEGS)
    if (!type) return []
    const s = (k: string) => str(t[k], 120)
    return tidy({
        type, dep: s('dep'), arr: s('arr'), cost: money(t.cost), direction: s('direction'), line: s('line'), trainNumber: s('trainNumber'), platform: s('platform'),
        flightNo: s('flightNo'), depAirport: s('depAirport'), arrAirport: s('arrAirport'), company: s('company'), passId: s('passId'), fare: money(t.fare),
        fareAi: t.fareAi === true || undefined, duration: num(t.duration, 0, 1e5), distanceKm: num(t.distanceKm, 0, 1e5),
        schedules: Array.isArray(t.schedules) ? list(t.schedules, 20).map(x => ({ dep: str(x.dep, 40), ...tidy({ arr: str(x.arr, 40) }) })) : undefined,
    })
}
function stop(e: Raw): Event {
    const local = obj(e.local), stay = obj(e.stayInfo), legs = list(e.transports, 12).flatMap(leg)
    return fill({ title: '', location: '', time: '', cost: 0 }, {
        title: str(e.title, 120), location: str(e.location, 200), lat: num(e.lat, -90, 90), lng: num(e.lng, -180, 180), mapUrl: url(e.mapUrl),
        local: local.name || local.addr ? { name: str(local.name, 200), addr: str(local.addr, 300) } : undefined,
        category: oneOf(e.category, CATEGORIES) || 'fun', time: str(e.time, 10), endTime: str(e.endTime, 10), duration: num(e.duration, 0, 1e5), cost: money(e.cost),
        currency: str(e.currency, 5), link: url(e.link), kind: oneOf(e.kind, KINDS), dish: oneOf(e.dish, DISHES), linkedGuide: str(e.linkedGuide, 200),
        transports: legs.length ? legs : undefined,
        stayInfo: e.stayInfo ? { startDate: str(stay.startDate, 10), endDate: str(stay.endDate, 10), checkIn: str(stay.checkIn, 10), checkOut: str(stay.checkOut, 10) } : undefined,
    })
}
/** 只留維基的封面圖：別的網址一打開就會連過去，對方看得到你的 IP */
const cover = (v: unknown) => { const u = url(v); try { return /(^|\.)(wikimedia|wikipedia)\.org$/.test(new URL(u).hostname) ? u : '' } catch { return '' } }
function guide(g: Raw): Guide {
    const loc = obj(g.location), at = Array.isArray(loc.coordinates) ? loc.coordinates : [], lines = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string').slice(0, n).map(x => x.slice(0, max))
    const lat = num(at[0], -180, 180), lng = num(at[1], -180, 180), pic = cover(g.thumbnail_url)
    return fill({ color: '', icon: '', desc: '', tips: '' }, {
        id: str(g.id, 100), color: /^[\w\-/[\]#.% ]{0,80}$/.test(str(g.color, 81)) ? str(g.color, 80) : '', icon: /^[a-z0-9\- ]{0,60}$/.test(str(g.icon, 61)) ? str(g.icon, 60) : '',
        desc: str(g.desc, 3000), tags: lines(g.tags, 20, 40), highlights: lines(g.highlights, 30, 400), tips: str(g.tips, 3000), original_url: url(g.original_url),
        thumbnail_url: pic, thumbnail_credit: pic && str(g.thumbnail_credit, 200), thumbnail_page: pic && cover(g.thumbnail_page), media_type: oneOf(g.media_type, ['instagram', 'youtube', 'web'] as const),
        location: { name: str(loc.name, 200), ...(lat !== undefined && lng !== undefined ? { coordinates: [lat, lng] as [number, number] } : {}) }, status: 'want_to_go' as const,
    })
}
const pass = (p: Raw): TransportPass => ({ id: str(p.id, 100), name: str(p.name, 120), imageUrl: '', ...tidy({
    price: money(p.price), currency: str(p.currency, 5), days: num(p.days, 0, 400), flexible: p.flexible === true || undefined,
    covers: str(p.covers, 1000), conditions: str(p.conditions, 1000), source: url(p.source), checkedAt: str(p.checkedAt, 10),
    coverKeys: Array.isArray(p.coverKeys) ? p.coverKeys.filter(k => typeof k === 'string').slice(0, 200).map(k => k.slice(0, 200)) : undefined,
}) })

/** 把任何來源的資料變成乾淨的一趟；認不得就回傳 null */
export function cleanTrip(raw: unknown): CopySource | null {
    const t = obj(raw), days = list(t.days, 60).map(d => ({ dateStr: '', events: list(d.events, 60).map(stop) }))
    if (!days.length || !str(t.title, 60)) return null
    const dest = obj(t.destination)
    return {
        title: str(t.title, 60), startDate: /^\d{4}-\d{2}-\d{2}$/.test(str(t.startDate, 11)) && !isNaN(Date.parse(t.startDate as string)) ? t.startDate as string : '', days, backups: list(t.backups, 100).map(stop), passes: list(t.passes, 30).map(pass),
        guides: Object.fromEntries(entries(t.guides, 200).map(([k, g]) => [k, guide(obj(g))])),
        checklists: list(t.checklists, 20).map((c): ChecklistCategory => ({ id: str(c.id, 60), name: str(c.name, 60), items: list(c.items, 200).map(i => ({ id: str(i.id, 60), text: str(i.text, 200), checked: false })) })),
        currency: str(t.currency, 5) || 'JPY',
        currencies: Object.fromEntries(entries(t.currencies, 40).flatMap(([k, c]): [string, Currency][] => { const o = obj(c), rate = num(o.rate, 1e-9, 1e9); return /^[A-Z]{3}$/.test(k) && rate ? [[k, { name: str(o.name, 40), symbol: str(o.symbol, 6), rate }]] : [] })),
        destination: dest.id ? tidy({ id: str(dest.id, 20), country: str(dest.country, 60), city: str(dest.city, 60), language: str(dest.language, 20), languageName: str(dest.languageName, 40) }) as Destination : undefined,
    }
}

/** 給出去的那一份。日期換成很久以前、星期一樣的日子：看不出你哪天不在家，朋友還是知道星期有沒有變 */
export function toShared(src: CopySource, o: ShareOptions): CopySource {
    const t = cleanTrip(src)
    if (!t) throw new Error('這趟還沒有內容')
    const real = t.startDate, base = real ? dayIsoDate('2001-01-01', (new Date(`${real}T00:00:00Z`).getUTCDay() + 6) % 7) : ''
    const move = real ? (Date.parse(base) - Date.parse(real)) / 86400000 : 0, shift = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && real ? dayIsoDate(d, move) : ''
    const keep = (events: Event[], spare = false) => events.flatMap((e, i): Event[] => {
        if (e.category === 'stay' && !o.stays) return []
        const { transports, linkedGuide, stayInfo, ...rest } = e, out: Event = rest
        // 從住宿出發的那一段也會看出住哪：每天第一站、住宿的下一站、備案只留飛機
        const legs = o.stays || (!spare && i && events[i - 1].category !== 'stay') ? transports : transports?.filter(x => x.type === 'flight')
        if (legs?.length) out.transports = legs
        if (linkedGuide && o.guides) out.linkedGuide = linkedGuide
        if (stayInfo) out.stayInfo = { ...stayInfo, startDate: shift(stayInfo.startDate), endDate: shift(stayInfo.endDate) }
        return [out]
    })
    return { ...t, startDate: base, days: t.days.map(d => ({ ...d, events: keep(d.events) })), backups: keep(t.backups, true), guides: o.guides ? t.guides : {}, checklists: o.lists ? t.checklists : [] }
}
