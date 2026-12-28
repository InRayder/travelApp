import { describe, expect, it } from 'vitest'
import { CASES } from '../../data/secretCases'
import { SCRIPTS } from '../../data/secretScripts'
import { answers, canSettle, deal, dueLetters, readDay, settle, toContinue, voters, type SecretDay, type SecretVote, type Stop } from '../secret'
import { API, broke, detectives, holds, keepers, readClue, readSay, readTruth, testimony } from '../secretCase'
import { askOf, askedAll, extras, foundClues, leaked, mayAsk, mayPress, maySay, myClues, unasked, waitsFor } from '../secretCrime'
import { asMine, chapters, checks, docsOf, foundAt, foundBy, goesOn, keyIds, leftChapters, lineAt, mayPost, parseLine, postLeft, prizes, quota, teamWon } from '../secretScript'
import { levelOf, needs } from '../scriptLevel'

/** 找真相的劇本；兇手劇本玩法不同，另外測 */
const PLAIN = SCRIPTS.filter(s => !s.crime)
const rnd = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const U = ['a', 'b', 'c', 'd', 'e', 'f'], names = Object.fromEntries(U.map(u => [u, u.toUpperCase()]))
const stops = (n: number): Stop[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `第${i}站` }))
const D = '2027-01-04'
const start = (mode: 'case' | 'script', n: number, more: Partial<Parameters<typeof deal>[0]> = {}, r = rnd(n + 1), at = 6) => deal({ date: D, mode, by: 'a', players: U.slice(0, n), names, stops: stops(at), past: [], ...more }, r)
const all = (d: SecretDay): SecretDay => ({ ...d, shown: d.letters.map(l => l.id), phase: 'reveal' })
const V = (v: Record<string, number[]>): Record<string, SecretVote> => Object.fromEntries(Object.entries(v).map(([u, a]) => [u, { v: 1, a }]))

describe('偵探任務', () => {
  it('每種真相都只剩一個答案，說謊的那句話對得到破綻', () => {
    for (const c of CASES) {
      expect(new Set(c.sus.map(x => `${x[1]}${x[2]}`)).size).toBe(4)
      expect(new Set(c.loc.map(x => `${x[1]}${x[2]}`)).size).toBe(4)
      for (const f of c.fl) expect(f.f).not.toBe(f.t)
    }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 60; i++) {
      const g = start('case', 3, { k }, rnd(i * 7 + k)), t = readTruth(g.env.z)!, c = CASES[k], clue = readClue(g.env['0'])!
      const honest = readSay(g.env[String(2 - t.liar)]), lie = readSay(g.env[String(t.liar + 1)])
      expect(lie).toEqual(testimony(k, t, t.liar))
      // 老實人加上圖，只剩一個嫌犯；加上自己看到的，只剩一個地方
      const mine = Object.values(g.hands).find(h => h.mine)!.mine!
      expect(c.sus.flatMap((x, j) => x[1] === clue.p && honest.includes(c.who[x[2]]) ? [j] : [])).toEqual([t.c])
      expect(c.loc.flatMap((x, j) => c.mine[x[1]] === mine && honest.includes(c.where[x[2]]) ? [j] : [])).toEqual([t.h])
      // 相信說謊的人就兩題都錯
      expect(lie).not.toContain(c.who[c.sus[t.c][2]])
      expect(lie).not.toContain(c.where[c.loc[t.h][2]])
    }
  })
  it('2 到 6 個人：證人兩個，每樣東西都有偵探保管', () => {
    for (let n = 2; n <= 6; n++) {
      const g = start('case', n), d = g.day
      expect(d.wit).toHaveLength(2)
      expect(d.wit!.includes(API)).toBe(n === 2)
      expect(detectives(d)).toHaveLength(n === 2 ? 1 : n - 2)
      for (const x of ['pic', 'photo', 'sheet', 'mine'] as const) expect(keepers(d, x).length).toBeGreaterThan(0)
      for (const u of detectives(d)) expect(holds(d, u).length).toBeGreaterThan(0)
      expect(voters(d)).toEqual(detectives(d))
      expect(Object.keys(g.env).sort()).toEqual(['0', '1', '2', '3', 'z'])
      expect(d.letters.length).toBeLessThanOrEqual(6)
      expect(readDay(JSON.parse(JSON.stringify(d)), D)).toEqual(d)
      // 公開的紀錄裡沒有真相，照片也只寫天氣
      expect(JSON.stringify(d)).not.toMatch(/truth|liar/)
      expect(Object.keys(g.env['3'])).toEqual(['w'])
    }
  })
  it('算星星：答對、抓到、論破；說謊的人沒被發現才有星星', () => {
    const g = start('case', 3), d = all(g.day), t = readTruth(g.env.z)!, det = detectives(d)[0], liar = d.wit![t.liar], honest = d.wit![1 - t.liar]
    const right = [t.c, t.h, t.liar, t.ord.indexOf('d'), 1]
    const s = { hands: g.hands, cards: {}, env: g.env }
    const win = settle(d, { ...s, votes: V({ [det]: right }) })
    expect(win.stars).toEqual({ [det]: 6, [liar]: 0, [honest]: 5 })
    expect(win.who).toEqual([liar])
    expect(broke(d.k!, t, right)).toBe(true)
    const lose = settle(d, { ...s, votes: V({ [det]: [(t.c + 1) % 4, (t.h + 1) % 4, 1 - t.liar, 0, 0] }) })
    expect(lose.stars).toEqual({ [det]: 0, [liar]: 4, [honest]: 0 })
    expect(settle(d, { ...s, votes: {} }).stars[liar]).toBe(4)
  })
})

describe('劇本殺', () => {
  it('難度和寫在劇本裡的一樣，每題都推得出來', () => {
    for (const s of SCRIPTS) {
      for (const m of needs(s)) expect(m.length).toBeGreaterThan(0)
      expect(levelOf(s)).toEqual(s.lv)
      expect(s.roles.every(r => r.ch.length === 4)).toBe(true)
      expect(s.win).toHaveLength(s.crime ? 0 : 4)
      expect(s.when.filter(Boolean)).toHaveLength(4)
      for (const c of s.ck || []) expect(c[2][c[3]]).toBeTruthy()
    }
    expect(SCRIPTS.map(s => s.roles.length)).toEqual([2, 3, 4, 5, 6, 4])
  })
  it('貼出去改成「我」，引號裡的話不動', () => {
    expect(asMine('你聽到對方說：「你好。」你們都笑了。')).toBe('我聽到對方說：「你好。」我們都笑了。')
    expect(parseLine('*!你撞倒了')).toEqual({ t: '你撞倒了', key: true, shy: true })
  })
  it('不管今天有幾站，四章都送得到，而且照順序', () => {
    for (let n = 0; n <= 9; n++) for (const mode of ['case', 'script'] as const) {
      const d = start(mode, 2, { sc: 's2', k: 1 }, rnd(3), n).day, order = stops(n).map(s => s.id), ids = d.letters.filter(l => l.k === 'clue').map(l => l.id)
      expect(ids).toEqual(mode === 'case' ? ['0', '1', '2', '3'] : ['1', '2', '3', '4'])
      const at = d.letters.filter(l => l.stop).map(l => order.indexOf(l.stop!)), times = d.letters.filter(l => l.t).map(l => l.t!)
      expect(at).toEqual([...at].sort((a, b) => a - b))
      expect(times).toEqual([...times].sort())
      expect(dueLetters(d, order, { now: new Date(2027, 0, 4, 20, 0) })).toHaveLength(d.letters.length)
      if (n) expect(canSettle(d, order, () => true, D, new Date(2027, 0, 4, 15))).toBe(true)
      // 後面的先到，前面的一起開
      const last = d.letters.filter(l => l.stop).pop()
      if (last) expect(dueLetters(d, order, { arrived: last.stop })).toEqual(d.letters.slice(0, d.letters.indexOf(last) + 1))
    }
  })
  it('每個劇本配上能玩的人數：人剛好一天玩完，人少分兩天，第二天補齊本子', () => {
    for (const s of PLAIN) for (let n = 2; n <= s.roles.length; n++) {
      const g = start('script', n, { sc: s.id }), d = g.day, less = s.roles.length - n
      expect(Object.keys(g.env)).toEqual([])
      expect(goesOn(d)).toBe(less > 0)
      expect(chapters(d)).toEqual([0])
      expect(docsOf(d)).toHaveLength(s.docs.filter(x => x.at === 0).length)
      expect(quota(d)).toBe(0)
      expect(readDay(JSON.parse(JSON.stringify(d)), D)).toEqual({ ...d, pub: {} })
      const night = all(d)
      expect(chapters(night)).toEqual([0, 1, 2, 3])
      expect(docsOf(night)).toHaveLength(s.docs.length)
      const per = s.roles.length === 2 ? 2 : 1
      expect(quota(night)).toBe(per * 4 + 1)
      expect(leftChapters(night)).toEqual([])
      if (!less) continue
      const ck = checks(d)
      expect(ck.length).toBeGreaterThan(0)
      const end = settle(night, { hands: g.hands, cards: {}, votes: V(Object.fromEntries(d.players.map(u => [u, ck.map(c => c[3])]))) })
      expect(Object.values(end.stars)).toEqual(d.players.map(() => ck.length))
      // 不等明天：剩下的本子一次看完，題目也換成真相
      expect(leftChapters({ ...night, fin: true })).toEqual([0, 1, 2, 3])
      expect(goesOn({ ...night, fin: true })).toBe(false)
      const first: SecretDay = { ...night, post: ['001'], phase: 'done', end }
      expect(toContinue([first])).toEqual(first)
      const two = start('script', n, { date: '2027-01-05', cont: first }).day
      expect(two).toMatchObject({ sc: s.id, from: D, players: d.players, post: ['001'] })
      expect(toContinue([first, two])).toBeUndefined()
      expect(chapters(two)).toEqual([0, 1, 2, 3])
      expect(leftChapters(two)).toEqual([])
      // 白天只有撿到的人看得到，開會時才攤開
      expect(leftChapters({ ...two, shown: ['1', '2'] })).toEqual([])
      expect(leftChapters({ ...two, shown: ['1', '2', '3', '4', 'v'] })).toEqual([0, 1, 2, 3])
      // 每一章都有一個人撿到，每個人撿到的數量最多差一章
      const full = { ...two, shown: ['1', '2', '3', '4'] }, got = d.players.map(u => foundBy(full, u).length)
      expect(got.reduce((a, b) => a + b, 0)).toBe(4 * (s.roles.length - n))
      expect(Math.max(...got) - Math.min(...got)).toBeLessThanOrEqual(1)
      const f = foundAt(full, 1)[0], other = d.players.find(u => u !== f.uid)!
      expect([mayPost(full, f.uid, `${f.r}${f.c}0`), mayPost(full, other, `${f.r}${f.c}0`), mayPost({ ...full, shown: [] }, f.uid, `${f.r}${f.c}0`), mayPost({ ...full, post: [`${f.r}${f.c}0`, `${f.r}${f.c}1`] }, f.uid, `${f.r}${f.c}2`)]).toEqual([true, false, false, false])
      expect(postLeft(two, 0)).toBe(per * 4 + 2)
    }
  })
  it('額度夠貼完自己的關鍵句', () => {
    for (const s of PLAIN) s.roles.forEach((_, r) => expect(keyIds(s, r).length).toBeLessThanOrEqual(quota(all(start('script', s.roles.length, { sc: s.id }).day))))
  })
  it('算星星：三題、貼對線索、守住祕密、獨家線索；想騙大家的人看有沒有被猜中', () => {
    const s = SCRIPTS[3], g = start('script', 5, { sc: 's5' }), bad = g.day.players[s.bad!], right = s.q.map(q => q[2])
    expect(answers(g.day, bad)).toBe(true)
    const d: SecretDay = { ...all(g.day), post: keyIds(s, 0), games: [{ id: 'ten', win: [g.day.players[0]], pot: [1, 2, 4], got: {}, c: true }] }
    const votes = V(Object.fromEntries(voters(d).map(u => [u, right]))), end = settle(d, { hands: g.hands, cards: {}, votes })
    expect(end.lines[bad].map(l => l.t)).toContain('把位子交出去了')
    const mine = end.lines[d.players[0]], shy = keyIds(s, 0).some(id => lineAt(s, id)!.shy)
    expect(mine).toEqual(expect.arrayContaining([{ n: 6, t: '答對 3 題' }, { n: 1, t: '貼對線索' }, ...(shy ? [] : [{ n: 1, t: '守住祕密' }]), { n: 1, t: '獨家線索' }]))
    expect(teamWon({ ...d, end })).toBe(true)
    expect(teamWon({ ...d, end: settle(d, { hands: g.hands, cards: {}, votes: {} }) })).toBe(false)
    expect(prizes(d)[0]).toMatchObject({ uid: d.players[0], t: s.win[0] })
  })
  it('旅伴寫壞的資料：不認得的案子、劇本或人太多，當作沒有這一天', () => {
    const d = start('script', 3, { sc: 's3' }).day
    expect(readDay({ ...d, sc: 'zz' }, D)).toBeNull()
    expect(readDay({ ...d, sc: 's2' }, D)).toBeNull()
    expect(readDay({ ...d, post: ['001', '999', '<b>'] }, D)!.post).toEqual(['001'])
    const c = start('case', 3, { k: 0 }).day
    expect(readDay({ ...c, k: 9 }, D)).toBeNull()
    expect(readDay({ ...c, wit: ['a'] }, D)).toBeNull()
  })
})

describe('有兇手的劇本', () => {
  const s = SCRIPTS.find(x => x.crime)!, { killer, helper, ev } = s.crime!, n = s.roles.length
  const g = start('script', n, { sc: s.id }), base = g.day, right = s.q.map(q => q[2]), wrong = right.map(a => (a + 1) % 4)
  const at = (d: SecretDay, shown: string[], post: string[] = []): SecretDay => ({ ...d, shown, post }), full = ['1', '2', '3', '4']
  const calm = base.players.filter((_, r) => r !== killer && r !== helper)

  it('一封信有兩個人各撿到一件，不會撿到跟自己有關的；每個人剛好撿兩件、被問兩件', () => {
    for (const w of [1, 2, 3, 4]) expect(new Set(ev.filter(e => e.at === w).map(e => e.by)).size).toBe(2)
    for (const e of ev) { expect(e.by).not.toBe(e.on); expect(e.say).toHaveLength(2); expect(e.say.filter(t => t[0] === '!').length).toBeLessThan(2) }
    s.roles.forEach((r, i) => { expect(ev.filter(e => e.by === i)).toHaveLength(2); expect(ev.filter(e => e.on === i)).toHaveLength(2); expect(r.see).toBeTruthy() })
    expect(s.q[1][2]).toBe(killer)
    expect(s.q[2][2]).toBe(helper)
  })
  it('拿東西問人：只能問一次，問對了對方選一句；追問會逼出另一句', () => {
    const e = ev.findIndex(x => x.at === 1), c = ev[e], by = base.players[c.by], on = base.players[c.on], other = [0, 1, 2, 3].find(r => r !== c.by && r !== c.on)!
    expect(foundClues(base)).toEqual([])
    expect(mayAsk(base, by, e, c.on)).toBe(false)
    const d = at(base, ['1'])
    expect(myClues(d, by)).toContain(e)
    expect([mayAsk(d, by, e, c.on), mayAsk(d, on, e, c.on), mayAsk(d, by, e, c.by)]).toEqual([true, false, false])
    const miss = at(d, ['1'], [`a${e}${other}`])
    expect(askOf(miss, e)).toMatchObject({ hit: false, said: [] })
    expect(waitsFor(miss, base.players[other])).toEqual([])
    expect(mayAsk(miss, by, e, c.on)).toBe(false)
    const hit = at(d, ['1'], [`a${e}${c.on}`])
    expect([maySay(hit, on, e), maySay(hit, by, e)]).toEqual([true, false])
    const said: SecretDay = { ...at(d, ['1'], [`a${e}${c.on}`, `s${e}1`]), games: [{ id: 'ten', win: [by], pot: [], got: {}, c: true }] }
    expect(askOf(said, e)!.said).toEqual([1])
    expect(maySay(said, on, e)).toBe(false)
    expect(extras(said, by)).toEqual([0])
    expect([mayPress(said, by, e, 0), mayPress(said, by, e, 1), mayPress(said, on, e, 0)]).toEqual([true, false, false])
    const more = { ...said, post: [...said.post!, `x${e}0`] }
    expect(askOf(more, e)!.said).toEqual([1, 0])
    expect(extras(more, by)).toEqual([])
  })
  it('開會後不能再問；沒選的算說第一句', () => {
    const e = 0, d = at(base, [...full, 'v'], [`a${e}${ev[e].on}`])
    expect(askOf(d, e)!.said).toEqual([0])
    expect(unasked(d)).toHaveLength(ev.length - 1)
    expect(mayAsk(d, base.players[ev[1].by], 1, ev[1].on)).toBe(false)
  })
  it('兩句真話不管選哪一句，問對三件就推得出兇手', () => {
    // 每個人八點三十七分在哪裡：兩句都要說得出「那是我」
    const where = [2, 3, 4]
    expect(where.map(e => ev[e].on).sort()).toEqual([0, 1, 2, 3].filter(r => r !== killer))
    for (const e of where) expect(ev[e].h).toMatch(/20:|八點/)
  })
  it('算星星：每種角色最多 7 顆；兩個無辜的人都猜中，兇手才輸', () => {
    const d = all({ ...base, post: [] }), S = { hands: g.hands, cards: {}, env: g.env }, sum = (e: ReturnType<typeof settle>, u: string) => e.lines[u].reduce((a, l) => a + l.n, 0)
    const caught = settle(d, { ...S, votes: V(Object.fromEntries(base.players.map(u => [u, right]))) }), safe = settle(d, { ...S, votes: V({ [calm[0]]: right, [calm[1]]: wrong }) })
    for (const u of calm) expect(sum(caught, u)).toBe(7)
    expect([sum(caught, base.players[killer]), sum(caught, base.players[helper])]).toEqual([0, 0])
    expect([sum(safe, base.players[killer]), sum(safe, base.players[helper])]).toEqual([7, 7])
    expect([teamWon({ ...d, end: caught }), teamWon({ ...d, end: safe })]).toEqual([true, false])
    const e = ev.findIndex(x => x.say.some(t => t[0] === '!')), k = ev[e].say.findIndex(t => t[0] === '!'), out = { ...d, post: [`a${e}${ev[e].on}`, `s${e}${k}`] }
    expect(leaked(out, ev[e].on)).toBe(true)
    expect(sum(settle(out, { ...S, votes: V(Object.fromEntries(base.players.map(u => [u, right]))) }), base.players[ev[e].on])).toBe(6)
  })
  it('要剛好四個人；寫壞的步驟不算', () => {
    const three = start('script', 3, { sc: 's3' }).day
    expect(readDay({ ...three, sc: s.id }, D)).toBeNull()
    expect(goesOn(base)).toBe(false)
    expect(quota(at(base, full))).toBe(0)
    expect(readDay({ ...base, post: [`a0${ev[0].on}`, `a0${ev[0].by}`, 's01', 's02', 'a91', '001'] }, D)!.post).toEqual([`a0${ev[0].on}`, 's01'])
    expect(askedAll(base)).toEqual([])
  })
})
