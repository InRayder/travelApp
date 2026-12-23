/**
 * 回顧圖卡的「看行程挑素材」：這天主要搭什麼、是海邊還是山上、貼哪張貼紙、幾月該下雪還是開花。
 * 全部照行程資料和地點名稱判斷，不用 AI；看不出來就用通用的。不碰 canvas，方便測試。
 */
import type { Event, Transport } from '../stores/types'
import type { Recap, RecapDay } from './recap'
import type { CardSpec } from './recapCards'

export type Vehicle = 'train' | 'bus' | 'car' | 'walk'
export type Land = 'town' | 'city' | 'sea' | 'onsen' | 'mountain'
export type StickerId = 'ramen' | 'sushi' | 'lantern' | 'coffee' | 'onsen' | 'torii' | 'temple' | 'castle' | 'tower' | 'wave' | 'fish' | 'paw'
    | 'bag' | 'mountain' | 'flower' | 'camera' | 'ticket' | 'suitcase' | 'plane'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export interface DayMoves { vehicle: Vehicle | null; ferry: boolean; flight: boolean }

export const TRANSPORT_NAMES: Record<Transport['type'], string> = {
    walk: '走路', public: '電車', express: '特急', ferry: '渡輪', taxi: '計程車', drive: '自駕', flight: '飛機',
}

const minutesOf = (t: Transport) => (t.duration && t.duration > 0 ? t.duration : 10)
const BUS = /巴士|公車|客運|バス|\bbus\b/i

/** 這天主要的交通：照搭乘時間加總，最久的那種；沒填交通就是 null（畫面沿用前一天的） */
export function dayMoves(events: Pick<Event, 'transports' | 'category'>[]): DayMoves {
    const sum: Record<Vehicle, number> = { train: 0, bus: 0, car: 0, walk: 0 }
    let ferry = false
    let flight = events.some(e => e.category === 'flight')
    for (const t of events.flatMap(e => e.transports || [])) {
        if (t.type === 'flight') flight = true
        else if (t.type === 'ferry') ferry = true
        else if (t.type === 'drive' || t.type === 'taxi') sum.car += minutesOf(t)
        // 每天都會走路，走得比搭車久很多才算「走路的一天」
        else if (t.type === 'walk') sum.walk += minutesOf(t) / 2
        else if (t.type === 'public' && BUS.test(`${t.line || ''} ${t.company || ''} ${t.trainNumber || ''}`)) sum.bus += minutesOf(t)
        else sum.train += minutesOf(t)
    }
    const [top, min] = (Object.entries(sum) as Array<[Vehicle, number]>).reduce((a, b) => (b[1] > a[1] ? b : a))
    return { vehicle: min ? top : null, ferry, flight }
}

/** 地名裡常見、但跟風景無關的字先拿掉，免得「北海道」變海邊、「中山站」變山上 */
const plain = (s: string) => s.replace(/北海道|上海|香港|空港|機場|海鮮|海南雞|[中松圓岡福富犬歌]山|湯包|湯咖哩|城市/g, ' ')

const LANDS: Array<[Exclude<Land, 'town'>, RegExp]> = [
    ['onsen', /溫泉|温泉|足湯|の湯|之湯|錢湯|地獄|onsen/i],
    ['sea', /海|浦|灘|岬|島|沙灘|碼頭|港|燈塔|水族館|beach|island|harbou?r/i],
    ['mountain', /山|岳|高原|高地|纜車|峽|瀑布|森林|溪谷|步道|國家公園|合掌|mountain|\bmt\b/i],
    ['city', /塔|tower|百貨|大樓|商店街|購物|mall|outlet|lalaport|展望台|地下街|車站|銀座|新宿|澀谷|明洞|西門町|101/i],
]

const VISIT = new Set<Event['category']>(['fun', 'food', 'shop'])
const visits = (d: RecapDay) => d.stops.filter(s => VISIT.has(s.category))

/** 這天的風景：每個地點投一票，亮點算兩票；搭船的那天一定看得到海 */
export function landOf(d: RecapDay): Land {
    if (d.moves?.ferry) return 'sea'
    const names = [...visits(d).map(s => s.title), ...(d.highlight ? [d.highlight.title, d.highlight.title] : [])].map(plain)
    let best: Land = 'town', votes = 0
    for (const [land, re] of LANDS) {
        const n = names.filter(s => re.test(s)).length
        if (n > votes) { best = land; votes = n }
    }
    return best
}

const STICKERS: Array<[StickerId, RegExp]> = [
    ['ramen', /拉麵|拉面|ラーメン|沾麵|烏龍|蕎麥|豚骨|一蘭|冷麵|牛肉麵|ramen|udon|noodle/i],
    ['sushi', /壽司|寿司|生魚片|刺身|海鮮|sushi/i],
    ['onsen', /溫泉|温泉|足湯|の湯|之湯|錢湯|地獄|onsen/i],
    ['fish', /水族館|aquarium|海洋館/i],
    ['torii', /神社|神宮|大社|天滿宮|鳥居|shrine/i],
    ['castle', /城$|城堡|城跡|天守|castle/i],
    ['temple', /寺|廟|宮|佛|temple|palace/i],
    ['tower', /塔|tower|展望台|101/i],
    ['lantern', /屋台|夜市|居酒屋|祭|橫丁|横丁|燒鳥|night market/i],
    ['coffee', /咖啡|珈琲|cafe|café|coffee|甜點|蛋糕|麵包|喫茶|茶/i],
    ['paw', /動物|牧場|貓|熊|鹿|zoo|safari/i],
    ['wave', /海|浦|灘|岬|島|碼頭|港|beach|island/i],
    ['mountain', /山|岳|高原|高地|纜車|峽|瀑布|步道|mountain|\bmt\b/i],
    ['flower', /公園|花|庭園|植物園|櫻|桜|楓|garden|park/i],
    ['bag', /百貨|商店街|購物|市場|mall|outlet|lalaport|唐吉|驚安|免稅/i],
]
const GENERIC: StickerId[] = ['camera', 'ticket', 'suitcase']

/** 這天可以貼的貼紙，最對得上的在前面；都對不到就給通用的 */
export function stickersOf(d: RecapDay): StickerId[] {
    const names = [...(d.highlight ? [d.highlight.title] : []), ...visits(d).map(s => s.title)]
    const out = new Set<StickerId>()
    for (const n of names) {
        const raw = STICKERS.find(([, re]) => re.test(n) && re.test(/海鮮/.test(n) ? n : plain(n)))
        if (raw) out.add(raw[0])
    }
    if (visits(d).some(s => s.category === 'shop')) out.add('bag')
    out.add(GENERIC[d.index % GENERIC.length])
    return [...out]
}

/** 哪個季節（南半球反過來） */
export function seasonOf(isoDate: string, lat = 35): Season {
    let m = Number(isoDate.slice(5, 7)) || 5
    if (lat < 0) m = ((m + 5) % 12) + 1
    return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'
}

export interface TripMood { season: Season; snow: boolean; plane: boolean }

export function tripMood(recap: Recap): TripMood {
    const lats = recap.days.flatMap(d => d.stops).map(s => s.lat).filter((v): v is number => v != null)
    const lat = lats.length ? lats.reduce((s, v) => s + v, 0) / lats.length : 35
    const season = seasonOf(recap.startDate, lat)
    return { season, snow: season === 'winter' && Math.abs(lat) >= 30, plane: !!recap.days[0]?.moves?.flight }
}

const WEEK = '日一二三四五六'
/** 「1/4（一）」；沒有日期就用行程上寫的 */
export function dayDate(d: RecapDay): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date)
    return m ? `${+m[2]}/${+m[3]}（${WEEK[new Date(+m[1], +m[2] - 1, +m[3]).getDay()]}）` : d.dateStr
}

/** 站牌、拍立得上寫的地點：有人按讚的優先，再來是景點、第一站 */
export function mainPlace(d: RecapDay, liked: Set<string>): string {
    const v = visits(d)
    const s = v.find(x => liked.has(x.id)) || v.find(x => x.category === 'fun') || v[0] || d.stops[0]
    return s?.title || d.highlight?.title || '自由活動'
}

/** 每張圖卡在鐵路風格裡的樣子：交通工具、風景、天色（0 早上 → 4 傍晚 → 5 晚上） */
export interface RailStop { spec: CardSpec; vehicle: Vehicle; land: Land; ferry: boolean; sky: number }

export function railStops(list: CardSpec[], recap: Recap): RailStop[] {
    const dayCards = list.filter(c => c.kind === 'day')
    const first = dayCards.map(c => recap.days[c.day!]?.moves?.vehicle).find(v => v && v !== 'walk') || 'train'
    let vehicle: Vehicle = first
    let seen = 0
    return list.map(spec => {
        const d = spec.kind === 'day' ? recap.days[spec.day!] : null
        if (!d) {
            const early = spec.kind === 'cover' || spec.kind === 'stats'
            // 每天都走完之後是晚上的城市，搭這趟主要的車回家
            return { spec, vehicle: first, land: early ? 'town' : 'city', ferry: false, sky: spec.kind === 'cover' ? 0 : spec.kind === 'stats' ? 1 : 5 }
        }
        vehicle = d.moves?.vehicle || vehicle
        seen++
        return { spec, vehicle, land: landOf(d), ferry: !!d.moves?.ferry, sky: 1 + 3 * seen / dayCards.length }
    })
}

/** 收據旁邊那張便條：從真的數字挑一句，沒什麼好說就寫平均每天 */
export function spendRemark(recap: Recap, money: (n: number) => string): [string, string] {
    const s = recap.spend, top = s.byCategory[0]
    if (top && top.pct >= 40 && s.byCategory.length > 1) return [`${top.name}就佔`, top.pct > 50 ? '一半以上！' : top.pct === 50 ? '一半！' : top.pct >= 45 ? '快一半！' : '四成多！']
    if (s.budgetTotal) return s.total <= s.budgetTotal ? ['比預算少花', money(s.budgetTotal - s.total)] : ['超出預算', money(s.total - s.budgetTotal)]
    return ['平均每天', money(s.perDay)]
}

/** 花費前 3 類，剩下的合成「其他」 */
export function topSpend(recap: Recap): Array<{ name: string; amount: number; pct: number }> {
    const all = recap.spend.byCategory
    if (all.length <= 4) return all.map(({ name, amount, pct }) => ({ name, amount, pct }))
    const rest = all.slice(3)
    return [...all.slice(0, 3).map(({ name, amount, pct }) => ({ name, amount, pct })),
        { name: '其他', amount: rest.reduce((s, c) => s + c.amount, 0), pct: Math.max(0, 100 - all.slice(0, 3).reduce((s, c) => s + c.pct, 0)) }]
}

/** 大標題拆成一行或兩行：先找「的」或標點後面斷，找不到就對半；英文單字不拆 */
export function splitTitle(title: string): string[] {
    const units = title.trim().match(/[A-Za-z0-9.,'’\-]+\s*|./gu) || []
    const len = (u: string[]) => u.join('').length
    if (len(units) <= 5) return [title.trim()]
    const half = len(units) / 2
    let best = 1, cost = Infinity
    for (let i = 1; i < units.length; i++) {
        const left = len(units.slice(0, i))
        const good = /[，、：！\s]$/.test(units[i - 1]) || (units[i] === '的' && units.length - i > 1)
        const bad = /^[，。、：！？」的]$/.test(units[i]) && units[i] !== '的'
        const c = Math.abs(left - half) - (good ? 1.2 : 0) + (bad ? 9 : 0)
        if (c < cost) { cost = c; best = i }
    }
    return [units.slice(0, best).join('').trim(), units.slice(best).join('').trim()]
}
