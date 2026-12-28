import { describe, expect, it } from 'vitest'
import { ACH_ART } from '../../data/badgeArt'
import { CASES } from '../../data/secretCases'
import { SCRIPTS, type ScriptId } from '../../data/secretScripts'
import { poster, ticket } from '../../components/secret/award/posterArt'
import type { Day } from '../../stores/types'
import { buildCollection, buildTripFacts, factsKey, stopNames, type TripFacts } from '../collection'
import { deal, readDay, settle, type Line, type SecretDay, type SecretEnd } from '../secret'
import { filmOf, perfect, secretFacts, ticketOf } from '../secretAward'

const NAMES: Record<string, string> = { a: '小安', b: '小美', c: '阿凱', d: '阿哲', e: '小雨', f: '阿德' }
const end = (players: string[], o: Partial<SecretEnd> = {}): SecretEnd => ({ who: [], tasks: {}, done: {}, hit: {}, stars: Object.fromEntries(players.map(u => [u, 0])), lines: Object.fromEntries(players.map(u => [u, [] as Line[]])), fakes: {}, used: [], ...o })
const script = (sc: ScriptId, players: string[], o: Partial<SecretEnd> = {}, date = '2027-01-04', more: Partial<SecretDay> = {}): SecretDay => {
  const d = deal({ date, mode: 'script', by: 'a', players, names: NAMES, stops: [], past: [], sc }).day
  return { ...d, players, phase: 'done', end: end(players, o), ...more }
}
const opt = { days: [] as SecretDay[], city: '高雄', stops: () => ['駁二', '哈瑪星', '駁二', '旗津', '西子灣', '瑞豐夜市'] }
const all = (l: string[], v = true) => Object.fromEntries(l.map(u => [u, v]))

describe('海報', () => {
  it('沒解開也有；每個人三題都對才是滿分；湯王不用答對', () => {
    const p = ['a', 'b', 'c']
    expect(filmOf(script('s3', p, { done: all(p, false) }), opt)?.ok).toBe(0)
    expect(filmOf(script('s3', p, { done: { a: true, b: true, c: false } }), opt)?.ok).toBe(1)
    expect(filmOf(script('s3', p, { done: all(p) }), opt)?.ok).toBe(2)
    const five = ['a', 'b', 'c', 'd', 'e']
    expect(perfect(script('s5', five, { done: { ...all(five), d: false } }))).toBe(true)
    expect(perfect(script('s5', five, { done: { ...all(five), a: false } }))).toBe(false)
  })
  it('兇手劇本看有沒有人拿滿 7 顆，小遊戲和全隊目標不算', () => {
    const p = ['a', 'b', 'c', 'd'], of = (l: Line[]) => perfect(script('s7', p, { lines: { a: l, b: [], c: [], d: [] } }))
    expect(of([{ n: 6, t: '答對 3 題' }, { n: 1, t: '守住祕密' }])).toBe(true)
    expect(of([{ n: 5, t: '沒被猜中' }, { n: 2, t: '時間沒被看穿' }])).toBe(true)
    expect(of([{ n: 4, t: '保護了兇手' }, { n: 3, t: '沒被猜中' }])).toBe(true)
    expect(of([{ n: 5, t: '沒被猜中' }, { n: 4, t: '讀秒高手' }, { n: 1, t: '全隊目標' }])).toBe(false)
  })
  it('星星最多的領銜，同分一起；拍攝地點不重複，最多四個', () => {
    const p = ['a', 'b', 'c'], f = filmOf(script('s3', p, { stars: { a: 3, b: 5, c: 5 } }), opt)!
    expect(f).toMatchObject({ s: 's3', c: '高雄', p: ['小安', '小美', '阿凱'], top: [1, 2] })
    expect(f.at).toHaveLength(4)
    expect(new Set(f.at).size).toBe(4)
    expect([f.at[0], f.at[3]]).toEqual(['駁二', '瑞豐夜市'])
  })
  it('兩天的劇本：第一天沒有，第二天兩天的星星和地點一起算', () => {
    const p = ['a', 'b'], one = script('s4', p, { stars: { a: 3, b: 0 } }), two = script('s4', p, { stars: { a: 5, b: 7 } }, '2027-01-05', { from: '2027-01-04' }), asked: string[][] = []
    const o = { days: [one, two], city: '高雄', stops: (d: string[]) => { asked.push(d); return [] } }
    expect(filmOf(one, o)).toBeNull()
    expect(filmOf(two, o)?.top).toEqual([0])
    expect(asked).toEqual([['2027-01-04', '2027-01-05']])
  })
  it('每一張都畫得出來，名字和地點有跳脫，id 不重複', () => {
    for (const s of SCRIPTS) for (const ok of [0, 1, 2] as const) {
      const f = { s: s.id, d: '2027-01-04', c: '<b>', p: s.roles.slice(1).map((_, i) => `<i>${i}`), top: [0], ok, at: ['A&B'] }, svg = poster(f)
      expect(svg).not.toMatch(/undefined|NaN|<b>|<i>/)
      expect(svg).toContain('A&amp;B')
      expect(svg).toContain('特別客串')
      const ids = [...(svg + poster(f)).matchAll(/ id="([^"]+)"/g)].map(m => m[1])
      expect(new Set(ids).size).toBe(ids.length)
      expect(poster(f, true).includes('<image')).toBe(false)
      expect(svg.includes('<image')).toBe(ok === 2)
      // 防爆雷：滿分版換成一般版的圖，章還是滿分
      const safe = poster(f, false, true)
      expect(safe).not.toContain('<image')
      if (ok === 2) expect(safe).toContain('滿分')
    }
  })
})

describe('票根', () => {
  const play = (right: boolean) => {
    const p = ['a', 'b', 'c'], g = deal({ date: '2027-01-04', mode: 'case', by: 'a', players: p, names: NAMES, stops: [], past: [], k: 2 }), t = JSON.parse(g.env.z.truth) as { c: number; h: number }
    const cop = p.find(u => !g.day.wit!.includes(u))!
    const e = settle({ ...g.day, phase: 'reveal' }, { hands: g.hands, cards: {}, env: g.env, votes: { [cop]: { v: 1, a: [right ? t.c : (t.c + 1) % 4, t.h, 0, 0, 0] } } })
    // 存進雲端再讀回來，真相還在
    return { t, cop, day: readDay(JSON.parse(JSON.stringify({ ...g.day, phase: 'done', end: e })), '2027-01-04')! }
  }
  it('破案寫上誰、在哪裡；沒破案不說', () => {
    const { t, cop, day } = play(true), k = ticketOf(day, '高雄')!
    expect(k).toMatchObject({ k: 2, ok: true, a: [t.c, t.h], cops: [NAMES[cop]] })
    expect(k.wits).toHaveLength(2)
    expect(ticket(k)).toContain(CASES[2].sus[t.c][0])
    // 防爆雷版：圖裡連藏起來的字都沒有答案，別張也看不出來
    const safe = ticket(k, true)
    expect(safe).toContain('答案保密')
    for (const x of [...CASES[2].sus, ...CASES[2].loc]) expect(safe).not.toContain(x[0])
    const no = ticketOf(play(false).day, '高雄')!
    expect(no.ok).toBe(false)
    expect(ticket(no)).toContain('真相還沒找到')
  })
})

describe('祕密行動的成就', () => {
  const day = (i: number, mode: 'spy' | 'all', o: Partial<SecretEnd>, more: Partial<SecretDay> = {}): SecretDay => {
    const p = ['a', 'b', 'c'], date = `2027-01-0${4 + i}`
    return { ...deal({ date, mode, by: 'a', players: p, names: NAMES, stops: [], past: [] }).day, phase: 'done', end: end(p, o), ...more }
  }
  const game = (win: string[]) => ({ id: 'ten' as const, win, pot: [1, 2, 4], got: {}, c: true })
  it('只算我自己的；共用一支手機時誰做到都算', () => {
    const days = [day(0, 'spy', { who: ['a'], hit: { a: false }, tasks: { a: 'x' }, done: { a: true }, stars: { a: 5, b: 1, c: 1 } }, { games: [game(['a']), game(['b'])] }), day(1, 'all', { tasks: { a: 'x', b: 'y', c: 'z' }, done: { a: true, b: true, c: false }, hit: { a: true, b: false, c: true }, stars: { a: 1, b: 4, c: 1 } })]
    const o = { days, city: '高雄', stops: () => [] }
    expect(secretFacts({ ...o, me: 'a' })).toMatchObject({ hits: { mission: '2027-01-04', actor: '2027-01-04' }, sec: { days: [{ game: 1, star: 1, job: 1 }, { game: 0, star: 0, job: 1 }] } })
    expect(secretFacts({ ...o, me: 'a' })!.hits).not.toHaveProperty('unseen')
    expect(secretFacts({ ...o, me: 'c' })!.hits).not.toHaveProperty('actor')
    expect(secretFacts({ ...o, me: null })).toMatchObject({ hits: { unseen: '2027-01-05' }, sec: { days: [{ game: 2 }, { job: 2 }] } })
    expect(secretFacts({ ...o, me: 'z' })).toBeNull()
  })
  const facts = (days: SecretDay[]): TripFacts => {
    const trip: Day[] = Array.from({ length: 6 }, () => ({ dateStr: '', events: [] }))
    return buildTripFacts({ title: '高雄', startDate: '2027-01-04', days: trip, actual: {}, diaries: [], myUid: 'a', people: 2, expenses: [], base: 'TWD', currencies: {}, airports: {}, now: new Date(2027, 0, 20), secret: { days, me: 'a', city: '高雄' } })!
  }
  it('沒玩過的人看不到這些成就；玩過就有，六張海報都有才算收齊', () => {
    const none = buildCollection({ t: facts([]) }, { today: '2027-01-20' })
    expect([none.secret, none.achievements.length, facts([]).sec]).toEqual([false, 36, undefined])
    expect(buildCollection({ t: facts([]) }, { today: '2027-01-20', secret: true }).achievements).toHaveLength(49)
    const list = SCRIPTS.map((s, i) => script(s.id, Object.keys(NAMES).slice(0, s.roles.length), {}, `2027-01-0${4 + i}`)), of = (l: SecretDay[]) => buildCollection({ t: facts(l) }, { today: '2027-01-20' })
    const got = (c: ReturnType<typeof of>, id: string) => c.achievements.find(a => a.id === id)!
    expect(got(of(list.slice(1)), 'cinema')).toMatchObject({ sticker: null, have: 5 })
    const c = of(list)
    expect(got(c, 'cinema').sticker?.date).toBe('2027-01-09')
    expect(got(c, 'streak').sticker?.date).toBe('2027-01-08')
    expect([c.films.length, c.films[0].d, c.films[0].tripTitle]).toEqual([6, '2027-01-09', '高雄'])
    // 同一部演兩次還是一部
    expect(got(of([list[0], script(SCRIPTS[0].id, ['a', 'b'], {}, '2027-01-08')]), 'cinema').have).toBe(1)
  })
  it('雲端讀回來欄位順序不同，不當成有改', () => {
    const f = facts([script('s2', ['a', 'b'])]), flip = (v: unknown): unknown => Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v
    expect(factsKey(flip(f) as TripFacts)).toBe(factsKey(f))
    expect(factsKey(facts([]))).not.toBe(factsKey(f))
  })
  it('每張成就都有自己的圖', () => { for (const id of ['mission', 'gamer', 'daystar', 'streak', 'actor', 'eye', 'agent', 'unseen', 'refute', 'sleuth', 'noon', 'sealed', 'cinema']) expect(ACH_ART[id]).toBeTruthy() })
})

describe('拍攝地點', () => {
  const e = (id: string, title: string, time: string, category = 'fun') => ({ id, title, time, category, location: '', cost: 0 }) as Day['events'][number]
  const o = { startDate: '2027-01-04', days: [{ dateStr: '', events: [e('2', '旗津（渡輪）', '13:00'), e('1', '駁二', '10:00'), e('3', '飯店', '20:00', 'stay')] }] }
  const rec = (s: string) => ({ s, by: 'checkin', d: '2027-01-04', t: '', p: '', at: '' }) as never
  it('有按到了的優先，都沒按就用排好的，記了沒去的不算', () => {
    expect(stopNames({ ...o, actual: {} }, ['2027-01-04'])).toEqual(['駁二', '旗津'])
    expect(stopNames({ ...o, actual: { 1: rec('skipped') } }, ['2027-01-04'])).toEqual(['旗津'])
    expect(stopNames({ ...o, actual: { 2: rec('visited') } }, ['2027-01-04'])).toEqual(['旗津'])
  })
})
