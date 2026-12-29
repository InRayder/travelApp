/**
 * 一個人的祕密行動「昨天的旅人」：一天三封信、三個小挑戰，晚上猜寫信的人身上一樣東西。純函式。
 * 存取在 services/solo.ts，信的內容在 data/soloClues.ts。
 */
import { SOLO_COLORS, SOLO_FRAMES, SOLO_OPEN, SOLO_PARTS, SOLO_SAYS, SOLO_TASKS, soloPart, type SoloSlot, type SoloTaskId } from '../data/soloClues'
import type { SoloFact } from './secretAward'
import { distanceKm } from '../services/tripCheck'

/** 挑戰的結果：找到哪個顏色、有幾成、閉眼幾毫秒、聽到什麼、猜多遠、指歪幾度、硬幣、寫的話 */
export interface SoloDone { c?: number; pct?: number; ms?: number; snd?: number[]; km?: number; off?: number; coin?: string; t?: string; pic?: boolean; /** 拼圖換了幾次 */ got?: number; /** 照片是橫的 */ wide?: boolean }
export interface SoloLetter { /** 開頭那句 */ o: number; k: SoloTaskId; /** 顏色、要說的話，第幾個 */ n: number; /** 沒做是 undefined，跳過是 0 */ star?: number; seen?: boolean; r?: SoloDone; at?: string; la?: number; ln?: number; /** 行程上的那一站 */ ev?: string }
/** 一題：a 答案、o 六個選項、c 三封信的線索是第幾條、x 劃掉的 */
export interface SoloAsk { s: SoloSlot; a: string; o: string[]; c: number[]; x: string[]; won?: boolean }
export interface SoloDay { d: string; q: SoloAsk[]; l: SoloLetter[]; swap: number; /** 今天把「補拍他的底片」換掉了 */ nofilm?: boolean; /** 拍完還想拍的底片，沒有星星 */ more?: SoloLetter[]; say: string; done: boolean }
export interface SoloMail { t: string; from: string; d: string }
export interface SoloGame { v: 1; city: string; name: string; mood: number; /** 哪天開始、行程最後一天 */ start: string; last: string; /** 這趟打算猜幾樣 */ plan: number; on: Record<SoloSlot, string>; order: SoloSlot[]; days: SoloDay[]; film?: boolean; bye?: string; end?: string; /** 上一趟寄來的信 */ mail?: SoloMail; mailed?: string }

export type Rand = () => number
const pick = <T>(l: T[], r: Rand) => l[Math.floor(r() * l.length)]
export const shuffle = <T>(l: T[], r: Rand): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
export const LETTERS = 3
export const MAX_SWAP = 2

/** 湊得出一題的三條線索：每一條都少不得（少了它會多一個答案），而且被排除的東西夠當另外五個選項 */
export function triples(s: SoloSlot, a: string): number[][] {
  const { clues } = soloPart(s), ok = clues.map((c, i) => c.fit.includes(a) ? i : -1).filter(i => i >= 0), out: number[][] = []
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) for (let k = j + 1; k < ok.length; k++) {
    const t = [ok[i], ok[j], ok[k]]
    if (t.every(c => only(s, t, c).length) && outOf(s, t).length >= 5) out.push(t)
  }
  return out
}
/** 只有這一條線索排除得掉的 */
const only = (s: SoloSlot, t: number[], c: number) => soloPart(s).items.filter(x => t.every(k => soloPart(s).clues[k].fit.includes(x) === (k !== c)) && clear(s, t, x))
/** 至少被一條線索排除的。說不準的（skip）不當選項 */
const outOf = (s: SoloSlot, t: number[]) => soloPart(s).items.filter(x => t.some(k => !soloPart(s).clues[k].fit.includes(x)) && clear(s, t, x))
const clear = (s: SoloSlot, t: number[], x: string) => !t.some(k => soloPart(s).clues[k].skip?.includes(x))
/** 「不是某某」的線索太多會太好猜，能少就少 */
const plainNo = (s: SoloSlot, t: number[]) => t.filter(c => soloPart(s).clues[c].fit.length === soloPart(s).items.length - 1).length
export function ask(s: SoloSlot, a: string, r: Rand): SoloAsk {
  const all = triples(s, a), few = Math.min(...all.map(t => plainNo(s, t)))
  const c = shuffle(pick(all.filter(t => plainNo(s, t) <= Math.max(1, few)), r), r)
  // 每少一條就會留下來的那一個一定要在選項裡，少收一封信才真的猜不準
  const need = c.map(k => pick(only(s, c, k), r))
  return { s, a, o: shuffle([a, ...need, ...shuffle(outOf(s, c).filter(x => !need.includes(x)), r).slice(0, 2)], r), c, x: [] }
}

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
/** 一晚猜一樣，最多五樣；天數少就一晚猜兩樣 */
export const planOf = (start: string, last: string) => Math.max(1, Math.min(SOLO_PARTS.length, 2 * (days(start, last) + 1)))
export function newSolo(o: { city: string; name: string; mood: number; start: string; last: string }, r: Rand = Math.random): SoloGame {
  // 斗笠是我自己戴的，他戴別的才分得出誰是誰；選項裡還是會有
  const on = Object.fromEntries(SOLO_PARTS.map(p => [p.s, pick(p.items.filter(x => x !== 'bamboo'), r)])) as Record<SoloSlot, string>
  return { v: 1, ...o, plan: planOf(o.start, o.last), on, order: SOLO_PARTS.map(p => p.s), days: [] }
}
const asked = (g: SoloGame) => g.days.flatMap(d => d.q)
/** 今天要猜哪幾樣：剩下的平均分給剩下的日子，中間有一天沒玩也追得回來 */
export function slotsFor(g: SoloGame, date: string): SoloSlot[] {
  const had = asked(g).map(q => q.s), left = g.plan - had.length, rest = Math.max(1, days(date, g.last) + 1)
  return left <= 0 ? [] : g.order.filter(s => !had.includes(s)).slice(0, Math.min(2, Math.ceil(left / rest)))
}
export const newDay = (g: SoloGame, date: string, r: Rand = Math.random): SoloDay => ({ d: date, q: slotsFor(g, date).map(s => ask(s, g.on[s], r)), l: [], swap: 0, say: '', done: false })
/** 猜完了，可以去見他 */
export const canMeet = (g: SoloGame, date: string) => !g.end && !g.days.some(d => !d.done) && (asked(g).length >= g.plan || date > g.last || (date === g.last && g.days.some(d => d.d === date)))

export interface TaskAt { hour: number; /** 知道上一站和這一站在哪裡，而且夠遠 */ gap: boolean; sensor: boolean }
/** 底片以外要拍照的，一天最多一個 */
const PHOTO: SoloTaskId[] = ['color', 'flip', 'where', 'hide', 'puzzle']
/** 抽一個挑戰：每天一定有一張底片要補拍，排在第幾封隨機；其他的今天出過的不要，整趟出過的少抽一點。要拍照的一天最多兩個 */
export function drawTask(g: SoloGame, day: SoloDay, at: TaskAt, not: SoloTaskId[] = [], r: Rand = Math.random): SoloTaskId {
  const fits = SOLO_TASKS.map(t => t.id).filter(id => id === 'shoot' ? false : id === 'say' ? g.mood === 2 : id === 'coin' ? g.mood > 0 && at.hour >= 7 && at.hour < 16 : id === 'point' ? at.gap && at.sensor : id === 'far' ? at.gap : !(PHOTO.includes(id) && day.l.some(l => PHOTO.includes(l.k))))
  const today = [...day.l.map(l => l.k), ...not], fresh = fits.filter(id => !today.includes(id)), used = (id: SoloTaskId) => g.days.flatMap(d => d.l).filter(l => l.k === id).length
  // 熱鬧一點：一天一定有一次開口
  if (g.mood === 2 && fresh.includes('say') && day.l.length === LETTERS - 1) return 'say'
  // 剩幾封可以放底片，越後面越一定
  const room = LETTERS - day.l.length - (g.mood === 2 && fresh.includes('say') ? 1 : 0)
  if (!day.nofilm && !today.includes('shoot') && r() * room < 1) return 'shoot'
  const least = Math.min(...fresh.map(used))
  return pick(fresh.filter(id => used(id) === least), r)
}
export const newLetter = (g: SoloGame, k: SoloTaskId, r: Rand = Math.random): Pick<SoloLetter, 'o' | 'k' | 'n'> => {
  const had = g.days.flatMap(d => [...d.l, ...d.more || []]), fresh = SOLO_OPEN.map((_, i) => i).filter(i => !had.some(l => l.o === i)), seen = (i: number) => had.some(l => l.k === k && l.n === i), n = Array.from({ length: k === 'say' ? SOLO_SAYS.length : k === 'shoot' ? SOLO_FRAMES.length : SOLO_COLORS.length }, (_, i) => i), left = n.filter(i => !seen(i))
  return { o: pick(fresh.length ? fresh : SOLO_OPEN.map((_, i) => i), r), k, n: pick(left.length ? left : n, r) }
}
/** 還沒拍過的底片題目 */
export const filmLeft = (g: SoloGame) => { const had = g.days.flatMap(d => [...d.l, ...d.more || []]).filter(l => l.k === 'shoot').map(l => l.n); return SOLO_FRAMES.map((_, i) => i).filter(i => !had.includes(i)) }
/** 今天的底片拍過了（或換掉了），還有題目，就能再補拍 */
export const canFilm = (g: SoloGame, d?: SoloDay) => !!d && !g.end && (d.nofilm || d.l.some(l => l.k === 'shoot' && l.star !== undefined)) && filmLeft(g).length > 0
/** 多拍的照片存在第幾格，跟三封信的分開 */
export const MORE = 10
/** 第 i 封信的內容：一句日記，再加每一題的線索 */
export const letterText = (d: SoloDay, i: number) => [...(d.l[i] ? [SOLO_OPEN[d.l[i].o]] : []), ...d.q.map(q => soloPart(q.s).clues[q.c[i]].t)]
/** 揭曉時說明：一條一條看，剩下哪幾個 */
export function whyOf(q: SoloAsk, name: (id: string) => string): string[] {
  let left = q.o
  return q.c.map((c, i) => { const k = soloPart(q.s).clues[c]; left = left.filter(x => k.fit.includes(x)); return `第${'一二三'[i]}封：${k.w}，剩下${left.map(name).join('、')}。` })
}

export const nightStars = (d: SoloDay) => d.done ? d.q.reduce((a, q) => a + (q.won ? 3 : 1), 0) : 0
export const dayStars = (d: SoloDay) => d.l.reduce((a, l) => a + (l.star || 0), 0) + nightStars(d)
export const soloStars = (g: SoloGame) => g.days.reduce((a, d) => a + dayStars(d), 0)
/** 打算猜的都猜到了 */
export const allSeen = (g: SoloGame) => asked(g).filter(q => q.won).length >= g.plan
/** 每一站的小挑戰都沒跳過 */
export const noSkip = (g: SoloGame) => g.days.length > 0 && g.days.every(d => d.l.length === LETTERS && d.l.every(l => (l.star || 0) > 0))

export function soloFactOf(g: SoloGame): SoloFact {
  const at = (s: SoloSlot) => { const i = g.days.findIndex(d => d.q.some(q => q.s === s)); return { day: i < 0 ? 0 : days(g.start, g.days[i].d) + 1, won: g.days[i]?.q.find(q => q.s === s)?.won } }
  return { b: 'solo', t: '昨天的旅人', d: g.end || g.last, from: g.start, c: g.city, p: g.name, ok: allSeen(g), got: SOLO_PARTS.map(p => at(p.s).won ? 2 : at(p.s).day ? 1 : 0), day: SOLO_PARTS.map(p => at(p.s).day), on: SOLO_PARTS.map(p => g.on[p.s]), stars: soloStars(g) }
}
/** 這趟拿到的成就 */
export const soloHits = (g: SoloGame): Partial<Record<'yesterday' | 'noskip' | 'seethru' | 'mailed', string>> => ({
  ...(g.mailed ? { mailed: g.mailed } : {}), ...(g.end ? { yesterday: g.end, ...(noSkip(g) ? { noskip: g.end } : {}), ...(allSeen(g) ? { seethru: g.end } : {}) } : {}),
})

// ---- 位置 ----
export interface Spot { la: number; ln: number }
export const gapKm = (a: Spot, b: Spot) => distanceKm({ lat: a.la, lng: a.ln }, { lat: b.la, lng: b.ln }) || 0
/** 從 a 看 b 在哪個方向，北邊是 0、東邊是 90 */
export function bearing(a: Spot, b: Spot): number {
  const R = Math.PI / 180, y = Math.sin((b.ln - a.ln) * R) * Math.cos(b.la * R), x = Math.cos(a.la * R) * Math.sin(b.la * R) - Math.sin(a.la * R) * Math.cos(b.la * R) * Math.cos((b.ln - a.ln) * R)
  return (Math.atan2(y, x) / R + 360) % 360
}
export const angleOff = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180)
export const kmText = (k: number) => k < 1 ? `${Math.round(k * 100) * 10} 公尺` : `${k < 10 ? k.toFixed(1) : Math.round(k)} 公里`

/** 讀回來的進度；壞掉或舊格式就當沒有 */
export function readSolo(raw: unknown): SoloGame | null {
  const g = raw as SoloGame | null
  if (!g || g.v !== 1 || typeof g.start !== 'string' || typeof g.last !== 'string' || !Array.isArray(g.days) || !g.on) return null
  const good = SOLO_PARTS.every(p => p.items.includes(g.on[p.s])) && g.days.every(d => Array.isArray(d.q) && Array.isArray(d.l) && d.q.every(q => soloPart(q.s) && q.c.every(c => soloPart(q.s).clues[c])))
  // 端一杯茶拿掉了，還沒做的換成速寫
  if (good) for (const d of g.days) for (const l of d.l) if (l.k === 'tea' && l.star === undefined) l.k = d.l.some(x => x.k === 'sketch') ? 'hide' : 'sketch'
  return good ? g : null
}
