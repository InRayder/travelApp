/**
 * 智慧清單範本（P7）：依目的地、季節、天數、旅伴、行程內容推薦要帶的東西與行前要做的事。
 * 「共用物品」一組帶一份就好，加進清單後可以指定誰帶。
 */
import type { Day } from '../stores/types'

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export interface TemplateCtx {
    /** 目的地 id（jp、kr…；custom 是其他） */
    dest: string
    season: Season
    days: number
    people: number
    kids: boolean
    elders: boolean
    drive: boolean
    onsen: boolean
    flight: boolean
    /** 會去海邊／玩水 */
    beach: boolean
}

export interface TemplateItem {
    text: string
    category: string
    /** 為什麼推薦（顯示在旁邊的小字） */
    why?: string
}

export const CATEGORY_ORDER = ['行前準備', '證件與錢', '電子用品', '衣物', '盥洗與藥品', '共用物品（誰帶）'] as const
/** 行前準備對應到既有的「行前準備」清單 id */
export const CATEGORY_IDS: Record<string, string> = { 行前準備: 'pre-trip', 共同準備: 'shared-prep' }

const SEASON_LABEL: Record<Season, string> = { spring: '春天', summer: '夏天', autumn: '秋天', winter: '冬天' }
export const seasonLabel = (s: Season) => SEASON_LABEL[s]

/** 插座：台灣是 A 型 110V */
const PLUG: Record<string, { type: string; volt: number } | null> = {
    jp: null, us: null, tw: null,
    kr: { type: 'C/F', volt: 220 }, de: { type: 'C/F', volt: 230 }, fr: { type: 'C/E', volt: 230 }, it: { type: 'C/L', volt: 230 }, es: { type: 'C/F', volt: 230 },
    gb: { type: 'G', volt: 230 }, hk: { type: 'G', volt: 220 }, sg: { type: 'G', volt: 230 }, my: { type: 'G', volt: 240 },
    au: { type: 'I', volt: 230 }, th: { type: 'A/C', volt: 220 }, vn: { type: 'A/C', volt: 220 },
}

const SOUTH = new Set(['au'])

export function seasonOf(startDate: string, dest: string): Season {
    const m = Number(startDate.slice(5, 7)) || new Date().getMonth() + 1
    let s: Season = m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
    if (SOUTH.has(dest)) s = ({ spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' } as const)[s]
    return s
}

const has = (days: Day[], re: RegExp) => days.some(d => d.events?.some(e => re.test(`${e.title} ${e.location} ${e.notes || ''}`)))

/** 從行程本身猜情境（使用者可以再改） */
export function detectCtx(o: { dest: string; startDate: string; days: Day[]; people: number }): TemplateCtx {
    const days = o.days
    return {
        dest: o.dest,
        season: seasonOf(o.startDate, o.dest),
        days: Math.max(1, days.length),
        people: Math.max(1, o.people),
        kids: false,
        elders: false,
        drive: days.some(d => d.events?.some(e => e.transports?.some(t => t.type === 'drive'))) || has(days, /自駕|租車|レンタカー/),
        onsen: has(days, /溫泉|温泉|湯|onsen/i),
        flight: o.dest !== 'tw' || days.some(d => d.events?.some(e => e.category === 'flight')),
        beach: has(days, /海灘|海水浴|浮潛|沙灘|beach|snorkel/i),
    }
}

export function buildTemplate(c: TemplateCtx): TemplateItem[] {
    const abroad = c.dest !== 'tw'
    const long = c.days >= 6
    const out: TemplateItem[] = []
    const add = (category: string, text: string, why?: string) => out.push({ category, text, ...(why ? { why } : {}) })

    // 行前準備
    if (abroad) {
        add('行前準備', '檢查護照效期（多半要 6 個月以上）')
        add('行前準備', '購買旅遊不便險／海外醫療險')
        add('行前準備', '開通信用卡海外交易、提款卡跨國提款')
        add('行前準備', '買網卡／eSIM 或開漫遊')
    }
    if (c.dest === 'jp') add('行前準備', '填 Visit Japan Web（入境、海關 QR code）', '日本入境')
    if (c.dest === 'kr') add('行前準備', '申請 K-ETA 或確認免申請期間', '韓國入境')
    if (c.dest === 'us') add('行前準備', '申請 ESTA', '美國入境')
    if (c.dest === 'gb') add('行前準備', '申請 ETA', '英國入境')
    if (['fr', 'de', 'it', 'es'].includes(c.dest)) add('行前準備', '確認 ETIAS 是否已上路、需不需要申請', '申根區入境')
    if (c.dest === 'au') add('行前準備', '申請 ETA 電子簽證', '澳洲入境')
    if (c.dest === 'th') add('行前準備', '填泰國數位入境卡（TDAC）', '泰國入境')
    if (c.dest === 'vn') add('行前準備', '申請越南電子簽證', '越南入境')
    if (c.flight) add('行前準備', '線上報到、選位，確認行李限重')
    if (c.drive) {
        add('行前準備', '申請國際駕照', '行程有自駕')
        if (c.dest === 'jp') add('行前準備', '準備駕照日文譯本（台灣駕照在日本開車要帶）', '日本自駕')
        add('行前準備', '租車加保全險、確認 ETC 卡', '行程有自駕')
    }
    if (c.kids) add('行前準備', '預約兒童座椅／確認嬰兒車能不能帶上車', '帶小孩')
    if (c.elders) add('行前準備', '查好每站有沒有電梯、無障礙廁所', '帶長輩')

    // 證件與錢
    if (abroad) {
        add('證件與錢', '護照')
        add('證件與錢', '護照影本與大頭照 2 張（遺失補辦用）')
        add('證件與錢', '當地現金（小額、零錢包）')
    }
    add('證件與錢', '信用卡（兩張、不同發卡組織）')
    if (c.flight) add('證件與錢', '電子機票／訂房確認（截圖存手機）')
    if (c.drive) add('證件與錢', '國際駕照＋台灣駕照', '行程有自駕')
    if (c.dest === 'jp') add('證件與錢', 'Suica／ICOCA（手機錢包加卡）', '日本交通')
    if (c.dest === 'kr') add('證件與錢', 'T-money 卡', '韓國交通')
    if (c.dest === 'hk') add('證件與錢', '八達通', '香港交通')
    if (c.dest === 'sg') add('證件與錢', '感應式信用卡（搭地鐵直接刷）', '新加坡交通')

    // 電子用品
    add('電子用品', '手機充電器、線')
    add('電子用品', '行動電源（要放隨身行李）')
    if (c.days >= 3) add('電子用品', '多孔 USB 充電頭')

    // 衣物
    const n = Math.min(c.days, 7)
    add('衣物', `換洗衣物 ${n} 套${long ? '（可以在當地洗衣）' : ''}`)
    add('衣物', '好走的鞋')
    if (c.season === 'winter') {
        add('衣物', '羽絨外套', `${seasonLabel(c.season)}出發`)
        add('衣物', '發熱衣、毛帽、圍巾、手套', `${seasonLabel(c.season)}出發`)
        add('盥洗與藥品', '暖暖包', `${seasonLabel(c.season)}出發`)
        add('盥洗與藥品', '護唇膏、乳液（天氣乾）', `${seasonLabel(c.season)}出發`)
    } else if (c.season === 'summer') {
        add('衣物', '透氣短袖、帽子、太陽眼鏡', `${seasonLabel(c.season)}出發`)
        add('盥洗與藥品', '防曬乳', `${seasonLabel(c.season)}出發`)
        add('盥洗與藥品', '防蚊液', `${seasonLabel(c.season)}出發`)
    } else {
        add('衣物', '薄外套（早晚溫差大）', `${seasonLabel(c.season)}出發`)
    }
    if (c.onsen) add('衣物', '方便穿脫的衣服、小毛巾', '行程有溫泉')
    if (c.beach) add('衣物', '泳衣、拖鞋', '行程有海邊')
    if (c.kids) add('衣物', '小孩多帶一套替換衣物', '帶小孩')

    // 盥洗與藥品
    add('盥洗與藥品', '個人常備藥（感冒、腸胃、止痛）')
    add('盥洗與藥品', '牙刷、牙膏、隱形眼鏡用品')
    if (c.kids) {
        add('盥洗與藥品', '兒童退燒藥、體溫計', '帶小孩')
        add('盥洗與藥品', '濕紙巾、尿布、零食', '帶小孩')
    }
    if (c.elders) add('盥洗與藥品', '長輩慢性病藥（帶足天數＋2 天）', '帶長輩')

    // 共用物品
    const plug = PLUG[c.dest]
    if (plug) add('共用物品（誰帶）', `轉接頭（${plug.type} 型、${plug.volt}V，吹風機要看電壓）`, '插座不同')
    else if (abroad && c.dest !== 'custom') add('共用物品（誰帶）', '延長線（插座和台灣一樣是 A 型，但飯店插座少）')
    if (c.dest === 'custom') add('共用物品（誰帶）', '萬國轉接頭')
    if (c.people >= 2) {
        add('共用物品（誰帶）', '急救包（OK 繃、消毒）')
        add('共用物品（誰帶）', '摺疊傘', c.season === 'summer' ? '夏天午後雷陣雨' : undefined)
        add('共用物品（誰帶）', '購物袋、垃圾袋')
        if (long) add('共用物品（誰帶）', '洗衣袋、小包洗衣精', '天數比較長')
        if (c.drive) add('共用物品（誰帶）', '車用手機架、車充', '行程有自駕')
    } else {
        add('盥洗與藥品', 'OK 繃')
        add('衣物', '摺疊傘')
    }
    return out
}

export const norm = (t: string) => t.replace(/[\s（）()、，,/／]/g, '').toLowerCase()
