/**
 * 接頭：每人一組 PIN 和半張票根，找出真的隊友，拿到他的 PIN。純函式，題庫在 src/data/secretPin.ts。
 * 三、四個人有一個間諜，五、六個人有兩個，間諜互相不知道。
 */
import { PIN_FACTS, PIN_PAIRS, PIN_SIGNS } from '../data/secretPin'
import type { SecretDay, SecretHand, Secrets } from './secret'

type Rand = () => number
type Add = (u: string, n: number, t: string) => void
const at = (n: number, r: Rand) => Math.floor(r() * n) % n

/** f 兩個共同祕密（間諜的有一個是假的，自己不知道是哪個）；c 暗號：哪一種、第幾組、報哪個數字；k 知不知道怎麼回；e 票根撕開的地方、l 三條線的高度 */
export interface PinHand { f: number[]; c: number[]; k: boolean; e: number[]; l: number[] }
const whole = (v: unknown, min: number, max: number, no: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : no
const row = (v: unknown, n: number, min: number, max: number, no: (i: number) => number) => Array.from({ length: n }, (_, i) => whole(Array.isArray(v) ? v[i] : undefined, min, max, no(i)))
/** 票根撕開的地方九格、三條線的高度：畫圖只用這兩個整理過的數字 */
export const ticketEdge = (v: unknown) => row(v, 9, -16, 16, () => 0)
export const ticketLines = (v: unknown) => row(v, 3, 0, 108, i => [24, 50, 76][i])
/** 手牌是發牌的人寫的，接頭那一格讀進來先整理成固定範圍的整數 */
export function readHand(v: unknown): SecretHand {
  const h = v as SecretHand
  if (!h.pin) return h
  const p = h.pin as unknown as Record<string, unknown>, kind = whole(Array.isArray(p.c) ? p.c[0] : 0, 0, 2, 0)
  return { ...h, pin: {
    f: row(p.f, 2, 0, PIN_FACTS.length - 1, i => i), k: p.k === true, e: ticketEdge(p.e), l: ticketLines(p.l),
    c: [kind, whole(Array.isArray(p.c) ? p.c[1] : 0, 0, [PIN_PAIRS.length, 5, PIN_SIGNS.length][kind] - 1, 0), whole(Array.isArray(p.c) ? p.c[2] : 2, 2, 9, 2)],
  } }
}
export const spiesIn = (n: number) => n > 4 ? 2 : 1

/** spies 已經抽好的間諜 */
export function dealPin(players: string[], spies: string[], r: Rand): Record<string, { spy: boolean; slot: string; pin: PinHand }> {
  const facts = PIN_FACTS.map((_, i) => i).sort((a, b) => a - b), take = () => facts.splice(at(facts.length, r), 1)[0]
  const real = [take(), take()], kind = at(3, r), c = [kind, at([PIN_PAIRS.length, 5, PIN_SIGNS.length][kind], r), 2 + at(8, r)]
  const e = Array.from({ length: 9 }, (_, i) => (i % 2 ? -1 : 1) * (4 + at(8, r))), l = [24, 50, 76].map(y => y + at(9, r) - 4)
  // 兩個間諜的票根壞在不同地方，並排起來也對不上
  const cut = 2 + at(3, r), flaw = at(2, r), pins = new Set<string>()
  while (pins.size < players.length) pins.add(String(1000 + at(9000, r)))
  const pin = [...pins]
  return Object.fromEntries(players.map((u, i) => {
    const s = spies.indexOf(u), h: PinHand = { f: [...real], c, k: true, e: [...e], l: [...l] }
    if (s >= 0) {
      h.f[at(2, r)] = take()
      h.k = r() < .4
      if ((flaw + s) % 2) h.l[(cut + s) % 3] += 9; else h.e[cut + s * 2] = Math.abs(e[cut + s * 2]) < 7 ? e[cut + s * 2] * -1 + Math.sign(-e[cut + s * 2]) * 4 : -e[cut + s * 2]
    }
    return [u, { spy: s >= 0, slot: pin[i], pin: h }]
  }))
}

/** 暗號：a 你要做什麼、b 隊友會怎麼回；me、it、no 是對話裡的字（範例行程用） */
export function codeOf(c: number[]) {
  const [k, i, n] = c
  if (k === 1) {
    const sum = 11 + i
    return { k: '報數字', a: `對他說「${n}」`, b: `回「${sum - n}」，兩個加起來是 ${sum}`, me: `${n}。`, it: `${sum - n}。`, no: `${sum - n === n + 1 ? n + 2 : n + 1}？你在數什麼？` }
  }
  const [a, b, no] = (k ? PIN_SIGNS : PIN_PAIRS)[i] || PIN_PAIRS[0]
  return k ? { k: '比動作', a: `在他面前${a}`, b, me: `（你${a}）`, it: `（他${b}）`, no: `（他${no}）` } : { k: '接下半句', a: `對他說「${a}」`, b: `接「${b}」`, me: `${a}。`, it: `${b}。`, no: `${no}？` }
}

/** 輸入的是不是那個人真的 PIN。間諜的 PIN 是假的，騙到間諜的也不算 */
export function pinHit(u: string, s: Secrets): boolean {
  const v = s.votes[u], h = v?.who && v.who !== u ? s.hands[v.who] : undefined
  return !!h && !h.spy && !!v.task && v.task === h.slot
}
export const spiesOf = (s: Secrets) => Object.keys(s.hands).filter(u => s.hands[u].spy)

/** 找對隊友 2、互相接頭再加 1；間諜騙到 PIN 3；間諜拿到假的，騙過他的人 1 */
export function settlePin(d: SecretDay, s: Secrets, add: Add): { who: string[]; done: Record<string, boolean>; hit: Record<string, boolean> } {
  const who = spiesOf(s).filter(u => d.players.includes(u)), done: Record<string, boolean> = {}, hit: Record<string, boolean> = Object.fromEntries(d.players.map(u => [u, false]))
  const shield = (u: string) => s.cards[u]?.id === 'shield', to = (u: string) => s.votes[u]?.who || '', fooled = new Set<string>()
  for (const u of d.players) {
    const ok = pinHit(u, s)
    if (!who.includes(u)) {
      done[u] = ok
      if (ok) add(u, 2, '找對隊友')
      if (ok && to(to(u)) === u && pinHit(to(u), s)) add(u, 1, '互相接頭成功')
      continue
    }
    done[u] = ok && !shield(to(u))
    if (done[u]) { hit[to(u)] = true; add(u, 3, '騙到 PIN') } else if (shield(u)) add(u, 1, '護身罩')
    if (!ok && s.votes[u]?.task && d.players.includes(to(u)) && !who.includes(to(u))) fooled.add(to(u))
  }
  for (const u of fooled) add(u, 1, '騙過間諜')
  return { who, done, hit }
}
/** 過半的隊員找對人，就是接頭成功 */
export function pinWon(d: SecretDay): boolean {
  const crew = d.players.filter(u => !d.end?.who.includes(u))
  return crew.filter(u => d.end?.done[u]).length * 2 >= crew.length
}
/** 第幾個共同祕密看得到了。補給箱的人，第一封打開後就先看到第二個 */
export const factsOn = (d: SecretDay, uid: string, h: SecretHand) => (h.pin?.f || []).filter((_, i) => d.phase !== 'play' || d.shown.includes(String(i)) || (i === 1 && d.box === uid && d.shown.includes('0'))).map(i => PIN_FACTS[i] || PIN_FACTS[0])
