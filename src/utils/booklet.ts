/**
 * 口袋書（純函式）：一張 A4 橫放，折成 8 頁小書。
 * 一頁是 A4 的八分之一（74.25 × 105 mm），畫面上用 297 × 420，所以 4 = 1mm。
 */
import type { Day, Event } from '../stores/types'
import type { FoodKind } from '../data/foodKinds'
import type { PlaceKind } from '../data/placeKinds'
import { foodOf } from './foodKind'
import { kindOf } from './placeKind'
import { plainTitle } from './showCards'
import { splitDate } from './dayLabel'

export const PAGE_W = 297
export const PAGE_H = 420
/** 一張紙中間放得下幾頁（封面、封底固定） */
export const INNER = 6
export const MAX_BOOKS = 6

/**
 * 攤開的紙上，每一格印第幾頁：前 4 個是上排（倒著印），後 4 個是下排。
 * 剪開中間兩格的橫線、對折再往中間推，頁碼就會照順序。
 */
export const SHEET_ORDER = [5, 4, 3, 2, 6, 7, 8, 1]

export const EXTRA_PAGES = [
    { id: 'help', name: '應急頁' }, { id: 'bingo', name: '旅途賓果' }, { id: 'mission', name: '祕密任務' },
    { id: 'say', name: '點餐一句話' }, { id: 'stamp', name: '集章頁' }, { id: 'color', name: '著色頁' },
    { id: 'gift', name: '伴手禮小抄' }, { id: 'note', name: '每天一句話' }, { id: 'list', name: '行李清單' },
    { id: 'diet', name: '不能吃的' }, { id: 'blank', name: '空白頁' },
] as const
export type ExtraPage = (typeof EXTRA_PAGES)[number]['id']
/** b_ 開頭的是請 Claude 做的（services/bookPages.ts） */
export type MadePageId = `b_${string}`
export type InnerPage = ExtraPage | `day:${number}` | MadePageId
export const isMade = (id: string): id is MadePageId => id.startsWith('b_')
/** 沒有資料就不能選的頁。made：Claude 做的有哪些；還沒讀好就不給，書裡的先留著 */
export interface Has { diet?: boolean; list?: boolean; made?: string[] }

// ---- 每天的行程排進頁 ----
export interface DayBlock { index: number; date: string; week: string; stops: { time: string; title: string }[]; /** 放不下的站數 */ more: number }
export interface DayPage { blocks: DayBlock[]; /** 行距縮小 */ dense: boolean }
const HEAD = 36, ROW = 22, DENSE = 18, ROOM = 366
const byTime = (a: Event, b: Event) => String(a.time || '99').localeCompare(String(b.time || '99'))

/** 能兩天放一頁就放一頁；一天太多站就縮行距，再放不下就寫「還有幾站」 */
export function packDays(days: Day[]): DayPage[] {
    const max = Math.floor((ROOM - HEAD) / DENSE)
    const blocks = days.map((d, index): DayBlock => {
        const all = [...(d.events || [])].filter(Boolean).sort(byTime).map(e => ({ time: e.time || '', title: plainTitle(e.title || '') }))
        const { md, w } = splitDate(d.dateStr)
        const stops = all.length > max ? all.slice(0, max - 1) : all
        return { index, date: md || `第 ${index + 1} 天`, week: w, stops, more: all.length - stops.length }
    })
    const rows = (b: DayBlock) => Math.max(1, b.stops.length + (b.more ? 1 : 0))
    const size = (list: DayBlock[], row: number) => list.reduce((n, b) => n + HEAD + rows(b) * row, 0)
    const pages: DayBlock[][] = []
    for (const b of blocks) {
        const last = pages[pages.length - 1]
        if (last && last.length < 3 && size([...last, b], DENSE) <= ROOM) last.push(b)
        else pages.push([b])
    }
    return pages.map(blocks => ({ blocks, dense: size(blocks, ROW) > ROOM }))
}
export const dayPageName = (p: DayPage) => p.blocks.map(b => b.date).join('、')

// ---- 書裡放哪幾頁 ----
const FILL: ExtraPage[] = ['help', 'bingo', 'mission', 'say', 'stamp', 'color', 'gift', 'note']
export const booksOf = (pages: unknown[]) => Math.max(1, Math.ceil(pages.length / INNER))

/** 還沒改過的書：先放行程，再用好玩的頁補滿一張紙 */
export function defaultPages(dayPages: number): InnerPage[] {
    const days = Array.from({ length: Math.min(dayPages, MAX_BOOKS * INNER - 2) }, (_, i): InnerPage => `day:${i}`)
    return fillUp([...days, 'help', 'bingo'])
}
/** 補到整張紙 */
export function fillUp(pages: InnerPage[]): InnerPage[] {
    const out = pages.slice(0, MAX_BOOKS * INNER), total = booksOf(out) * INNER
    for (const id of FILL) if (out.length < total && !out.includes(id)) out.push(id)
    while (out.length < total) out.push('blank')
    return out
}
/** 存起來的排法：行程變少時，多出來的行程頁拿掉 */
export function cleanPages(raw: unknown, dayPages: number, has: Has = {}): InnerPage[] | null {
    if (!Array.isArray(raw) || !raw.length) return null
    const known = new Set<string>([...EXTRA_PAGES.map(p => p.id).filter(id => (id !== 'diet' || has.diet) && (id !== 'list' || has.list)), ...Array.from({ length: dayPages }, (_, i) => `day:${i}`)])
    const seen = new Set<string>()
    const ok = raw.filter((id): id is InnerPage => {
        if (typeof id !== 'string' || !(known.has(id) || (isMade(id) && (has.made?.includes(id) ?? true))) || (id !== 'blank' && seen.has(id))) return false
        seen.add(id)
        return true
    })
    return ok.length ? fillUp(ok) : null
}
/** 把第 at 頁換成 id；已經在別頁就兩頁對調 */
export function putPage(pages: InnerPage[], at: number, id: InnerPage): InnerPage[] {
    if (at < 0 || at >= pages.length) return pages
    const out = [...pages], from = id === 'blank' ? -1 : out.indexOf(id)
    if (from >= 0) out[from] = out[at]
    out[at] = id
    return out
}
/**
 * 新的一頁要放哪：翻到的那頁；沒翻到裡面、或翻到的是行程和應急頁，就從後面找一頁可以換的
 */
export function placeFor(pages: InnerPage[], open: number | null): number {
    const spare = (i: number) => !!pages[i] && pages[i] !== 'help' && !pages[i].startsWith('day:')
    // 剛放進去的下一頁通常是再放一頁，不要把上一張換掉
    if (open !== null && spare(open) && !isMade(pages[open])) return open
    const list = pages.map((_, i) => i).filter(spare).reverse()
    return list.find(i => pages[i] === 'blank') ?? list.find(i => !isMade(pages[i])) ?? list[0] ?? open ?? pages.length - 1
}
export const swapPages = (pages: InnerPage[], a: number, b: number): InnerPage[] => (pages[a] && pages[b] ? pages.map((p, i) => (i === a ? pages[b] : i === b ? pages[a] : p)) : pages)
/** 沒放進書裡的行程頁 */
export const missingDays = (pages: InnerPage[], dayPages: number) => Array.from({ length: dayPages }, (_, i) => i).filter(i => !pages.includes(`day:${i}`))

/** 給 Claude 看的行程摘要：只有每天的站名和時間，其他都不給 */
export function tripBrief(title: string, dest: { country?: string; city?: string } | undefined, days: Day[]): string {
    const stops = (d: Day) => [...(d.events || [])].filter(Boolean).sort(byTime).map(e => `${e.time || ''} ${plainTitle(e.title || '')}`.trim()).join('、')
    return [`${title || '我的旅程'}${dest?.city || dest?.country ? `（${[dest.country, dest.city].filter(Boolean).join(' ')}）` : ''}`, ...days.map((d, i) => `第 ${i + 1} 天 ${d.dateStr || ''}：${stops(d) || '還沒排'}`)].join('\n')
}

// ---- 固定的亂數：同一個人、同一趟每次打開都一樣 ----
export function shuffled<T>(list: readonly T[], key: string): T[] {
    let h = 2166136261
    for (const c of key) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6D2B79F5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }
    const out = [...list]
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
    return out
}

// ---- 賓果 ----
const ANYWHERE = [
    '一天走兩萬步', '坐到靠窗的位子', '有人睡過頭', '買到伴手禮', '迷路五分鐘', '用當地話說謝謝', '看到貓或狗', '吃了第二碗', '有人說「好累」', '拍到大家的合照',
    '看到日落', '在便利商店買宵夜', '吃到沒吃過的東西', '跟當地人聊到天', '蓋到一個紀念章', '看到雨或雪', '有人東西忘了拿', '搭到剛好來的車', '排隊超過半小時', '找到像阿琵的東西', '有人買了用不到的東西', '看到很高的地方',
]
const BY_COUNTRY: Record<string, string[]> = {
    jp: ['拿到一円硬幣', '聽到「いらっしゃいませ」', '投到熱的飲料', '抽到大吉', '看到柴犬'],
    kr: ['聽到「어서 오세요」', '小菜續了第二次', '看到穿韓服的人'],
    tw: ['喝到珍珠奶茶', '在廟口吃東西', '看到三隻以上的貓'],
    th: ['搭到嘟嘟車', '吃到流眼淚'],
}
const BY_KIND: Partial<Record<PlaceKind, string>> = {
    onsen: '泡到不想起來', castle: '爬到最上面', beach: '鞋子進沙', aquarium: '跟魚對到眼', zoo: '看到動物打哈欠', market: '試吃三樣', port: '看到船開走', shrine: '許一個願', temple: '安靜一分鐘', museum: '看懂一件展品', view: '找到飯店在哪', garden: '看到花', park: '玩到腿軟', church: '看到彩繪玻璃',
}
/** 賓果可以抽的題目：這趟會去的放前面，保證抽得到 */
export function bingoPool(days: Day[], country: string): { trip: string[]; any: string[] } {
    const trip = new Set<string>()
    for (const e of days.flatMap(d => d.events || [])) {
        if (!e) continue
        const kind = kindOf(e), name = plainTitle(e.title || '')
        if (kind && BY_KIND[kind]) trip.add(BY_KIND[kind]!)
        if ((e.category === 'fun' || e.category === 'food') && name.length <= 7) trip.add(e.category === 'fun' ? `在${name}合照` : `${name}吃光光`)
    }
    return { trip: [...trip], any: [...(BY_COUNTRY[country] || []), ...ANYWHERE] }
}
/** 16 格，第 6 格是送的（null） */
export function bingoCard(pool: { trip: string[]; any: string[] }, key: string): (string | null)[] {
    const trip = shuffled(pool.trip, `${key}t`).slice(0, 7)
    const cells: (string | null)[] = shuffled([...trip, ...shuffled(pool.any, `${key}a`).slice(0, 15 - trip.length)], key)
    cells.splice(5, 0, null)
    return cells
}

// ---- 祕密任務 ----
const TEAM = [
    '每天拍一張同樣姿勢的照片，最後一天才公布', '偷偷記下大家說了幾次「好累」', '找一樣小東西送給{他}', '在車站拍一張大家都沒看鏡頭的照片', '讓{他}笑到停不下來，不能搔癢', '帶大家走一條沒有排進行程的小路',
    '請店員推薦一樣東西，照單全收', '學會一句當地話，吃飯時用出來', '幫大家選一次飲料，不能說為什麼', '拍到{他}吃東西的樣子', '偷偷幫{他}拿一次行李', '問{他}這趟最喜歡哪裡，先記下來', '說服大家一起跳起來拍一張', '收集三張不同的收據或車票',
]
const SOLO = ['跟一位當地人聊三句話', '請店員推薦一樣東西，照單全收', '走一條沒有排進行程的小路', '寫一張明信片給自己', '找個地方坐十分鐘，不看手機', '學會一句當地話，用出來', '拍一張只有影子的自己', '收集三張不同的車票']
/** 三個任務，同一趟的人不會抽到一樣的（人太多才會重複） */
export function missionsOf(people: { id: string; name: string }[], who: number, key: string): string[] {
    if (people.length < 2) return shuffled(SOLO, key).slice(0, 3)
    const pool = shuffled(TEAM, key), others = people.filter((_, i) => i !== who)
    return [0, 1, 2].map(n => pool[(who * 3 + n) % pool.length].replace('{他}', others[(who + n) % others.length].name))
}

// ---- 應急頁 ----
/** 報警、救護車。https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers （2026-12 查） */
export const EMERGENCY: Record<string, { police: string; ambulance: string }> = {
    jp: { police: '110', ambulance: '119' }, tw: { police: '110', ambulance: '119' }, kr: { police: '112', ambulance: '119' },
    th: { police: '191', ambulance: '1669' }, vn: { police: '113', ambulance: '115' }, sg: { police: '999', ambulance: '995' },
    hk: { police: '999', ambulance: '999' }, my: { police: '999', ambulance: '999' }, us: { police: '911', ambulance: '911' }, gb: { police: '999', ambulance: '999' },
    fr: { police: '112', ambulance: '112' }, de: { police: '110', ambulance: '112' }, it: { police: '112', ambulance: '112' }, es: { police: '112', ambulance: '112' }, au: { police: '000', ambulance: '000' },
}
type BookLang = 'ja' | 'ko' | 'en' | 'zh'
export interface Say { zh: string; local: string }
const say = (...rows: [string, string][]): Say[] => rows.map(([zh, local]) => ({ zh, local }))
export const BOOK_SAY: Record<BookLang, { food: Say[]; help: Say[] }> = {
    ja: {
        food: say(['請給我這個', 'これをください。'], ['有推薦的嗎？', 'おすすめは何ですか？'], ['有沒有加酒？', 'お酒は入っていますか？'], ['分開結帳', '別々でお願いします。'], ['可以幫我們拍照嗎？', '写真を撮っていただけますか？'], ['很好吃，謝謝', 'おいしかったです。']),
        help: say(['借充電', 'スマホを充電できますか？'], ['身體不舒服，想去醫院', '具合が悪いです。病院に行きたいです。']),
    },
    ko: {
        food: say(['請給我這個', '이거 주세요.'], ['有推薦的嗎？', '추천 메뉴가 뭐예요?'], ['有沒有加酒？', '술이 들어 있나요?'], ['分開結帳', '따로 계산할게요.'], ['可以幫我們拍照嗎？', '사진 좀 찍어 주시겠어요?'], ['很好吃，謝謝', '맛있었어요. 감사합니다.']),
        help: say(['借充電', '휴대폰 충전할 수 있을까요?'], ['身體不舒服，想去醫院', '몸이 안 좋아요. 병원에 가고 싶어요.']),
    },
    en: {
        food: say(['請給我這個', 'This one, please.'], ['有推薦的嗎？', 'What do you recommend?'], ['有沒有加酒？', 'Is there alcohol in it?'], ['分開結帳', 'Separate bills, please.'], ['可以幫我們拍照嗎？', 'Could you take a photo of us?'], ['很好吃，謝謝', 'It was delicious. Thank you.']),
        help: say(['借充電', 'Could I charge my phone?'], ['身體不舒服，想去醫院', 'I feel sick. I need a hospital.']),
    },
    zh: {
        food: say(['', '請給我這個'], ['', '有推薦的嗎？'], ['', '有沒有加酒？'], ['', '可以分開結帳嗎？'], ['', '可以幫我們拍照嗎？']),
        help: say(['', '可以借我充電嗎？'], ['', '我身體不舒服，想去醫院']),
    },
}
export const bookLang = (lang: string): BookLang => (lang in BOOK_SAY ? lang as BookLang : 'en')

// ---- 背面的雙六 ----
export interface Square { name: string; day: number; kind?: PlaceKind; food?: FoodKind; icon: string; say: string; /** 再前進（負的是後退）幾格 */ go?: number; stop?: true; again?: true }
type Effect = Pick<Square, 'say' | 'go' | 'stop' | 'again'>
export const BOARD_COLS = 7
const MAX_SQUARES = 28
const EFFECTS: Record<string, Effect> = {
    express: { say: '搭特急，前進 3', go: 3 }, ferry: { say: '坐船，前進 2', go: 2 }, ramen: { say: '加麵，前進 1', go: 1 }, shrine: { say: '抽到大吉，前進 2', go: 2 }, onsen: { say: '泡太久，停一次', stop: true },
    cafe: { say: '坐著發呆，停一次', stop: true }, shop: { say: '逛到迷路，停一次', stop: true }, garden: { say: '繞一圈，退 2', go: -2 }, castle: { say: '爬樓梯，退 1', go: -1 }, hotpot: { say: '吃太飽，退 1', go: -1 },
    seafood: { say: '再走一次', again: true }, sweet: { say: '甜的，再走一次', again: true }, view: { say: '看到夜景，再走一次', again: true }, beach: { say: '鞋子進沙，停一次', stop: true }, temple: { say: '敲鐘，前進 1', go: 1 }, street: { say: '再走一次', again: true },
}
const CAT_ICON: Record<Event['category'], string> = { fun: 'fa-solid fa-location-dot', food: 'fa-solid fa-utensils', shop: 'fa-solid fa-bag-shopping', stay: 'fa-solid fa-bed', transport: 'fa-solid fa-train', flight: 'fa-solid fa-plane' }
const FILLERS: Omit<Square, 'day'>[] = [
    { name: '便利商店', icon: 'fa-solid fa-store', say: '補充體力，前進 1', go: 1 }, { name: '等紅綠燈', icon: 'fa-solid fa-traffic-light', say: '停一次', stop: true }, { name: '找廁所', icon: 'fa-solid fa-restroom', say: '' }, { name: '拍合照', icon: 'fa-solid fa-camera', say: '再走一次', again: true },
    { name: '買飲料', icon: 'fa-solid fa-mug-hot', say: '' }, { name: '看地圖', icon: 'fa-solid fa-map', say: '走錯路，退 1', go: -1 }, { name: '撿到零錢', icon: 'fa-solid fa-coins', say: '前進 2', go: 2 },
]
const effectKey = (e: Event, kind: PlaceKind | null, food: FoodKind | null) => {
    if (e.category === 'transport') return /船|渡輪|フェリー|ferry/i.test(e.title) || e.transports?.some(t => t.type === 'ferry') ? 'ferry' : 'express'
    return food || kind || (e.category === 'shop' ? 'shop' : '')
}
const EXPRESS = /特急|新幹線|高鐵|KTX|列車|express|火車/i

/** 每一站一格，湊成 7 的倍數；站太多就平均挑 */
export function boardOf(days: Day[]): Square[] {
    const all = days.flatMap((d, day) => [...(d.events || [])].filter(e => e && e.category !== 'stay').sort(byTime).map(e => ({ e, day })))
        .filter(({ e }) => e.category !== 'transport' || EXPRESS.test(e.title) || effectKey(e, null, null) === 'ferry')
    const room = MAX_SQUARES - 2
    const picked = all.length <= room ? all : Array.from({ length: room }, (_, i) => all[Math.floor(i * all.length / room)])
    let quiet = 1
    const mid = picked.map(({ e, day }): Square => {
        const kind = kindOf(e), food = foodOf(e), fx = EFFECTS[effectKey(e, kind, food)]
        // 連續兩格都有效果的話，下一格休息，不然會一直跳
        const use = fx && quiet > 0 ? fx : null
        quiet = use ? quiet - 1 : 2
        return { name: plainTitle(e.title), day, icon: CAT_ICON[e.category] || CAT_ICON.fun, ...(kind ? { kind } : {}), ...(food ? { food } : {}), say: '', ...use }
    })
    const total = Math.max(2 * BOARD_COLS, Math.ceil((mid.length + 2) / BOARD_COLS) * BOARD_COLS) - 2
    for (let n = 0, gap = total - mid.length; n < gap; n++) {
        const at = Math.min(mid.length, Math.round((n + 1) * (mid.length + 1) / (gap + 1)))
        mid.splice(at, 0, { ...FILLERS[n % FILLERS.length], day: mid[Math.min(at, mid.length - 1)]?.day ?? 0 })
    }
    return [{ name: '出發', day: 0, icon: 'fa-solid fa-suitcase-rolling', say: '' }, ...mid, { name: '到家', day: Math.max(0, days.length - 1), icon: 'fa-solid fa-house', say: '先到的人贏' }]
}
/** 蛇行：第 i 格在第幾排、第幾欄 */
export const boardAt = (i: number) => { const row = Math.floor(i / BOARD_COLS), n = i % BOARD_COLS; return { row, col: row % 2 ? BOARD_COLS - 1 - n : n } }

export interface Game { at: number[]; rest: boolean[]; turn: number; winner: number | null }
export const newGame = (n: number): Game => ({ at: Array(n).fill(0), rest: Array(n).fill(false), turn: 0, winner: null })
/** 走一次。landed 是先走到的那格，at 是效果之後的位置 */
export function playTurn(g: Game, squares: Square[], steps: number): { game: Game; landed: number; skipped: number[] } {
    if (g.winner !== null) return { game: g, landed: g.at[g.turn], skipped: [] }
    const end = squares.length - 1, me = g.turn, at = [...g.at], rest = [...g.rest], skipped: number[] = []
    const landed = Math.min(end, at[me] + steps), sq = squares[landed]
    at[me] = landed === end ? end : Math.max(0, Math.min(end, landed + (sq.go || 0)))
    if (at[me] === end) return { game: { at, rest, turn: me, winner: me }, landed, skipped }
    if (sq.stop) rest[me] = true
    if (sq.again) return { game: { at, rest, turn: me, winner: null }, landed, skipped }
    let turn = (me + 1) % at.length
    while (rest[turn]) { rest[turn] = false; skipped.push(turn); turn = (turn + 1) % at.length }
    return { game: { at, rest, turn, winner: null }, landed, skipped }
}
