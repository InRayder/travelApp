import { describe, expect, it } from 'vitest'
import { halfTicket } from '../../components/secret/parts'
import { PIN_FACTS } from '../../data/secretPin'
import { deal, readDay, settle, type DealInput, type SecretMode, type SecretVote, type Secrets } from '../secret'
import { DIGITS, allowed, blown, bombTime, boomOf, cleared, clockOf, leftAt, lit, opOf, readKey, readers, slipped } from '../secretBomb'
import { codeOf, dealPin, pinWon, readHand, spiesIn } from '../secretPin'

const rand = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const UIDS = ['a', 'b', 'c', 'd', 'e', 'f'], stops = Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, title: `第 ${i} 站` }))
const input = (mode: SecretMode, n: number, x: Partial<DealInput> = {}): DealInput => ({ date: '2027-01-05', mode, by: 'a', players: UIDS.slice(0, n), names: Object.fromEntries(UIDS.map(u => [u, u])), stops, past: [], ...x })
const sum = (l: { n: number }[]) => l.reduce((a, x) => a + x.n, 0)

describe('接頭', () => {
  it('手牌讀進來：正常發的不變，不對的整理成固定範圍的整數', () => {
    for (let n = 0; n < 200; n++) for (const h of Object.values(dealPin(['a', 'b', 'c', 'd', 'e'], ['b', 'd'], Math.random))) expect(readHand(h)).toEqual(h)
    const bad = '"/><b>', { pin } = readHand({ v: 1, pin: { f: [bad, 999], c: [bad, -5, {}], k: bad, e: bad, l: [bad, 1e9, NaN, bad], x: bad } })
    expect(pin).toEqual({ f: [0, PIN_FACTS.length - 1], c: [0, 0, 2], k: false, e: Array(9).fill(0), l: [24, 108, 76] })
    expect(halfTicket(true, [bad] as never, [bad, bad, bad] as never)).not.toContain('<b>')
    expect(readHand({ v: 1, slot: 'x' })).toEqual({ v: 1, slot: 'x' })
  })
  it('三到六個人：間諜人數對、PIN 不重複、隊員的票根一樣，間諜的對不上', () => {
    for (let n = 3; n <= 6; n++) for (let s = 1; s < 60; s++) {
      const d = deal(input('pin', n), rand(s * 7919)), h = Object.values(d.hands), spies = h.filter(x => x.spy), crew = h.filter(x => !x.spy)
      expect(spies.length).toBe(spiesIn(n))
      expect(new Set(h.map(x => x.slot)).size).toBe(n)
      expect(h.every(x => /^[1-9]\d{3}$/.test(x.slot) && x.cards.length === 3 && !x.cards.includes('smoke'))).toBe(true)
      const key = (x: typeof h[0]) => JSON.stringify([x.pin!.e, x.pin!.l])
      expect(new Set(crew.map(key)).size).toBe(1)
      expect(new Set(h.map(key)).size).toBe(1 + spies.length)
      // 間諜剛好知道其中一個共同祕密
      const real = crew[0].pin!.f
      expect(crew.every(x => x.pin!.k && x.pin!.f.join() === real.join())).toBe(true)
      for (const x of spies) {
        expect(x.pin!.f.filter(f => real.includes(f)).length).toBe(1)
        expect(x.pin!.f.every(f => PIN_FACTS[f])).toBe(true)
        // 破綻看得出來，但不會大到一眼就看穿
        const gap = Math.max(...x.pin!.e.map((v, i) => Math.abs(v - crew[0].pin!.e[i])), ...x.pin!.l.map((v, i) => Math.abs(v - crew[0].pin!.l[i])))
        expect(gap).toBeGreaterThanOrEqual(9)
        expect(Math.max(...x.pin!.e.map(Math.abs))).toBeLessThanOrEqual(11)
      }
    }
  })
  it('暗號：三種都抽得到，報數字加起來對', () => {
    const seen = new Set<string>()
    for (let s = 1; s < 80; s++) {
      const h = deal(input('pin', 3), rand(s * 104729)).hands.a.pin!, c = codeOf(h.c)
      seen.add(c.k)
      expect(c.a && c.b && c.it && c.no && c.it !== c.no).toBeTruthy()
      if (c.k === '報數字') expect(h.c[2] + Number(c.it.replace('。', ''))).toBe(11 + h.c[1])
    }
    expect([...seen].sort()).toEqual(['報數字', '接下半句', '比動作'].sort())
  })
  it('範例行程的你不會是間諜', () => {
    for (let s = 1; s < 60; s++) for (const m of ['pin', 'bomb'] as const) expect(deal(input(m, 3, { safe: 'a' }), rand(s * 31)).hands.a.spy).toBe(false)
  })

  const play = (votes: (crew: string[], spy: string, pin: (u: string) => string) => Record<string, SecretVote>, cards: Secrets['cards'] = {}) => {
    const d = deal(input('pin', 3), rand(42)), spy = Object.keys(d.hands).find(u => d.hands[u].spy)!, crew = d.day.players.filter(u => u !== spy)
    const end = settle(d.day, { hands: d.hands, cards, votes: votes(crew, spy, u => d.hands[u].slot) })
    return { spy, crew, end, day: { ...d.day, end } }
  }
  it('互相接頭各 3 顆；被間諜騙走，間諜 3 顆', () => {
    const r = play(([x, y], spy, pin) => ({ [x]: { v: 1, who: y, task: pin(y) }, [y]: { v: 1, who: x, task: pin(x) }, [spy]: { v: 1, who: x, task: pin(x) } }))
    expect(r.crew.map(u => sum(r.end.lines[u]))).toEqual([3, 3])
    expect(r.end.stars[r.spy]).toBe(3)
    expect(r.end.hit[r.crew[0]]).toBe(true)
    expect(pinWon(r.day)).toBe(true)
  })
  it('輸入間諜的 PIN 不算；間諜拿到假的，騙過他的人 1 顆', () => {
    const r = play(([x, y], spy, pin) => ({ [x]: { v: 1, who: spy, task: pin(spy) }, [y]: { v: 1, who: spy, task: pin(spy) }, [spy]: { v: 1, who: x, task: '0000' } }))
    expect(r.end.stars).toEqual({ [r.crew[0]]: 1, [r.crew[1]]: 0, [r.spy]: 0 })
    expect(pinWon(r.day)).toBe(false)
  })
  it('沒有人輸入也能結算', () => {
    const r = play(() => ({}))
    expect(Object.values(r.end.stars)).toEqual([0, 0, 0])
  })
})

/** 三關的說明書全部湊起來，推得出唯一的答案 */
const WIRE = '紅藍黃綠', perms = (l: number[]): number[][] => l.length < 2 ? [l] : l.flatMap((x, i) => perms(l.filter((_, j) => j !== i)).map(r => [x, ...r]))
const wireOk = (t: string, o: number[]) => {
  const p = (c: string) => o.indexOf(WIRE.indexOf(c)); let m: RegExpMatchArray | null
  if ((m = t.match(/^(.)線要第一個剪。$/))) return p(m[1]) === 0
  if ((m = t.match(/^(.)線最後才剪。$/))) return p(m[1]) === 3
  if ((m = t.match(/^(.)線不能第一個剪。$/))) return p(m[1]) > 0
  if ((m = t.match(/^(.)線不是最後一條。$/))) return p(m[1]) < 3
  if ((m = t.match(/^剪完(.)線，馬上剪(.)線。$/))) return p(m[2]) === p(m[1]) + 1
  if ((m = t.match(/^(.)線要比(.)線早剪。$/))) return p(m[1]) < p(m[2])
  if ((m = t.match(/^(.)線和(.)線中間隔一條。$/))) return Math.abs(p(m[1]) - p(m[2])) === 2
  throw new Error(t)
}
const dialOk = (t: string, x: number) => {
  const n = [...t.matchAll(/\d+/g)].map(m => +m[0])
  if (t === '密碼比 4 大。') return x > 4
  if (t === '密碼是 4 以下。') return x <= 4
  if (t.includes('單數')) return x % 2 === 1
  if (t.includes('雙數')) return x % 2 === 0
  if (t.includes('不是 3 的倍數')) return x % 3 > 0
  if (t.includes('是 3 的倍數')) return x % 3 === 0
  if (t.includes('也不是')) return !n.includes(x)
  if (t.includes('其中一個')) return n.includes(x)
  if (t.includes('之間')) return x >= n[0] && x <= n[1]
  throw new Error(t)
}

describe('拆彈小隊', () => {
  it('兩到六個人：照字面推，每一關都剛好一個答案；間諜的假話也推得出東西，但不是正解', () => {
    let withSpy = 0, all = 0
    for (let n = 2; n <= 6; n++) for (let s = 1; s < 60; s++) {
      const d = deal(input('bomb', n), rand(s * 7907 + n)), P = d.day.players, k = readKey(d.env.v)!, hands = d.hands, spy = P.find(u => hands[u].spy)
      expect(k).not.toBeNull()
      expect([...P].sort()).toEqual(UIDS.slice(0, n))
      const say = (st: number, lie = false) => P.flatMap(u => lie && u === spy && hands[u].lie![st] ? [hands[u].lie![st]] : hands[u].pg![st].split('\n').filter(Boolean))
      for (const st of [0, 1, 2]) expect(say(st).length).toBe(n > 3 ? 4 : 3)
      expect(perms([0, 1, 2, 3]).filter(o => say(0).every(t => wireOk(t, o)))).toEqual([k.o])
      expect(DIGITS.filter(x => say(1).every(t => dialOk(t, x)))).toEqual([k.n])
      const color = say(2).filter(t => t.startsWith(WIRE[k.c]))
      expect(color.length).toBe(1)
      expect(color[0]).toContain(k.m ? `連按 ${k.d[k.c]} 下` : `最後一個數字是 ${k.d[k.c]} `)
      if (spy) {
        withSpy++
        for (const st of [0, 1]) if (hands[spy].lie![st]) {
          const l = say(st, true), left = st ? DIGITS.filter(x => l.every(t => dialOk(t, x))) : perms([0, 1, 2, 3]).filter(o => l.every(t => wireOk(t, o)))
          expect(left.length).toBeGreaterThan(0)
          expect(left).not.toContainEqual(st ? k.n : k.o)
        }
        if (hands[spy].lie![2]) expect(hands[spy].lie![2]).not.toBe(hands[spy].pg![2])
        expect(hands[spy].pg!.filter(Boolean).length).toBeGreaterThanOrEqual(2)
      }
      if (n > 2) all++; else expect(spy).toBeUndefined()
      // 五個人以上，動手的看不到說明書；六個人再多一個看時間的，而且只出連按的
      for (const st of [0, 1, 2]) for (const u of P) expect(!!hands[u].pg![st]).toBe(readers(P, st).includes(u))
      if (n === 6) { expect(k.m).toBe(1); for (const st of [0, 1, 2]) expect(clockOf(P, st)).not.toBe(opOf(P, st)) }
      if (n > 2) expect(new Set([0, 1, 2].map(st => opOf(P, st))).size).toBe(3)
    }
    // 沒有間諜的日子大約三成
    expect(withSpy / all).toBeGreaterThan(.58)
    expect(withSpy / all).toBeLessThan(.82)
  })

  it('時間、失誤和工具', () => {
    const d = deal(input('bomb', 3), rand(5)).day, kit = { ...d, kit: [0, 1] }
    expect([bombTime(d), allowed(d), bombTime(kit), allowed(kit)]).toEqual([120, 1, 140, 2])
    let b = lit(boomOf(d), 1000)
    expect(leftAt(b, 11_000)).toBe(110)
    // 別人的手機慢一點，也不會看到比開始時更多的時間
    expect(leftAt(b, 0)).toBe(120)
    b = slipped(d, b)
    expect([b.m, b.w]).toEqual([1, undefined])
    expect(slipped(d, b).w).toBe('n')
    b = cleared(b, 21_000)
    expect(b).toEqual({ s: 1, m: 1, l: 100, r: 0 })
    b = cleared(lit(cleared(lit(b, 1000), 11_000), 1000), 11_000)
    expect(b).toEqual({ s: 3, m: 1, l: 80, r: 0, w: 'y' })
    expect(blown(lit(boomOf(d), 1000)).w).toBe('n')
  })

  it('星星：拆掉 3、爆掉 1；間諜相反；猜中有沒有間諜都加 2；沒拆就沒有', () => {
    const find = (yes: boolean) => { for (let s = 1; ; s++) { const d = deal(input('bomb', 3), rand(s * 13)); if (Object.values(d.hands).some(h => h.spy) === yes) return d } }
    const a = find(true), spy = Object.keys(a.hands).find(u => a.hands[u].spy)!, [x, y] = a.day.players.filter(u => u !== spy)
    const votes = { [x]: { v: 1, who: spy }, [y]: { v: 1, who: '' }, [spy]: { v: 1, who: spy } }, boom = { s: 1, m: 2, l: 50, r: 0, w: 'n' as const }
    expect(settle({ ...a.day, boom }, { hands: a.hands, cards: {}, votes }).stars).toEqual({ [x]: 3, [y]: 1, [spy]: 4 })
    expect(settle({ ...a.day, boom: { ...boom, s: 3, w: 'y' } }, { hands: a.hands, cards: {}, votes }).stars).toEqual({ [x]: 5, [y]: 3, [spy]: 1 })
    expect(Object.values(settle(a.day, { hands: a.hands, cards: {}, votes: {} }).stars)).toEqual([0, 0, 0])
    const c = find(false), [p, q, r] = c.day.players
    expect(settle({ ...c.day, boom }, { hands: c.hands, cards: {}, votes: { [p]: { v: 1, who: '' }, [q]: { v: 1, who: p }, [r]: { v: 1, who: '' } } }).stars).toEqual({ [p]: 3, [q]: 1, [r]: 3 })
  })

  it('讀回來一樣；亂寫的進度會修好', () => {
    const d = deal(input('bomb', 4), rand(9)).day
    expect(readDay(JSON.parse(JSON.stringify({ ...d, kit: [2, 0], boom: { s: 1, m: 0, l: 90, r: 5 } })), d.date)).toEqual({ ...d, kit: [2, 0], boom: { s: 1, m: 0, l: 90, r: 5 } })
    expect(readDay({ ...d, kit: [9, 1, 1], boom: { s: 9, m: -1, l: 999, r: 'x', w: 'z' } }, d.date)).toMatchObject({ kit: [1], boom: { s: 2, m: 0, l: 140, r: 0 } })
    const p = deal(input('pin', 5), rand(9)).day
    expect(readDay(JSON.parse(JSON.stringify(p)), p.date)).toEqual(p)
  })
})
