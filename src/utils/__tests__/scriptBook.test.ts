import { describe, expect, it } from 'vitest'
import { blindPrompt, bookProblems, bookScript, canPlay, cleanBook, levelRange, LEVEL_NAMES, LOOK_NAMES, parseBook, readBlind, scriptRules, type ScriptBook } from '../../../shared/scriptBook'
import { SCRIPTS } from '../../data/secretScripts'
import { castArt, chapterPic, cluePic } from '../../components/secret/scriptArt'
import { filmOf } from '../secretAward'
import { deal, readDay, settle, toContinue, type SecretDay } from '../secret'
import { madeScript, scriptOf } from '../secretScript'
import { CRIME_BOOK, TRUTH_BOOK } from './fixtures/scriptBooks'

const but = (b: ScriptBook, f: (x: ScriptBook) => void) => { const x = structuredClone(b); f(x); return x }
const own = (b: ScriptBook) => JSON.stringify(cleanBook(b))

describe('請 Claude 寫的劇本：檢查', () => {
  it('照規則寫的兩種都能玩，難度也算得出來', () => {
    expect(bookProblems(TRUTH_BOOK, { kind: 'truth', n: 3, lv: '普通' })).toEqual([])
    expect(bookProblems(CRIME_BOOK, { kind: 'crime', n: 4, lv: '普通' })).toEqual([])
    // 抓兇手那本的內容和內建的一樣，線索也一樣，難度就要一樣
    const s7 = SCRIPTS.find(s => s.id === 's7')!
    expect(bookScript(CRIME_BOOK).lv).toEqual(s7.lv)
    const [lo, hi] = levelRange('truth', '普通'), pt = bookScript(TRUTH_BOOK).lv.pt
    expect(pt >= lo && pt < hi).toBe(true)
  })
  it('從一大段回覆裡找出 JSON', () => {
    expect(parseBook(`好，寫好了：\n\`\`\`json\n${JSON.stringify(TRUTH_BOOK)}\n\`\`\`\n請貼回去`)).toEqual(TRUTH_BOOK)
    expect(bookProblems(parseBook('沒有程式碼'))[0]).toContain('讀不到內容')
    for (const x of [null, 3, [], {}, 'x', { kind: 'truth' }, { ...TRUTH_BOOK, roles: [null] }, { ...TRUTH_BOOK, questions: [{}] }, { ...CRIME_BOOK, clues: [null] }, { ...TRUTH_BOOK, docs: 5 }]) expect(bookProblems(x).length).toBeGreaterThan(0)
  })
  it.each<[string, ScriptBook, (b: ScriptBook) => void, string]>([
    ['只用一句話就答得出來', TRUTH_BOOK, b => { b.questions[0].proof[0].out = [0, 1, 2] }, '太簡單'],
    ['正確答案也被排除', TRUTH_BOOK, b => { b.questions[0].proof[0].out = [3] }, '正確答案也排除'],
    ['有選項排除不掉', TRUTH_BOOK, b => { b.questions[2].proof = b.questions[2].proof.slice(0, 1) }, '答案不只一個'],
    ['引用的句子不存在', TRUTH_BOOK, b => { b.questions[1].proof[0].says = '根本沒有這一句' }, '找不到「根本沒有這一句」'],
    ['用到的句子沒標重要', TRUTH_BOOK, b => { b.roles[1].chapters[2][0] = b.roles[1].chapters[2][0].slice(1) }, '沒有標成重要'],
    ['像翻譯的句子', TRUTH_BOOK, b => { b.truth[0] = '然而他們進行了調查。' }, '不好讀'],
    ['檢查點洩底', TRUTH_BOOK, b => { b.checkpoints![0].options[1] = '送報的年輕人' }, '洩底'],
    ['檢查點不夠', TRUTH_BOOK, b => { b.checkpoints = [] }, '檢查點至少要三題'],
    ['大括號', TRUTH_BOOK, b => { b.film[0] = '歡迎來到 {國家}。' }, '只能用 {城}'],
    ['兇手寫錯人', CRIME_BOOK, b => { b.killer = '古董商' }, '第二題的答案要是兇手'],
    ['推理用到本子', CRIME_BOOK, b => { b.questions[1].proof[0] = { who: '徒弟', says: '你氣到抓起銅鐘擺', out: [1] } }, '不能用角色的本子'],
    ['要靠兇手撿到的東西', CRIME_BOOK, b => { for (const c of b.clues!) if (c.at === 2) c.by = c.by === '古董商' ? '醫生' : c.by }, '每個人都要剛好撿到兩件'],
    ['同一站撿到兩件', CRIME_BOOK, b => { b.clues![1].at = 4; b.clues![6].at = 1 }, '不同的人撿到'],
  ])('擋下來：%s', (_n, book, f, say) => { expect(bookProblems(but(book, f)).join('')).toContain(say) })
  it('兇手那一題要靠兇手自己撿到的東西才行，就退回', () => {
    // 醫生（共犯）和古董商交換撿到的東西：電話帳單變成在共犯手上
    const b = but(CRIME_BOOK, x => { const c = x.clues!; [c[0].by, c[2].by] = [c[2].by, c[0].by] })
    expect(bookProblems(b)).toEqual(['兇手那一題，要只靠沒有動手的人撿到的東西就答得出來。'])
  })
  it('難度、人數、種類跟要的不一樣會說清楚', () => {
    expect(bookProblems(TRUTH_BOOK, { lv: '困難' })[0]).toMatch(/難度算出來是 \d+ 分，「困難」要 55 到 100 分/)
    expect(bookProblems(TRUTH_BOOK, { n: 4 })).toEqual(['要 4 個角色，現在是 3 個。'])
    expect(bookProblems(TRUTH_BOOK, { kind: 'crime' })[0]).toContain('抓兇手')
  })
  it('只存認得的欄位；沒挑造型的補上沒人用的', () => {
    const b = cleanBook(but(CRIME_BOOK, x => { Object.assign(x, { html: '<script>' }); Object.assign(x.roles[0], { onclick: 'x', look: '畫家' }); x.roles[0].chapters[0][0] = `!*${x.roles[0].chapters[0][0]}` }))
    expect(JSON.stringify(b)).not.toMatch(/onclick|<script>/)
    expect(b.roles[0].chapters[0][0]).toMatch(/^\*!/)
    const looks = bookScript(b).made!.looks
    expect(looks[0]).toBe('畫家')
    expect(new Set(looks).size).toBe(4)
    expect(looks.every(l => LOOK_NAMES.includes(l))).toBe(true)
  })
  it('規則：每一種人數、難度都寫得出來，兩種的格式不一樣', () => {
    for (const lv of LEVEL_NAMES) for (const n of [2, 3, 4, 5, 6]) for (const kind of ['truth', 'crime'] as const) {
      const t = scriptRules({ kind, n, mood: '溫馨', lv })
      expect(t).not.toMatch(/undefined|\[object/)
      expect(t).toContain(`給 ${kind === 'crime' ? 4 : n} 個人玩`)
      expect(t.includes('"clues"')).toBe(kind === 'crime')
      expect(t.includes('"checkpoints"')).toBe(kind === 'truth')
    }
  })
  it('試解：抓兇手的不給本子，不然答案就在裡面', () => {
    expect(blindPrompt(CRIME_BOOK)).not.toContain('你氣到抓起銅鐘擺')
    expect(blindPrompt(TRUTH_BOOK)).toContain('【麵攤老闆】')
    expect(blindPrompt(TRUTH_BOOK)).not.toMatch(/【[^】]*】\n1\. [*!]/)
    expect(readBlind(TRUTH_BOOK, '答案：4,2,3\n不好讀：沒有')).toEqual({ right: 3, rough: '' })
    expect(readBlind(TRUTH_BOOK, '答案：1，2，3\n不好讀：麵攤老闆 3')).toEqual({ right: 2, rough: '麵攤老闆 3' })
    expect(readBlind(TRUTH_BOOK, '不知道').right).toBe(-1)
  })
})

describe('請 Claude 寫的劇本：玩', () => {
  const P = ['a', 'b', 'c', 'd'], names = { a: '小安', b: '小美', c: '阿凱', d: '小雨' }
  const start = (b: ScriptBook, n: number, more: object = {}) => deal({ date: '2026-01-04', mode: 'script', by: 'a', players: P.slice(0, n), names, stops: [], past: [], own: own(b), ...more }).day
  it('整本跟著那一天走，存了再讀回來一樣', () => {
    const d = start(TRUTH_BOOK, 3), back = readDay(JSON.parse(JSON.stringify(d)), d.date)!
    expect(back).toEqual({ ...d, pub: {} })
    expect(back.sc).toBe('w')
    expect(scriptOf(back).t).toBe('第十三下鐘聲')
  })
  it('旅伴放了壞的、人數不對，這一天就不能玩', () => {
    const d = start(TRUTH_BOOK, 3)
    expect(readDay({ ...d, own: '{"kind":"truth"}' }, d.date)).toBeNull()
    expect(readDay({ ...d, own: undefined }, d.date)).toBeNull()
    expect(readDay({ ...d, own: 'x'.repeat(50000) }, d.date)).toBeNull()
    expect(readDay({ ...d, players: P }, d.date)).toBeNull()
    expect(readDay({ ...start(CRIME_BOOK, 4), players: P.slice(0, 3) }, d.date)).toBeNull()
    // 內建的不看 own
    expect(scriptOf(readDay({ ...d, sc: 's3' }, d.date)!).id).toBe('s3')
  })
  it('人不夠分兩天，第二天是同一本', () => {
    const d = start(TRUTH_BOOK, 2), done: SecretDay = { ...d, shown: ['1', 'g', '2', '3', '4', 'v'], phase: 'done', end: settle({ ...d, shown: ['v'] }, { hands: {}, cards: {}, votes: { a: { v: 1, a: [1, 1, 2] }, b: { v: 1, a: [0, 0, 0] } }, env: {} }) }
    expect(done.end!.stars.a).toBe(3)
    const cont = toContinue([done])!
    const next = deal({ date: '2026-01-05', mode: 'script', by: 'a', players: cont.players, names, stops: [], past: [done], cont }).day
    expect([next.from, next.own]).toEqual([d.date, d.own])
  })
  it('抓兇手的算法一樣，沒有電影海報', () => {
    const d = start(CRIME_BOOK, 4), s = madeScript(d.own!)!, right = s.q.map(q => q[2])
    const e = settle({ ...d, shown: ['v'], phase: 'reveal' }, { hands: {}, cards: {}, votes: Object.fromEntries(d.players.map(u => [u, { v: 1, a: right }])), env: {} })
    expect(e.done[d.players[s.crime!.killer]]).toBe(false)
    expect(filmOf({ ...d, phase: 'done', end: e }, { days: [], city: '月見', stops: () => [] })).toBeNull()
  })
  it('每個造型、章節圖、撿到的東西都畫得出來', () => {
    const s = structuredClone(bookScript(CRIME_BOOK))
    for (const l of LOOK_NAMES) { s.made!.looks[0] = l; expect(castArt(s, 0)).toContain('<svg') }
    expect(cluePic(s, 7)).toContain('>8<')
    expect(chapterPic(s, 0, 0)).toBe('')
  })
  it('canPlay 收下整理過的', () => { expect([TRUTH_BOOK, CRIME_BOOK].every(b => canPlay(JSON.parse(own(b))))).toBe(true) })
})
