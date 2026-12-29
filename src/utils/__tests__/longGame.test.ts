import { describe, expect, it } from 'vitest'
import { LONG_DAYS, longGuess, longProblems, longRules, longRun, madeLong, spotsByChapter, type LongPlay } from '../../../shared/longBook'
import { longCover, longPic } from '../../components/secret/long/art'
import { filmSeconds } from '../../components/secret/long/film'
import { bookImages, longImg } from '../../components/secret/long/images'
import inn from '../../data/longBooks/inn.json'
import photo from '../../data/longBooks/photo.json'
import rain from '../../data/longBooks/rain.json'
import { ROLES, arriveOpens, chapterRight, inLongCity, openCount, packsOf, readLong, readable, settleLong, stepsOf, wonLong, type LongGame } from '../longGame'
import { longFactOf } from '../secretAward'
import made from './fixtures/longBook.json'

const BOOKS = [photo, inn, rain, madeLong(JSON.stringify(made))] as unknown as LongPlay[]
const SPOTS = [['櫛田神社', '中洲屋台街'], ['太宰府天滿宮', '九州國立博物館'], ['門司港車站'], ['福岡塔']]
const game = (more: Partial<LongGame> = {}): LongGame => ({ v: 1, id: 'photo', by: 'a', players: ['a', 'b'], names: { a: '小安', b: '小美' }, cast: ['a', '', 'b', ''], days: 4, start: '2027-01-04', city: '高雄', open: 0, said: {}, chk: {}, voted: [], phase: 'play', ...more })
const at = (d: number, h = 0, m = 0) => new Date(2027, 0, d, h, m)

describe('長篇：每一本都完整', () => {
  it.each(BOOKS)('$t', b => {
    expect([b.ch.length, b.roles.length, b.letters.length, b.items.length]).toEqual([6, 4, 6, 12])
    for (const r of ROLES) { expect(b.books[r].length).toBe(6); expect(b.books[r].every(c => c.length > 0)).toBe(true); expect(b.me[r].eyes.length).toBe(3) }
    // 每件東西有兩句真話，不會問自己；檢查題和大問題的答案都在選項裡
    for (const i of b.items) { expect(i.say.length).toBe(2); expect(i.on).not.toBe(i.by) }
    for (const c of b.checks) expect(c[2][c[3]]).toBeTruthy()
    b.finals.forEach(f => expect((f.o || b.roles)[f.a]).toBeTruthy())
    expect(b.end.need).toBeLessThan(b.finals.length)
    // 用到的圖都在，影片每一支都有
    for (const k of bookImages(b)) expect(longImg(k), k).toBeTruthy()
    for (const id of ['open', ...b.ch.map((_, i) => `c${i}`), 'win', 'lose']) { expect(filmSeconds(b, id), id).toBeGreaterThan(3) }
    expect(longCover(b)).toMatch(/<(img|svg)/)
    // 換城市後不會留下記號
    expect(JSON.stringify(inLongCity(b, '高雄'))).not.toContain('{城}')
  })
  it('認真推理才過得了關：線索都記得的隊伍，比隨便看看的好很多', () => {
    for (const b of BOOKS) {
      let i = 1
      const R = () => (i = (i * 16807) % 2147483647) / 2147483647
      const right = (p: number) => { let n = 0; for (let k = 0; k < 150; k++) { const g = longGuess({ M: b.M, p, share: .5, plan: LONG_DAYS[4], said: b.items.map(x => x.w ?? 0), here: ROLES, R }); b.finals.forEach((f, q) => { for (const r of ROLES) if (g[r]?.[q] === f.a) n++ }) } return n }
      expect(right(.9)).toBeGreaterThan(right(.3))
    }
  })
})

describe('長篇：什麼時候打開', () => {
  it('3 到 6 天都剛好六章，每天最後一包是晚上', () => {
    for (const d of [3, 4, 5, 6]) {
      const p = packsOf(d)
      expect(p.filter(x => x.k === 'book').map(x => x.cs[0])).toEqual([0, 1, 2, 3, 4, 5])
      for (let i = 0; i < d; i++) { const l = p.filter(x => x.d === i); expect(l[l.length - 1].k).toBe('night'); expect(l.map(x => x.at)).toEqual([...l.map(x => x.at)].sort((a, b) => a - b)) }
    }
  })
  it('時間到自己打開；還沒開始的那天只看得到人設；提早打開的不會關回去', () => {
    const g = game()
    expect(openCount(g, at(3, 22), true)).toBe(0)
    // 那天一早就看得到第一包，不用等到八點
    expect(openCount(g, at(4, 6), true)).toBe(1)
    expect(openCount(g, at(4, 10, 59), true)).toBe(1)
    expect(openCount(g, at(4, 11), true)).toBe(2)
    expect(openCount({ ...g, open: 3 }, at(4, 8), true)).toBe(3)
    expect(openCount(g, at(20), true)).toBe(packsOf(4).length)
    // 試玩不照時間
    expect(openCount(g, at(20), false)).toBe(1)
    // 按「到了」：只提早今天的，不會跳到晚上和明天
    const n = arriveOpens(g, at(4, 9))
    expect(n).toBeGreaterThan(1)
    const day = packsOf(4).filter(p => p.d === 0)
    expect(arriveOpens({ ...g, open: day.length }, at(4, 20))).toBeFalsy()
  })
  it('只看得到自己的本子；揭曉前看不到結局和真相', () => {
    const b = BOOKS[0], s = stepsOf(b, game(), [0]), end = s.findIndex(x => x.k === 'end')
    expect(s.filter(x => x.k === 'book').every(x => x.k === 'book' && x.r === 0)).toBe(true)
    expect(s.filter(x => x.k === 'book').length).toBe(6)
    expect(readable(s, packsOf(4).length, 'play')).toBeLessThanOrEqual(end)
    expect(readable(s, packsOf(4).length, 'done')).toBe(s.length)
    expect(s.slice(0, readable(s, 0, 'play')).map(x => x.k)).toEqual(['film', 'meet', 'role'])
  })
})

describe('長篇：算分和獎勵', () => {
  const b = BOOKS[0], right = b.finals.map(f => f.a), chk = Object.fromEntries(b.checks.map((c, i) => [i, c[3]]))
  it('都答對就是好結局、六章全對；城市和名字寫在獎勵上，程式演的由阿琵客串', () => {
    const g = game({ cast: ['a', 'b', 'c', ''], players: ['a', 'b', 'c'], names: { a: '小安', b: '小美', c: '阿凱' }, chk })
    const end = settleLong(b, g, Object.fromEntries(g.players.map((u, r) => [u, right.map((a, q) => q === r ? -1 : a)])), '2027-01-07', () => .5), done: LongGame = { ...g, phase: 'done', end }
    expect(end.ok).toBeGreaterThanOrEqual(b.end.need)
    expect(wonLong(b, done)).toBe(true)
    expect(end.chk).toBe(b.checks.length)
    // 結果存得進去、讀得回來
    expect(readLong(JSON.parse(JSON.stringify(done)))).toMatchObject({ phase: 'done', end: { ok: end.ok, g: end.g } })
    const f = longFactOf(b, done, 'x')
    expect(f).toMatchObject({ b: 'photo', d: '2027-01-07', c: '高雄', got: [2, 2, 2, 2, 2, 2], ok: true })
    for (const k of ['sheet', 'plain', 'fancy'] as const) { const svg = longPic(f, k); expect(svg).toContain('小安'); expect(svg).toContain('阿琵') }
  })
  it('檢查題錯一題，那一章就不是全對', () => {
    const wrong = { ...chk, 0: (chk[0] + 1) % b.checks[0][2].length }
    expect(chapterRight(b, wrong, b.checks[0][0])).toBe(1)
  })
  it('Claude 寫的也有郵票和海報；片名、名字裡的角括號只當文字', () => {
    const w = BOOKS[3], g = game({ id: 'w', names: { a: '<b>x', b: '小美' } }), f = longFactOf({ ...w, t: '<i>貓' }, g, '2027-01-04')
    for (const k of ['sheet', 'plain', 'fancy'] as const) { const svg = longPic(f, k); expect(svg.length).toBeGreaterThan(500); expect(svg).not.toMatch(/<b>x|<i>貓/) }
  })
  it('旅伴的手機寫了奇怪的東西：不要', () => {
    expect(readLong({ ...game(), id: 'zzz' })).toBeNull()
    expect(readLong({ ...game(), days: 9 })).toBeNull()
    expect(readLong({ ...game(), cast: ['x', 'a', '', ''] })?.cast).toEqual(['', 'a', '', ''])
  })
})

describe('請 Claude 寫長篇', () => {
  it('規則寫明景點；景點照天數分到六章', () => {
    expect(spotsByChapter(SPOTS)).toEqual([['櫛田神社'], ['中洲屋台街'], ['太宰府天滿宮'], ['九州國立博物館'], ['門司港車站'], ['福岡塔']])
    expect(longRules({ mood: '溫馨', lv: '普通', spots: SPOTS })).toContain('第一章：櫛田神社')
    expect(longRules({ mood: '溫馨', lv: '普通', spots: null })).not.toContain('櫛田神社')
  })
  it('照規則寫的過得了；景點、難度、缺東西的退回來', () => {
    const want = { mood: '搞笑' as const, lv: '普通' as const, spots: SPOTS }
    expect(longProblems(made, want)).toEqual([])
    expect(longRun(made).lv).toBe(50)
    expect(longProblems(made, { ...want, spots: null }).join()).toContain('place')
    expect(longProblems(made, { ...want, lv: '困難' }).join()).toContain('難度')
    expect(longProblems({ ...made, letters: [] }, want).length).toBeGreaterThan(0)
    expect(longProblems(null).length).toBeGreaterThan(0)
    expect(madeLong('不是 JSON')).toBeNull()
  })
})
