/**
 * 長篇劇本殺：一趟旅行玩一本，四個角色、六章，分 3 到 6 天。存取在 src/services/longGame.ts，內容在 src/data/longBooks/。
 *
 * 內容分成一包一包：每一章兩包（信和本子、文件和東西），每天最後一包是晚上（聊天、檢查、郵票）。
 * 時間到了自己打開，按「到了」或「現在打開」會提早。每支手機各自往下讀，讀到哪裡只存在自己的手機。
 */
import { LONG_DAYS, longGuess, type LongId, type LongPlay } from '../../shared/longBook'

export type LongPhase = 'play' | 'reveal' | 'done'
/** 最後一晚的結果。g：每個角色每題選第幾個，一個角色一串字，跟自己有關的那題是 - */
export interface LongEnd { g: string[]; ok: number; star: number[]; chk: number; d: string }
export interface LongGame {
  v: number
  id: LongId
  /** 請 Claude 寫的整本 */
  own?: string
  by: string
  /** 真人，最多四個 */
  players: string[]
  names: Record<string, string>
  /** 四個角色各是誰演，空的是程式演 */
  cast: string[]
  days: number
  /** 第一天是哪一天 */
  start: string
  city: string
  /** 提早打開到第幾包。時間到的不用存 */
  open: number
  /** 第幾件東西，說了哪一句。說了不能改 */
  said: Record<string, number>
  chk: Record<string, number>
  voted: string[]
  phase: LongPhase
  quit?: boolean
  end?: LongEnd
}
export const LONG_DOC = /^_long[1-9]$/
export const MAX_LONG = 9
export const ROLES = [0, 1, 2, 3]
export const CHAPTERS = '一二三四五六'

// ---- 讀進來 ----
const strs = (v: unknown, n: number) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, n) : []
const nums = (v: unknown, max: number) => v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter((x): x is [string, number] => Number.isInteger(x[1]) && x[1] >= 0 && x[1] < max)) : {}
/** 旅伴的手機寫的，格式不對就不要 */
export function readLong(raw: unknown): LongGame | null {
  const d = raw as Partial<LongGame> | null | undefined
  if (!d || typeof d !== 'object' || !['photo', 'inn', 'rain', 'w'].includes(d.id as string) || !LONG_DAYS[d.days as number] || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.start))) return null
  const players = strs(d.players, 4), cast = Array.isArray(d.cast) ? d.cast.slice(0, 4).map(u => players.includes(u) ? u : '') : []
  if (!players.length || cast.length < 4) return null
  const e = d.end, end = e && Array.isArray(e.g) && e.g.length === 4 ? { g: e.g.map(String), ok: Number(e.ok) || 0, star: ROLES.map(r => Number(e.star?.[r]) || 0), chk: Number(e.chk) || 0, d: String(e.d || '') } : undefined
  return {
    v: 1, id: d.id!, ...(typeof d.own === 'string' && d.own ? { own: d.own } : {}), by: String(d.by || ''), players, cast,
    names: Object.fromEntries(players.map(u => [u, String(d.names?.[u] || '旅伴').slice(0, 40)])), days: d.days!, start: d.start!, city: String(d.city || '').slice(0, 24),
    open: Math.max(0, Math.min(18, Number(d.open) || 0)), said: nums(d.said, 2), chk: nums(d.chk, 4), voted: strs(d.voted, 4),
    phase: d.phase === 'done' && end ? 'done' : d.phase === 'reveal' ? 'reveal' : 'play', ...(d.quit ? { quit: true } : {}), ...(end ? { end } : {}),
  }
}

// ---- 一包一包 ----
export interface Pack { d: number; k: 'book' | 'find' | 'night'; cs: number[]; /** 幾點自己打開，從早上算的分鐘 */ at: number }
export function packsOf(days: number): Pack[] {
  return LONG_DAYS[days].flatMap((cs, d): Pack[] => [
    ...cs.flatMap((c, i): Pack[] => [{ d, k: 'book', cs: [c], at: (i ? 14 : 8) * 60 }, { d, k: 'find', cs: [c], at: i ? 16 * 60 + 30 : (cs.length > 1 ? 11 : 13) * 60 }]),
    { d, k: 'night', cs, at: (cs.length > 1 ? 19 : 18) * 60 },
  ])
}
export const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
const DAY = 86_400_000
/** 今天是第幾天，從 0 算；還沒開始是負的 */
export function dayIndex(g: Pick<LongGame, 'start'>, now: Date): number {
  const [y, m, d] = g.start.split('-').map(Number)
  return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / DAY)
}
/** 現在打開到第幾包。clocked 是照時間打開，試玩不照時間；還沒開始的那天是 0，只看得到人設 */
export function openCount(g: LongGame, now: Date, clocked = true): number {
  if (g.phase !== 'play') return packsOf(g.days).length
  if (!clocked) return Math.max(1, g.open)
  const d = dayIndex(g, now), m = now.getHours() * 60 + now.getMinutes()
  return Math.max(d < 0 ? 0 : 1, g.open, packsOf(g.days).filter(p => p.d < d || (p.d === d && p.at <= m)).length)
}
/** 按了「到了」：今天的下一包提早打開，晚上的不算 */
export function arriveOpens(g: LongGame, now: Date): number {
  const n = openCount(g, now), p = packsOf(g.days)[n]
  return g.phase === 'play' && !g.quit && p && p.d === dayIndex(g, now) && p.k !== 'night' ? n + 1 : 0
}

// ---- 一步一步 ----
export type LongStep =
  | { k: 'film'; id: string; d: number; c: number }
  | { k: 'meet' | 'day' | 'letter' | 'docs' | 'wait' | 'end' | 'result' | 'reward' | 'truth'; d: number; c: number }
  | { k: 'role' | 'book' | 'final'; d: number; c: number; r: number }
  | { k: 'item' | 'check'; d: number; c: number; n: number }
  | { k: 'talk' | 'stamp'; d: number; c: number; cs: number[] }
/** 每一步加上它在第幾包，-1 是出發前就能看的；after 是揭曉後才看得到 */
export type LongAt = LongStep & { p: number; after?: boolean }

/** 從頭到尾要看的每一步。here 是這支手機上的角色（輪流傳一支時是全部真人） */
export function stepsOf(b: LongPlay, g: Pick<LongGame, 'days' | 'cast'>, here: number[]): LongAt[] {
  const out: LongAt[] = [{ k: 'film', id: 'open', d: 0, c: 0, p: -1 }, { k: 'meet', d: 0, c: 0, p: -1 }, ...here.map(r => ({ k: 'role' as const, d: 0, c: 0, r, p: -1 }))]
  const packs = packsOf(g.days), some = g.cast.some(u => !u)
  packs.forEach(({ d, k, cs }, p) => {
    const add = (s: LongStep) => { out.push({ ...s, p }) }, c = cs[0]
    if (k === 'book') {
      if (c === LONG_DAYS[g.days][d][0]) add({ k: 'day', d, c })
      add({ k: 'film', id: `c${c}`, d, c }); add({ k: 'letter', d, c })
      for (const r of here) add({ k: 'book', d, c, r })
    } else if (k === 'find') {
      add({ k: 'docs', d, c })
      b.items.forEach((x, n) => { if (x.ch === c) add({ k: 'item', d, c, n }) })
    } else {
      const z = cs[cs.length - 1]
      if (some) add({ k: 'talk', d, c: z, cs })
      b.checks.forEach((x, n) => { if (cs.includes(x[0])) add({ k: 'check', d, c: x[0], n }) })
      if (cs.some(x => x < 5)) add({ k: 'stamp', d, c: z, cs: cs.filter(x => x < 5) })
    }
  })
  const e = { d: g.days - 1, c: 5, p: packs.length - 1 }
  for (const r of here) out.push({ k: 'final', r, ...e })
  out.push({ k: 'wait', ...e }, { k: 'film', id: 'fin', ...e, after: true })
  for (const k of ['end', 'result', 'reward', 'truth'] as const) out.push({ k, ...e, after: true })
  return out
}
/** 可以看到第幾步（不含） */
export const readable = (l: LongAt[], open: number, phase: LongPhase) => { const i = l.findIndex(s => s.p >= open || (s.after && phase !== 'done')); return i < 0 ? l.length : i }

// ---- 算分 ----
const voters = (q: number) => ROLES.filter(r => r !== q)
export const chapterRight = (b: LongPlay, chk: Record<string, number>, c: number) => b.checks.filter((x, n) => x[0] === c && chk[n] === x[3]).length
/** 郵票：0 還沒走到，1 走完，2 那一章全對。第六章看結局 */
export const stampsOf = (b: LongPlay, g: Pick<LongGame, 'chk' | 'end'>, done: number[]) => b.ch.map((_, c) => c === 5 ? g.end ? g.end.ok >= b.end.need ? 2 : 1 : 0 : done.includes(c) ? chapterRight(b, g.chk, c) === b.checks.filter(x => x[0] === c).length ? 2 : 1 : 0)
export const wonLong = (b: LongPlay, g: Pick<LongGame, 'end'>) => (g.end?.ok || 0) >= b.end.need

/** 沒有真人演的、沒作答的角色，由程式照「一般仔細」作答 */
export function settleLong(b: LongPlay, g: LongGame, votes: Record<string, number[] | undefined>, date: string, R: () => number = Math.random): LongEnd {
  const auto = longGuess({ M: b.M, p: .6, share: .5, plan: LONG_DAYS[g.days], said: b.items.map((_, n) => g.said[n] ?? 0), here: ROLES, R })
  const pick = (r: number, q: number) => { const v = votes[g.cast[r]]?.[q]; return v !== undefined && v >= 0 && v < 4 ? v : auto[r][q] }
  const star = [0, 0, 0, 0]
  let ok = 0
  b.finals.forEach((f, q) => {
    const v = voters(q), c = v.filter(r => pick(r, q) === f.a)
    if (c.length * 2 > v.length) ok++
    for (const r of c) star[r] += b.know[q]?.includes(r) ? 1 : 2
    if (q < 4) star[q] += v.length - c.length
  })
  return { g: ROLES.map(r => b.finals.map((_, q) => q === r ? '-' : pick(r, q)).join('')), ok, star, chk: b.checks.filter((c, n) => g.chk[n] === c[3]).length, d: date }
}

// ---- 文字 ----
/** 角色說的話和真相；真話沒有 real */
export const talkOf = (t: string) => { const [say, real] = t.replace(/^-/, '').split('|'); return { say, real: t[0] === '-' ? real : undefined } }
export interface BookPart { /** n 現在、p 以前、l 後來；沒有分時間是空的 */ k: '' | 'n' | 'p' | 'l'; when: string; lines: { t: string; shy: boolean }[] }
/** 故事裡這一章是什麼時候，例如「二十年前，第三天」 */
export const thenOf = (b: LongPlay, c: number) => b.era ? `${b.ago}，${b.ch[c].when.replace(/^.*，/, '')}` : ''
/** 一個角色的一章，照時間分開：每換一次時間就是一張紙 */
export function bookParts(b: LongPlay, r: number, c: number): BookPart[] {
  const times = b.tl?.[r][c] || b.era?.[r][c].split('').map(e => e === 'n' ? '現在' : e === 'p' ? thenOf(b, c) : `後來這${b.ago?.replace(/前$/, '')}`)
  const past = [...new Set((b.tl || []).flat(2))].filter(t => !/現在|今天/.test(t))
  const kind = (t: string): BookPart['k'] => /現在|今天/.test(t) ? 'n' : b.tl ? past.indexOf(t) % 2 ? 'l' : 'p' : /^後來/.test(t) ? 'l' : 'p'
  const out: BookPart[] = []
  b.books[r][c].forEach((raw, i) => {
    const when = times?.[i] || ''
    if (!out.length || out[out.length - 1].when !== when) out.push({ k: when ? kind(when) : '', when, lines: [] })
    out[out.length - 1].lines.push({ t: raw.replace(/^[*!]+/, ''), shy: /^\*?!/.test(raw) })
  })
  return out
}
/** 把故事裡的 {城} 換成這趟的城市 */
export const inLongCity = (b: LongPlay, city: string): LongPlay => JSON.parse(JSON.stringify(b).replace(/\{城\}/g, JSON.stringify(city || '這座城市').slice(1, -1)))
