/**
 * 拆彈小隊：三關共用一段時間，每關每人一頁說明書，只能用說的。純函式。
 * 出題：每一句都用得到，湊起來剛好剩一個答案；間諜念假話時，也還推得出別的答案，不會一聽就矛盾。
 */
import type { SecretDay, Secrets } from './secret'

type Rand = () => number
type Add = (u: string, n: number, t: string) => void
const at = (n: number, r: Rand) => Math.floor(r() * n) % n
const mix = (n: number, r: Rand) => { const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = at(i + 1, r); [l[i], l[j]] = [l[j], l[i]] } return l }

export const WIRES = ['紅', '藍', '黃', '綠'], WIRE_HEX = ['#D8472F', '#3F7FB0', '#E6B422', '#4C8A5B']
export const STAGES = ['剪電線', '轉密碼', '大按鈕']
export const KIT = [['備用電線', '可以多失誤一次'], ['冷卻劑', '多 20 秒'], ['放大鏡', '第二關先看到一條提示']]
export const DIGITS = Array.from({ length: 10 }, (_, i) => i)

/** 答案：o 剪線的順序、n 密碼、c 按鈕顏色、m 1 連按 0 按住、d 每種顏色的數字 */
export interface BombKey { o: number[]; n: number; c: number; m: number; d: number[] }
/** 現在拆到哪：s 第幾關（拆完是 3）、m 失誤幾次、l 剩幾秒、r 這一關幾點開始（0 是還沒開始）、w 結果 */
export interface Boom { s: number; m: number; l: number; r: number; w?: 'y' | 'n' }

interface Claim<T> { k: string; t: string; ok: (x: T) => boolean }
/** 挑 N 句：每句都用得到，剛好剩一個答案。lie 是把那一句換成同一種假話 */
export function pickClaims<T>(all: T[], ans: T, claims: Claim<T>[], N: number, r: Rand): { t: string[]; lie: string[] } | null {
  const T = claims.filter(c => c.ok(ans)), n = (l: Claim<T>[]) => all.filter(a => l.every(c => c.ok(a))).length
  for (let k = 0; k < 4000; k++) {
    const c = mix(T.length, r).slice(0, N).map(i => T[i])
    if (new Set(c.map(x => x.k)).size < N || n(c) !== 1 || c.some((_, i) => n(c.filter((_, q) => q !== i)) < 2)) continue
    const lies = c.map((x, i) => claims.filter(y => y.k === x.k && !y.ok(ans) && n(c.map((z, j) => j === i ? y : z))))
    if (lies.every(l => l.length)) return { t: c.map(x => x.t), lie: lies.map(l => l[at(l.length, r)].t) }
  }
  return null
}
const ORDERS = ((l: number[]) => { const go = (a: number[]): number[][] => a.length < 2 ? [a] : a.flatMap((x, i) => go(a.filter((_, j) => j !== i)).map(z => [x, ...z])); return go(l) })([0, 1, 2, 3])
const wireClaims = (): Claim<number[]>[] => {
  const p = (o: number[], x: number) => o.indexOf(x), N = WIRES
  return [0, 1, 2, 3].flatMap(a => [
    { k: 'f', t: `${N[a]}線要第一個剪。`, ok: (o: number[]) => !p(o, a) }, { k: 'l', t: `${N[a]}線最後才剪。`, ok: (o: number[]) => p(o, a) === 3 },
    { k: 'nf', t: `${N[a]}線不能第一個剪。`, ok: (o: number[]) => p(o, a) > 0 }, { k: 'nl', t: `${N[a]}線不是最後一條。`, ok: (o: number[]) => p(o, a) < 3 },
    ...[0, 1, 2, 3].filter(b => b !== a).flatMap(b => [
      { k: 'n', t: `剪完${N[a]}線，馬上剪${N[b]}線。`, ok: (o: number[]) => p(o, b) === p(o, a) + 1 }, { k: 'b', t: `${N[a]}線要比${N[b]}線早剪。`, ok: (o: number[]) => p(o, a) < p(o, b) },
      ...(a < b ? [{ k: 'g', t: `${N[a]}線和${N[b]}線中間隔一條。`, ok: (o: number[]) => Math.abs(p(o, a) - p(o, b)) === 2 }] : []),
    ]),
  ])
}
const dialClaims = (n: number, r: Rand): Claim<number>[] => [
  { k: 'h', t: '密碼比 4 大。', ok: x => x > 4 }, { k: 'h', t: '密碼是 4 以下。', ok: x => x < 5 }, { k: 'o', t: '密碼是單數。', ok: x => x % 2 === 1 }, { k: 'o', t: '密碼是雙數，0 也算。', ok: x => x % 2 === 0 },
  { k: 't', t: '密碼是 3 的倍數，0 也算。', ok: x => x % 3 === 0 }, { k: 't', t: '密碼不是 3 的倍數。', ok: x => x % 3 > 0 },
  ...Array.from({ length: 6 }, (): Claim<number>[] => {
    const a = mix(10, r).slice(0, 2).sort((x, y) => x - y), b = mix(10, r).slice(0, 4).sort((x, y) => x - y), f = at(7, r)
    return [{ k: 'x', t: `密碼不是 ${a[0]}，也不是 ${a[1]}。`, ok: x => !a.includes(x) }, { k: 'x', t: `密碼不是 ${n}，也不是 ${(n + 3) % 10}。`, ok: x => x !== n && x !== (n + 3) % 10 },
      { k: 'a', t: `密碼是 ${b.join('、')} 其中一個。`, ok: x => b.includes(x) }, { k: 'r', t: `密碼在 ${f} 到 ${f + 3} 之間，頭尾也算。`, ok: x => x >= f && x <= f + 3 }]
  }).flat(),
]
/** 說明書撕成幾份：四個人以上四份 */
export const sheetsFor = (n: number) => n > 3 ? 4 : 3
/** 第 s 關誰動手；六個人的時候還有一個人看時間。照 players 的順序輪，所以發牌前要先洗牌 */
export const opOf = (players: string[], s: number) => players[s % players.length]
export const clockOf = (players: string[], s: number) => players.length > 5 ? players[(s + 3) % players.length] : ''
/** 第 s 關手上有說明書的人。五個人以上，動手的和看時間的沒有 */
export const readers = (players: string[], s: number) => players.length < 5 ? players : players.filter(u => u !== opOf(players, s) && u !== clockOf(players, s))

export interface BombHand { spy: boolean; pg: string[]; lie: string[] }
export function dealBomb(players: string[], spy: string, r: Rand): { key: BombKey; hands: Record<string, BombHand> } {
  const N = sheetsFor(players.length)
  let o: number[], n: number, a: ReturnType<typeof pickClaims>, b: ReturnType<typeof pickClaims>
  do { o = ORDERS[at(ORDERS.length, r)]; a = pickClaims(ORDERS, o, wireClaims(), N, r) } while (!a)
  do { n = at(10, r); b = pickClaims(DIGITS, n, dialClaims(n, r), N, r) } while (!b)
  // 六個人是別人報時間，兩支手機的鐘可能差一秒，所以只出連按的
  const m = players.length > 5 ? 1 : at(2, r), d = m ? mix(6, r).slice(0, N).map(x => x + 2) : mix(10, r).slice(0, N)
  const say = (v: number, x: number) => m ? `${WIRES[v]}色按鈕：連按 ${x} 下就停手。` : `${WIRES[v]}色按鈕：按住，等秒數的最後一個數字是 ${x} 才放開。`
  const pages = [a.t, b.t, d.map((x, v) => say(v, x))], lies = [a.lie, b.lie, d.map((x, v) => say(v, m ? x > 4 ? x - 2 : x + 2 : (x + 5) % 10))]
  const hands: Record<string, BombHand> = Object.fromEntries(players.map(u => [u, { spy: u === spy, pg: ['', '', ''], lie: [] }]))
  if (spy) hands[spy].lie = ['', '', '']
  for (let s = 0; s < 3; s++) {
    // 兩個人玩：沒動手的那個人拿兩份
    const who = readers(players, s), to = players.length === 2 ? [players[(s + 1) % 2], players[(s + 1) % 2], players[s % 2]] : who, order = mix(N, r)
    to.forEach((u, i) => {
      const h = hands[u]
      h.pg[s] = [h.pg[s], pages[s][order[i]]].filter(Boolean).join('\n')
      if (h.spy) h.lie[s] = lies[s][order[i]]
    })
  }
  return { key: { o, n, c: at(N, r), m, d }, hands }
}
/** 答案放在信封裡，開始結算才讀得到 */
export const packKey = (k: BombKey): Record<string, string> => ({ o: k.o.join(''), n: String(k.n), c: String(k.c), m: String(k.m), d: k.d.join() })
export function readKey(e?: Record<string, string>): BombKey | null {
  if (!e) return null
  const o = String(e.o).split('').map(Number), d = String(e.d).split(',').map(Number), n = Number(e.n), c = Number(e.c)
  return [...o].sort().join('') === '0123' && DIGITS.includes(n) && d.every(Number.isInteger) && d[c] !== undefined && WIRES[c] ? { o, n, c, m: Number(e.m) ? 1 : 0, d } : null
}

// ---- 拆的時候 ----
export const bombTime = (d: SecretDay) => d.kit?.includes(1) ? 140 : 120
/** 還可以失誤幾次 */
export const allowed = (d: SecretDay) => d.kit?.includes(0) ? 2 : 1
export const boomOf = (d: SecretDay): Boom => d.boom || { s: 0, m: 0, l: bombTime(d), r: 0 }
/** 現在剩幾秒；每支手機的鐘可能差一點，所以不會超過這一關開始時的秒數 */
export const leftAt = (b: Boom, now: number) => b.r ? Math.min(b.l, b.l - (now - b.r) / 1000) : b.l
export const lit = (b: Boom, now: number): Boom => ({ ...b, r: now })
export function cleared(b: Boom, now: number): Boom {
  const { w: _, ...x } = b
  return { ...x, s: b.s + 1, l: Math.max(1, Math.ceil(leftAt(b, now))), r: 0, ...(b.s === 2 ? { w: 'y' as const } : {}) }
}
export const slipped = (d: SecretDay, b: Boom): Boom => ({ ...b, m: b.m + 1, ...(b.m + 1 > allowed(d) ? { r: 0, w: 'n' as const } : {}) })
export const blown = (b: Boom): Boom => ({ ...b, l: 0, r: 0, w: 'n' })

// ---- 結算 ----
/** 拆掉每人 3、沒拆掉 1；間諜相反：爆了 4、沒爆 1；猜中誰怪怪的（或大家都正常）2。沒拆過就沒有 */
export function settleBomb(d: SecretDay, s: Secrets, add: Add): string[] {
  const spy = d.players.find(u => s.hands[u]?.spy) || '', w = d.boom?.w
  for (const u of d.players) {
    if (w) { if (u === spy) add(u, w === 'y' ? 1 : 4, w === 'y' ? '炸彈沒爆' : '讓炸彈爆掉'); else add(u, w === 'y' ? 3 : 1, w === 'y' ? '拆彈成功' : '一起拆彈') }
    if (u !== spy && d.players.length > 2 && s.votes[u] && (s.votes[u].who || '') === spy) add(u, 2, spy ? '抓到間諜' : '相信隊友')
  }
  return spy ? [spy] : []
}
