/** 偵探任務（一般版）：出題、誰保管什麼、算星星。純函式，案子的內容在 src/data/secretCases.ts */
import { CASES } from '../data/secretCases'
import type { Secrets, SecretDay, SecretEnv } from './secret'

/** 證物一的圖：p 是條件一（0、1）；off 腳印從尺的哪裡開始、gl 暗號的符號怎麼配 */
export interface CaseClue { p: number; off: number; gl: number[] }
/** c 誰、h 哪裡、liar 第幾個證人說謊、fl 哪一種破綻、ord 三句話的順序（d 在做什麼、q 那個人、w 地方） */
export interface CaseTruth { c: number; h: number; liar: number; fl: number; ord: string }
export const API = 'api'
type Rand = () => number
const at = (n: number, r: Rand) => Math.floor(r() * n) % n

/** 第 w 個證人說的三句話。說謊的人：人和地方都說反，自己在做什麼也是編的 */
export function testimony(k: number, t: CaseTruth, w: number): string[] {
  const c = CASES[k], f = w === t.liar ? 1 : 0, fl = c.fl[t.fl]
  const say: Record<string, string> = { d: f ? fl.f : fl.t, q: c.who[c.sus[t.c][2] ^ f], w: c.where[c.loc[t.h][2] ^ f] }
  return [...t.ord].map(x => say[x])
}
export interface CaseDeal { truth: CaseTruth; wit: string[]; mine: string; env: Record<string, SecretEnv> }
/** 兩個人玩時，另一個證人由阿琵演 */
export function dealCase(k: number, players: string[], r: Rand = Math.random): CaseDeal {
  const c = CASES[k], who = [...players]
  for (let i = who.length - 1; i > 0; i--) { const j = at(i + 1, r); [who[i], who[j]] = [who[j], who[i]] }
  const wit = players.length < 3 ? (at(2, r) ? [who[0], API] : [API, who[0]]) : who.slice(0, 2)
  const truth: CaseTruth = { c: at(4, r), h: at(4, r), liar: at(2, r), fl: at(3, r), ord: ['dqw', 'qdw', 'qwd'][at(3, r)] }
  const gl = [0, 1, 2, 3, 4, 5, 6]
  for (let i = 6; i > 0; i--) { const j = at(i + 1, r); [gl[i], gl[j]] = [gl[j], gl[i]] }
  const clue: CaseClue = { p: c.sus[truth.c][1], off: 1 + at(4, r), gl }
  const lines = (w: number) => Object.fromEntries(testimony(k, truth, w).map((t, i) => [`l${i}`, t]))
  return { truth, wit, mine: c.mine[c.loc[truth.h][1]], env: { '0': { clue: JSON.stringify(clue) }, '1': lines(0), '2': lines(1), '3': { w: c.fl[truth.fl].w }, z: { truth: JSON.stringify(truth) } } }
}

const parse = (s: string | undefined): Record<string, unknown> | null => { try { const v = JSON.parse(s || ''); return v && typeof v === 'object' ? v : null } catch { return null } }
const small = (v: unknown, n: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : 0
export function readClue(e?: SecretEnv): CaseClue | null {
  const x = parse(e?.clue)
  if (!x) return null
  const gl = Array.isArray(x.gl) ? x.gl.map(v => small(v, 7)) : []
  return { p: small(x.p, 2), off: small(x.off, 5), gl: gl.length === 7 ? gl : [0, 1, 2, 3, 4, 5, 6] }
}
export function readTruth(e?: SecretEnv): CaseTruth | null {
  const x = parse(e?.truth)
  return x && { c: small(x.c, 4), h: small(x.h, 4), liar: small(x.liar, 2), fl: small(x.fl, 3), ord: ['dqw', 'qdw', 'qwd'].includes(String(x.ord)) ? String(x.ord) : 'dqw' }
}
export const readSay = (e?: SecretEnv) => [0, 1, 2].map(i => String(e?.[`l${i}`] || '').slice(0, 60)).filter(Boolean)
export const readSky = (e?: SecretEnv) => (['moon', 'rain', 'snow'] as const).find(w => w === e?.w)

// ---- 誰保管什麼 ----
export type Item = 'pic' | 'photo' | 'sheet' | 'mine'
export const detectives = (d: SecretDay) => d.players.filter(u => !d.wit?.includes(u))
/** 偵探越多，東西分得越開，要說出來才拼得起來。不保管的人只能聽 */
export function holds(d: SecretDay, uid: string): Item[] {
  const l = detectives(d), i = l.indexOf(uid)
  if (i < 0) return []
  return ([
    [['pic', 'photo', 'sheet', 'mine']],
    [['pic', 'photo', 'mine'], ['pic', 'photo', 'sheet']],
    [['pic', 'photo'], ['sheet', 'photo'], ['mine', 'photo']],
    [['pic'], ['sheet'], ['mine'], ['photo']],
  ] as Item[][][])[l.length - 1]?.[i] || []
}
export const keepers = (d: SecretDay, x: Item) => detectives(d).filter(u => holds(d, u).includes(x))

// ---- 結算 ----
/** 答案：誰、哪裡、哪個證人說謊、哪一句、跟什麼對不起來（0 圖、1 照片、2 現場資料、3 自己看到的） */
export const CASE_QS = 5
export const broke = (k: number, t: CaseTruth, a: number[]) => a[2] === t.liar && t.ord[a[3]] === 'd' && (a[4] === 1 || (a[4] === 2 && !!CASES[k].fl[t.fl].s))
const more = (n: number, of: number) => n * 2 > of
/** ans 真相：誰、哪裡，第幾個。票根要寫 */
export interface CaseResult { who: string[]; hit: Record<string, boolean>; done: Record<string, boolean>; ans?: number[] }
/** 破案：過半的偵探前兩題都答對 */
export const solved = (d: SecretDay) => { const l = detectives(d); return more(l.filter(u => d.end?.done[u]).length, l.length) }
export function settleCase(d: SecretDay, s: Secrets, add: (u: string, n: number, t: string) => void): CaseResult {
  const k = d.k ?? 0, t = readTruth(s.env?.z), dets = detectives(d), got = CASES[k].got
  if (!t) return { who: [], hit: {}, done: {} }
  const ans = (u: string): number[] => s.votes[u]?.a || [], count = (f: (a: number[]) => boolean) => dets.filter(u => f(ans(u))).length
  const liar = d.wit?.[t.liar] || API, honest = d.wit?.[1 - t.liar] || API
  const caught = more(count(a => a[2] === t.liar), dets.length), anyBroke = count(a => broke(k, t, a)) > 0
  const done: Record<string, boolean> = {}
  for (const u of dets) {
    const a = ans(u)
    if (a[0] === t.c) add(u, 2, got[0])
    if (a[1] === t.h) add(u, 2, got[1])
    if (a[2] === t.liar) add(u, 1, '抓到說謊的人')
    if (broke(k, t, a)) add(u, 1, '論破')
    done[u] = a[0] === t.c && a[1] === t.h
  }
  const solved = more(count(a => a[0] === t.c && a[1] === t.h), dets.length)
  if (d.players.includes(liar)) {
    if (!caught) add(liar, 3, '說謊沒被發現')
    if (!anyBroke) add(liar, 1, '沒被論破')
    done[liar] = !caught
  }
  if (d.players.includes(honest)) {
    if (more(count(a => a[0] === t.c), dets.length)) add(honest, 2, got[0])
    if (more(count(a => a[1] === t.h), dets.length)) add(honest, 2, got[1])
    if (caught) add(honest, 1, '大家相信你')
    done[honest] = solved
  }
  return { who: [liar], hit: { [liar]: caught }, done, ans: [t.c, t.h] }
}
