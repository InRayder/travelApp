/**
 * 劇本的難度，全部用算的。畫面上用的是算好寫在劇本裡的 lv；改了劇本，測試會重算來對。
 * WHY 是推理表：[第幾題, 可以排除的選項, 需要的本子句子]。句子代號是「角色、章、第幾句」；公用文件大家都看得到，不列。
 * 兇手劇本的 E1 到 E8 是第幾件撿到的東西，要問對人才算數。
 */
import type { Script, ScriptId, ScriptLevel } from '../data/secretScripts'

type Why = [q: number, out: number[], need: string][]
export const WHY: Record<ScriptId, Why> = {
  s2: [[0, [0, 1], ''], [0, [0, 1, 3], '003'], [0, [0, 1, 3], '103'], [0, [0, 1, 3], '030'], [1, [0], ''], [1, [2, 3], '030'], [1, [0, 2, 3], '130'], [2, [2], '013'], [2, [0, 1], '112']],
  s3: [[0, [0], '120'], [0, [1, 2], '022'], [0, [1, 2], '123'], [1, [0, 2, 3], '031'], [1, [0], '221'], [2, [0, 1, 2], '230']],
  s4: [[0, [0], '011'], [0, [0, 2, 3], '320'], [1, [1, 2], '032'], [1, [0, 1, 2], '120'], [1, [0, 1, 2], '220'], [2, [0, 2, 3], '130'], [2, [0, 2, 3], '231']],
  s5: [[0, [0], '021'], [0, [1], '120'], [0, [2], '230'], [0, [4], '421'], ...['020 021 120 121 220 421', '020 021 120 121 320 421', '021 120 220 221 420 421', '020 021 120 121 221 420 421'].flatMap((k): Why => [[0, [0, 1, 2, 4], k], [2, [0, 1, 3], `003 ${k}`], [2, [0, 1, 3], `130 ${k}`]]),
    [1, [0], '120'], [1, [1], '230'], [1, [1], '020 021 120 121 421'], [1, [3], '421'], [2, [0, 1, 3], '003 021 120 230 421'], [2, [0, 1, 3], '130 021 120 230 421']],
  s6: [[0, [0], '320'], [0, [0], '020'], [0, [2, 3], '030'], [0, [0, 2, 3], '420'], [1, [0, 1, 3], '520'], [1, [0, 3], '220'], [1, [0, 1, 3], '230 220'], [1, [0, 1, 3], '221 521'], [2, [0], '330'], [2, [1, 3], '420'], [2, [1, 3], '520'], [2, [0, 1, 3], '530 420'], [2, [0, 1, 3], '430 420 520']],
  s7: [[0, [0, 2, 3], ''], [1, [1], 'E3'], [1, [2], 'E4'], [1, [3], 'E5'], [2, [0, 2], ''], [2, [1], 'E3']],
}

export const LV_NAMES = ['很簡單', '簡單', '普通', '困難', '很困難']
/** 難度是怎麼來的，講給玩的人聽 */
export const lvWhy = (v: ScriptLevel, crime = false) => `難度 ${v.pt} 分（滿分 100）。${crime ? `每問十次對六次的話，100 隊大約有 ${Math.round(v.p * 100)} 隊問得齊線索。最少要問對 ${v.sum} 件。每人要讀大約 ${Math.round(v.chars / 10) * 10} 個字，兇手和共犯還會說謊。` : plainWhy(v)}`
const plainWhy = (v: ScriptLevel) => `大家沒有特別挑線索時，${v.p < .005 ? '幾乎都解不開' : `100 隊大約有 ${Math.round(v.p * 100)} 隊解得開`}。最少要湊 ${v.sum} 句，來自 ${v.who} 個人。每人要讀大約 ${Math.round(v.chars / 10) * 10} 個字，裡面 ${Math.round(v.key * 100)}% 的句子是重點。`

const lines = (s: Script) => s.roles.flatMap((r, i) => r.ch.flatMap((c, k) => c.map((l, n) => ({ k: `${i}${k}${n}`, r: i, c: k, l }))))
/** 每題最少要哪幾句才答得出來 */
export function needs(s: Script, why = WHY[s.id]): string[][][] {
  return s.q.map(([, o, a], q) => {
    const all = o.map((_, i) => i).filter(i => i !== a)
    let sets: [Set<number>, Set<string>][] = [[new Set(), new Set()]]
    for (const [, out, need] of why.filter(w => w[0] === q)) sets = sets.concat(sets.map(([x, y]) => [new Set([...x, ...out]), new Set([...y, ...(need ? need.split(' ') : [])])]))
    const full = sets.filter(([x]) => all.every(i => x.has(i))).map(x => [...x[1]].sort()).sort((x, y) => x.length - y.length), min: string[][] = []
    for (const b of full) if (!min.some(m => m.every(k => b.includes(k)))) min.push(b)
    return min
  })
}
/** 滿分 100：亂貼解不開 60 分、要湊的句子多 25 分、重點藏得深 15 分。有兇手和共犯會說謊，再加 10 分。推不出答案的劇本是 null */
export function levelOf(s: Script, why = WHY[s.id]): ScriptLevel | null {
  const N = needs(s, why), L = lines(s), n = s.roles.length, per = n === 2 ? 2 : 1
  if (N.some(m => !m.length)) return null
  let few: Set<string> | null = null
  for (const a of N[0].slice(0, 12)) for (const b of N[1].slice(0, 12)) for (const c of N[2].slice(0, 12)) { const u = new Set([...a, ...b, ...c]); if (!few || u.size < few.size) few = u }
  const sum = few!.size, who = new Set([...few!].map(k => s.crime ? s.crime.ev[+k[1] - 1].by : k[0])).size, share = L.filter(x => /^!?\*/.test(x.l)).length / L.length
  // 試玩四千場：每個人照規定的句數貼，十次有四次挑到重要的，其他隨便貼；兇手劇本是十次有六次問對人。固定亂數，每次算都一樣
  let seed = 7
  const rnd = (m: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * m) }
  const G = 4000, pool = s.roles.map((_, r) => [1, 2, 3].map(c => L.filter(x => x.r === r && x.c <= c && !/^\*?!/.test(x.l))))
  let win = 0
  for (let g = 0; g < G; g++) {
    const K = new Set<string>()
    s.crime?.ev.forEach((_, e) => { if (rnd(10) < 6) K.add(`E${e + 1}`) })
    if (!s.crime) for (let r = 0; r < n; r++) for (let t = 0; t < 4 * per + 1; t++) {
      const av = pool[r][Math.min(2, Math.floor(t / per))].filter(x => !K.has(x.k)), key = av.filter(x => x.l[0] === '*'), l = rnd(10) < 4 && key.length ? key : av
      if (l.length) K.add(l[rnd(l.length)].k)
    }
    if (N.every(m => m.some(b => b.every(k => K.has(k))))) win++
  }
  const p = win / G, lim = (v: number) => Math.max(0, Math.min(1, v))
  const pt = Math.round((1 - p) * 60 + lim((sum - 2) / 4) * 25 + lim((.35 - share) / .25) * 15 + (s.crime ? 10 : 0))
  return { pt, lv: pt < 20 ? 0 : pt < 35 ? 1 : pt < 55 ? 2 : pt < 75 ? 3 : 4, sum, who, key: +share.toFixed(3), chars: Math.round(L.reduce((t, x) => t + x.l.length, 0) / n), p }
}
