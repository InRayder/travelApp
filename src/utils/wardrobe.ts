/** 衣櫃（純函式）：從圖鑑算出有哪些裝扮和背景、整理存起來的穿搭 */
import { BACKS, WEARS, type Need, type Slot } from '../data/wardrobe'
import type { Collection } from './collection'

/** 每個部位一次一件 */
export type Outfit = Partial<Record<Slot, string>>
export interface SavedLook { id: string; name: string; on: Outfit; bg: string }
export interface Wardrobe { on: Outfit; bg: string; saved: SavedLook[] }

export const MAX_LOOKS = 12
export const NAME_MAX = 12
export const emptyWardrobe = (): Wardrobe => ({ on: { hat: 'bamboo', hand: 'bag', feet: 'slip' }, bg: 'meadow', saved: [] })

export const wearKey = (slot: Slot, id: string) => `${slot}:${id}`
const START = [...WEARS.filter(w => !w.need).map(w => wearKey(w.slot, w.id)), ...BACKS.filter(b => !b.need).map(b => `bg:${b.id}`)]
/** 一開始就有的，不用通知 */
export const isStarter = (key: string) => START.includes(key)

/** 目前到幾、要幾才有 */
export function progress(need: Need, c: Collection): { have: number; goal: number } {
    if ('kind' in need) return { have: c.kinds.find(k => k.id === `kind:${need.kind}`)?.all.length || 0, goal: need.n }
    if ('countries' in need) return { have: c.countries.length, goal: need.countries }
    if ('cities' in need) return { have: c.cities.length, goal: need.cities }
    const ok = 'city' in need ? c.cities.some(x => x.name === need.city)
        : 'ach' in need ? !!c.achievements.find(a => a.id === need.ach)?.sticker
        : c.stickers.some(s => ['12', '01', '02'].includes(s.date.slice(5, 7)))
    return { have: ok ? 1 : 0, goal: 1 }
}

/** 有的裝扮（hat:bamboo）和背景（bg:sea） */
export function ownedGear(c: Collection): Set<string> {
    const got = (need?: Need) => { if (!need) return true; const p = progress(need, c); return p.have >= p.goal }
    return new Set([...WEARS.filter(w => got(w.need)).map(w => wearKey(w.slot, w.id)), ...BACKS.filter(b => got(b.need)).map(b => `bg:${b.id}`)])
}
export const gearName = (key: string) => { const [slot, id] = key.split(':'); return (slot === 'bg' ? BACKS.find(b => b.id === id) : WEARS.find(w => w.slot === slot && w.id === id))?.name || '' }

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
    return {
        on: cleanOutfit(r.on), bg: cleanBg(r.bg),
        saved: (Array.isArray(r.saved) ? r.saved : []).filter(s => s && typeof s === 'object').slice(0, MAX_LOOKS).map((s, i) => ({ id: String(s.id || i), name: cleanName(s.name) || `穿搭 ${i + 1}`, on: cleanOutfit(s.on), bg: cleanBg(s.bg) })),
    }
}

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
