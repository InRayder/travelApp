/** 「昨天的旅人」小挑戰的算法：湊成十、街角賓果、拼圖。純函式 */
export type Op = '+' | '−' | '×' | '÷'
export const OPS: Op[] = ['+', '−', '×', '÷']
/** 分數，8÷3×3 才不會有誤差。d 是 0 代表除不了 */
export interface Frac { n: number; d: number }
const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : Math.abs(a) || 1
const frac = (n: number, d: number): Frac => { const g = gcd(n, d) * (d < 0 ? -1 : 1); return { n: n / g, d: d / g } }
export const calc = (a: Frac, o: Op, b: Frac): Frac => o === '+' ? frac(a.n * b.d + b.n * a.d, a.d * b.d) : o === '−' ? frac(a.n * b.d - b.n * a.d, a.d * b.d) : o === '×' ? frac(a.n * b.n, a.d * b.d) : b.n ? frac(a.n * b.d, a.d * b.n) : { n: 0, d: 0 }
export const fracText = (f: Frac) => f.d === 1 ? String(f.n).replace('-', '−') : `${String(f.n).replace('-', '−')}/${f.d}`
/** 怎麼湊成 10：一步一步，湊不出來是 null */
export function solveTen(l: Frac[]): [Frac, Op, Frac][] | null {
  if (l.length === 1) return l[0].n === 10 && l[0].d === 1 ? [] : null
  for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) {
    if (i === j) continue
    for (const o of OPS) {
      if ((o === '+' || o === '×') && i > j) continue
      const r = calc(l[i], o, l[j])
      if (!r.d) continue
      const next = solveTen([...l.filter((_, k) => k !== i && k !== j), r])
      if (next) return [[l[i], o, l[j]], ...next]
    }
  }
  return null
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
/** 連成的線，每條是三格的位置 */
export const bingoLines = (x: number[]) => LINES.filter(l => l.every(i => x.includes(i)))

/** 打散的拼圖：每一塊都不在原來的位置 */
export function mixTiles(n: number, r: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  // 只跟前面的換（Sattolo），所以沒有一塊會留在原地
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * i); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
