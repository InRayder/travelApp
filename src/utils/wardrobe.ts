/** 衣櫃（純函式）：從圖鑑算出有哪些裝扮和背景、整理存起來的穿搭 */
import { BACKS, POINTS, SETS, WEARS, type Need, type Slot } from '../data/wardrobe'
import type { Collection } from './collection'

/** 每個部位一次一件 */
export type Outfit = Partial<Record<Slot, string>>
export interface SavedLook { id: string; name: string; on: Outfit; bg: string; /** 選來放在主畫面的那一套；都沒選就用第一套 */ home?: true }
/** 用點數換到的：wearKey → 當時花了幾點 */
export type Bought = Record<string, number>
export interface Wardrobe { on: Outfit; bg: string; saved: SavedLook[]; /** 沒換過就沒有這一欄 */ buy?: Bought }

export const MAX_LOOKS = 12
export const NAME_MAX = 12
/** 一開始穿的那一套 */
export const STARTER: Outfit = { hat: 'bamboo', hand: 'bag', feet: 'slip' }
export const emptyWardrobe = (): Wardrobe => ({ on: { ...STARTER }, bg: 'meadow', saved: [] })

export const wearKey = (slot: Slot, id: string) => `${slot}:${id}`
const START = [...WEARS.filter(w => !w.need && !w.cost).map(w => wearKey(w.slot, w.id)), ...BACKS.filter(b => !b.need).map(b => `bg:${b.id}`)]
/** 一開始就有的，不用通知 */
export const isStarter = (key: string) => START.includes(key)

/** 目前到幾、要幾才有 */
export function progress(need: Need, c: Collection): { have: number; goal: number } {
    if ('kind' in need) return { have: c.kinds.find(k => k.id === `kind:${need.kind}`)?.all.length || 0, goal: need.n }
    if ('countries' in need) return { have: c.countries.length, goal: need.countries }
    if ('cities' in need) return { have: need.in ? c.cities.filter(x => x.country === need.in).length : c.cities.length, goal: need.cities }
    const ok = 'city' in need ? c.cities.some(x => x.name === need.city)
        : 'ach' in need ? !!c.achievements.find(a => a.id === need.ach)?.sticker
        : c.stickers.some(s => ['12', '01', '02'].includes(s.date.slice(5, 7)))
    return { have: ok ? 1 : 0, goal: 1 }
}

/** 有的裝扮（hat:bamboo）和背景（bg:sea） */
export function ownedGear(c: Collection, buy: Bought = {}): Set<string> {
    const got = (need?: Need) => { if (!need) return true; const p = progress(need, c); return p.have >= p.goal }
    return new Set([...WEARS.filter(w => (w.cost ? wearKey(w.slot, w.id) in buy : got(w.need))).map(w => wearKey(w.slot, w.id)), ...BACKS.filter(b => got(b.need)).map(b => `bg:${b.id}`)])
}
/** 圖鑑一共換到幾點 */
export const earnedPoints = (c: Collection) => c.stickers.reduce((sum, s) => sum + (s.type === 'ach' ? POINTS.ach : POINTS.sticker), 0)
/** 還能用幾點。改了紀錄、貼紙變少時不會變負的，換到的衣服也留著 */
export const pointsLeft = (c: Collection, buy: Bought = {}) => Math.max(0, earnedPoints(c) - Object.values(buy).reduce((a, b) => a + b, 0))
const COSTS = new Map(WEARS.flatMap(w => (w.cost ? [[wearKey(w.slot, w.id), w.cost] as const] : [])))
/** 用點數換的那種；不是就回傳 undefined */
export const costOf = (key: string) => COSTS.get(key)
function cleanBought(raw: unknown): Bought | undefined {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out: Bought = {}
    for (const [key, cost] of COSTS) if (key in src) { const n = src[key]; out[key] = typeof n === 'number' && n >= 0 && n <= 999 ? Math.round(n) : cost }
    return Object.keys(out).length ? out : undefined
}
/** 兩台裝置各換了一件：穿搭看新的那份，換到的衣服兩邊都留。沒有要補的就原封不動還回去 */
export function joinBought(base: Wardrobe, other: Wardrobe): Wardrobe {
    const more = Object.keys(other.buy || {}).some(k => !(k in (base.buy || {})))
    return more ? { ...base, buy: { ...other.buy, ...base.buy } } : base
}
export const gearName = (key: string) => { const [slot, id] = key.split(':'); return (slot === 'bg' ? BACKS.find(b => b.id === id) : WEARS.find(w => w.slot === slot && w.id === id))?.name || '' }

/** 一套裡的每一件（wearKey） */
export const setKeys = (on: Outfit) => Object.entries(on).map(([slot, id]) => wearKey(slot as Slot, id))
/** 新拿到的東西叫什麼：整套一起拿到就說套裝的名字，不一件一件列 */
export function gearNames(keys: string[]): string[] {
    const whole = SETS.filter(s => setKeys(s.on).every(k => keys.includes(k))), inSet = new Set(whole.flatMap(s => setKeys(s.on)))
    return [...whole.map(s => s.name), ...keys.filter(k => !inSet.has(k)).map(gearName)]
}

/** 只留清單裡有的；給 owned 的話，還沒拿到的也拿掉 */
export function cleanOutfit(raw: unknown, owned?: Set<string>): Outfit {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out: Outfit = {}
    for (const w of WEARS) if (src[w.slot] === w.id && (!owned || owned.has(wearKey(w.slot, w.id)))) out[w.slot] = w.id
    return out
}
const cleanBg = (raw: unknown) => (BACKS.some(b => b.id === raw) ? raw as string : 'meadow')
export const cleanName = (raw: unknown) => Array.from(typeof raw === 'string' ? raw.trim() : '').slice(0, NAME_MAX).join('')

/** 存檔或雲端讀回來的，亂掉的欄位補好 */
export function cleanWardrobe(raw: unknown): Wardrobe {
    const r = (raw && typeof raw === 'object' ? raw : null) as Partial<Wardrobe> | null
    if (!r) return emptyWardrobe()
    const buy = cleanBought(r.buy)
    let home = false
    /** 主畫面只放一套 */
    const first = (v: unknown): { home?: true } => (v === true && !home ? (home = true, { home: true }) : {})
    return {
        ...(buy ? { buy } : {}), on: cleanOutfit(r.on), bg: cleanBg(r.bg),
        saved: (Array.isArray(r.saved) ? r.saved : []).filter(s => s && typeof s === 'object').slice(0, MAX_LOOKS).map((s, i) => ({ id: String(s.id || i), name: cleanName(s.name) || `穿搭 ${i + 1}`, on: cleanOutfit(s.on), bg: cleanBg(s.bg), ...first(s.home) })),
    }
}

/** 主畫面放哪一套：選好的，沒選就第一套；一套都沒存是 undefined */
export const homeOf = (saved: SavedLook[]) => saved.find(l => l.home) || saved[0]

/** 同一套穿搭的 key 一樣（跟欄位順序無關） */
export const outfitKey = (on: Outfit) => WEARS.filter(w => on[w.slot] === w.id).map(w => wearKey(w.slot, w.id)).join()
export const outfitNames = (on: Outfit) => WEARS.filter(w => on[w.slot] === w.id).map(w => w.name)
export const outfitLabel = (on: Outfit) => `阿琵，${outfitNames(on).join('、') || '沒有穿裝扮'}`

/** 手札試用時的固定裝扮，換成衣櫃裡的 */
const OLD_ARTS: Record<string, Outfit> = {
    taiwan: { hat: 'bamboo', hand: 'bag', feet: 'slip' }, onsen: { hat: 'towel', body: 'yukata', feet: 'geta' }, kabuto: { hat: 'kabuto' }, station: { hat: 'station', back: 'pack' },
    sun: { face: 'shade' }, rain: { hand: 'umbrella', feet: 'boots' }, winter: { hat: 'knit', neck: 'scarf' }, happi: { body: 'happi' },
}
export const lookOf = (i: { art?: string; on?: Outfit }): Outfit => (i.on ? cleanOutfit(i.on) : OLD_ARTS[i.art || ''] || {})
