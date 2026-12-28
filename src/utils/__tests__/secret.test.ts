import { describe, expect, it } from 'vitest'
import { awards, boxOf, canSettle, canSwap, deal, dueLetters, eggOf, eggs, envOf, guessWho, isOverdue, planLetters, readDay, settle, taskOf, totals, type DealInput, type Deal, type Secrets, type SecretMode } from '../secret'
import { MODES } from '../secret'

/** 固定的亂數，每次跑都一樣 */
const rand = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const UIDS = ['a', 'b', 'c', 'd', 'e', 'f']
const NAMES = { a: '小安', b: '小美', c: '阿凱', d: '阿德', e: '小芳', f: '阿哲' }
const stops = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `第 ${i + 1} 站`, food: i === 1 }))
const input = (mode: SecretMode, n: number, x: Partial<DealInput> = {}): DealInput => ({ date: '2027-01-05', mode, by: 'a', players: UIDS.slice(0, n), names: NAMES, stops: stops(5), past: [], ...x })
const secrets = (d: Deal, x: Partial<Secrets> = {}): Secrets => ({ hands: d.hands, votes: {}, cards: {}, ...x })
const at = (h: number, m = 0, day = 5) => new Date(2027, 0, day, h, m)

describe('祕密行動：發牌', () => {
  it('兩到六個人都發得出來，每個人的任務不一樣，字都填滿', () => {
    for (const { id: mode, min } of MODES.slice(0, 2)) for (let n = min; n <= 6; n++) for (let s = 1; s <= 60; s++) {
      const d = deal(input(mode, n), rand(s * 977)), hands = Object.values(d.hands), where = `${mode} ${n} 人 #${s}`
      expect(hands, where).toHaveLength(n)
      expect(hands.filter(h => h.spy).length, where).toBe(mode === 'spy' ? 1 : 0)
      const mine = hands.map(taskOf).filter(t => !!t).map(t => t!.t)
      expect(mine.length, where).toBe(mode === 'spy' ? 1 : n)
      expect(new Set(mine).size, where).toBe(mine.length)
      for (const h of hands) for (const t of h.deck) expect(t.t, where).not.toMatch(/[{}]|undefined/)
      // 投票的選項：真的任務都在裡面，沒有兩個一樣，也有沒人拿到的
      const options = Object.values(d.env.v)
      for (const t of mine) expect(options, where).toContain(t)
      expect(new Set(options).size, where).toBe(options.length)
      expect(options.length, where).toBe(mode === 'spy' ? 4 : n + 2)
    }
  })

  it('換任務最多兩次，換了以後信封裡的字跟著換', () => {
    const d = deal(input('all', 3), rand(5)), h = { ...d.hands.a }
    expect(canSwap(h)).toBe(true)
    const next = { ...h, swap: 1 }
    expect(taskOf(next)!.t).not.toBe(taskOf(h)!.t)
    expect(envOf('all', next).v[h.slot]).toBe(taskOf(next)!.t)
    expect(canSwap({ ...h, swap: 2 })).toBe(false)
  })

  it('玩過的任務先不抽', () => {
    const one = deal(input('all', 4), rand(3)), end = settle(one.day, secrets(one)), past = [{ ...one.day, phase: 'done' as const, end }]
    expect(end.used.length).toBeGreaterThan(0)
    for (let s = 1; s < 40; s++) {
      const two = deal(input('all', 4, { past }), rand(s * 31))
      for (const h of Object.values(two.hands)) expect(end.used).not.toContain(taskOf(h)!.i)
    }
  })

  it('自己出的任務會發給別人，自己猜中不算', () => {
    const d = deal(input('all', 3, { custom: { t: '讓一個人學貓叫。', k: '說話', w: '貓' } }), rand(9))
    const to = d.day.players.find(u => taskOf(d.hands[u])!.by === 'a')!
    expect(to).not.toBe('a')
    const e = settle(d.day, secrets(d, { votes: { a: { v: 1, jobs: { [to]: d.hands[to].slot } } } }))
    expect(e.hit[to]).toBe(false)
  })
})

describe('祕密行動：信封', () => {
  it('站太少就改用時間，每封都打得開', () => {
    for (let n = 0; n < 8; n++) for (const l of planLetters(stops(n), 0)) expect(!!l.stop || /^\d\d:\d\d$/.test(l.t || ''), `${n} 站 ${l.id}`).toBe(true)
  })

  it('到了一站，前面沒去的那幾站的信也一起開；開過的不再開', () => {
    const d = { ...deal(input('all', 3), rand(2)).day, letters: planLetters(stops(5), 0) }, order = stops(5).map(s => s.id)
    expect(dueLetters(d, order, { arrived: 's0' }).map(l => l.id)).toEqual(['0'])
    expect(dueLetters(d, order, { arrived: 's3' }).map(l => l.id)).toEqual(['0', 'g', '1'])
    expect(dueLetters({ ...d, shown: ['0'] }, order, { arrived: 's1' }).map(l => l.id)).toEqual(['g'])
    expect(dueLetters(d, order, { now: at(19, 59) })).toHaveLength(0)
    expect(dueLetters(d, order, { now: at(20) })).toHaveLength(4)
  })

  it('晚上八點或最後一站到了才能結算，隔天早上六點自動公布', () => {
    const d = deal(input('all', 3), rand(2)).day, no = () => false
    expect(canSettle(d, ['s0', 's1'], no, '2027-01-05', at(19))).toBe(false)
    expect(canSettle(d, ['s0', 's1'], no, '2027-01-05', at(20))).toBe(true)
    expect(canSettle(d, ['s0', 's1'], id => id === 's1', '2027-01-05', at(15))).toBe(true)
    expect(isOverdue(d, '2027-01-05', at(23))).toBe(false)
    expect(isOverdue(d, '2027-01-06', at(5, 59, 6))).toBe(false)
    expect(isOverdue(d, '2027-01-06', at(6, 0, 6))).toBe(true)
  })
})

describe('祕密行動：星星', () => {
  it('臥底：兩個人猜中才算抓到；做到任務才有星星', () => {
    const d = deal(input('spy', 4), rand(7)), spy = d.day.players.find(u => d.hands[u].spy)!, [x, y, z] = d.day.players.filter(u => u !== spy)
    const votes = { [spy]: { v: 1, who: x, done: true }, [x]: { v: 1, who: spy, task: d.hands[spy].slot }, [y]: { v: 1, who: z }, [z]: { v: 1, who: y } }
    const free = settle(d.day, secrets(d, { votes }))
    expect([free.hit[spy], free.stars[spy], free.stars[x], free.stars[y]]).toEqual([false, 5, 3, 0])
    const caught = settle(d.day, secrets(d, { votes: { ...votes, [y]: { v: 1, who: spy } } }))
    expect([caught.hit[spy], caught.stars[spy], caught.stars[y]]).toEqual([true, 3, 2])
    const refused = settle({ ...d.day, judge: { [spy]: { [x]: false, [y]: false, [z]: true } } }, secrets(d, { votes }))
    expect(refused.stars[spy]).toBe(0)
  })

  it('人人有任務：做到 2、沒被猜中再 2、猜中別人 1；沒投票也算得完', () => {
    const d = deal(input('all', 2), rand(11)), votes = { a: { v: 1, jobs: { b: d.hands.b.slot }, done: true }, b: { v: 1, jobs: { a: 'nope' }, done: true } }
    const e = settle(d.day, secrets(d, { votes }))
    expect([e.stars.a, e.stars.b]).toEqual([5, 2])
    expect(settle(d.day, secrets(d)).stars).toEqual({ a: 0, b: 0 })
  })

  it('小遊戲只有前兩場算，雙倍力和複製貓照規則加', () => {
    const d = deal(input('all', 3), rand(4)), g = { id: 'ten' as const, win: ['a'], pot: [4, 1, 2], got: { a: 0 }, c: true }
    const day = { ...d.day, games: [g, { ...g, id: 'fast' as const, win: ['b'], got: {} }, { ...g, id: 'memo' as const, c: false }] }
    const e = settle(day, secrets(d))
    expect([e.stars.a, e.stars.b, e.stars.c]).toEqual([5, 5, 2])
    expect(settle(day, secrets(d, { cards: { a: { v: 1, id: 'double', on: true, at: 0 } } })).stars.a).toBe(9)
    expect(settle(day, secrets(d, { cards: { c: { v: 1, id: 'copy', on: false } } })).stars.c).toBe(5)
  })

  it('蛋夠每個贏家敲，沒敲的補上', () => {
    for (let n = 1; n <= 6; n++) { const pot = eggs(n, rand(n)); expect(pot.length).toBeGreaterThanOrEqual(Math.max(3, n)); expect(Object.keys(eggOf({ id: 'ten', win: UIDS.slice(0, n), pot, got: {}, c: true }))).toHaveLength(n) }
  })

  it('每個人都有人猜；五個人以上每人只猜三個', () => {
    for (let n = 2; n <= 6; n++) {
      const d = deal(input('all', n), rand(n)).day, all = d.players.map(u => guessWho(d, u))
      for (const u of d.players) { expect(guessWho(d, u)).toHaveLength(Math.min(3, n - 1)); expect(all.some(l => l.includes(u))).toBe(true); expect(guessWho(d, u)).not.toContain(u) }
    }
  })

  it('總星星、補給箱、頒獎', () => {
    const d = deal(input('all', 2), rand(11)), end = settle(d.day, secrets(d, { votes: { a: { v: 1, jobs: { b: d.hands.b.slot }, done: true } } })), day = { ...d.day, phase: 'done' as const, end }
    expect(totals([day, { ...day, date: '2027-01-06' }]).map(t => [t.name, t.n])).toEqual([['小安', 10], ['小美', 0]])
    expect(boxOf([day], ['a', 'b'])).toBe('b')
    expect(awards([day]).find(a => a.t === '最強偵探')!.name).toBe('小安')
  })
})

describe('祕密行動：讀資料', () => {
  it('存了再讀是一樣的；壞掉的資料不會讓畫面壞掉', () => {
    const d = deal(input('spy', 3), rand(1)), day = { ...d.day, phase: 'done' as const, end: settle(d.day, secrets(d)) }
    expect(readDay(JSON.parse(JSON.stringify(day)), day.date)).toEqual(day)
    for (const bad of [null, 1, 'x', {}, { mode: 'spy', players: ['a'] }, { mode: 'other', players: ['a', 'b'] }]) expect(readDay(bad, '2027-01-05')).toBeNull()
    const odd = readDay({ mode: 'all', players: ['a', 'b'], letters: [{ id: 'e', k: 'event', ev: 999 }, 3], games: 'x', goal: -4, end: { lines: { a: 'x' } } }, '2027-01-05')!
    expect(odd.letters).toHaveLength(1)
    expect(odd.goal).toBe(0)
  })
})
