import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { setBoom, setKit, castVote, clueLines, finishDay, openLetters, revealDay, secret, secretOn, setSecretOn, startNight, startSecretDay, boxOn, readNotes, saveNotes, placeBet, postLine, notesDay } from '../../services/secret'
import { useTripStore } from '../../stores/trip'
import { cleanMenu, menuEntries } from '../../utils/menuPrefs'
import { quickChoices } from '../../utils/quickPrefs'
import { PIN_FACTS } from '../../data/secretPin'
import { boomOf, cleared, readKey } from '../../utils/secretBomb'
import { guessWho, taskOf, type SecretDay } from '../../utils/secret'
import { checks, foundBy, keyIds, lineAt, scriptOf } from '../../utils/secretScript'
import { readTruth } from '../../utils/secretCase'
import type { Event } from '../../stores/types'
import PinSheet from '../secret/PinSheet.vue'
import PinNight from '../secret/PinNight.vue'
import PinReveal from '../secret/PinReveal.vue'
import BombSheet from '../secret/BombSheet.vue'
import BombNight from '../secret/BombNight.vue'
import BombBox from '../secret/BombBox.vue'
import BombReveal from '../secret/BombReveal.vue'
import SecretStrip from '../secret/SecretStrip.vue'
import SecretPlot from '../secret/SecretPlot.vue'
import CaseSheet from '../secret/CaseSheet.vue'
import BookSheet from '../secret/BookSheet.vue'
import CaseBoard from '../secret/CaseBoard.vue'
import { goalOf } from '../secret/story'
import SecretBet from '../secret/SecretBet.vue'
import SecretSoFar from '../secret/SecretSoFar.vue'
import SecretRecap from '../secret/SecretRecap.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/today', query: {} }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
enableAutoUnmount(afterEach)

const DATE = '2027-01-04', now = new Date(2027, 0, 4, 10), stubs = { 'font-awesome-icon': true }
const ev = (id: string, time: string): Event => ({ id, title: id, location: '', category: 'fun', time, cost: 0 })
beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  const store = useTripStore()
  store.startDate = DATE
  store.days = [{ dateStr: '1/4 (Mon)', events: [ev('神社', '10:00'), ev('拉麵', '12:00'), ev('老街', '15:00'), ev('夜景', '18:00')] }]
  store.travelers = ['x', 'y', 'z']
  store.travelerNames = { x: '小安', y: '小美', z: '阿凱' }
  Object.assign(secret, { tripId: 't', uid: 'me', kind: 'local', ready: true, main: null, days: {}, boxes: {}, demoDate: '', seen: [] })
})

describe('祕密行動：沒打開就完全看不到', () => {
  const inMenu = (on: boolean) => { const e = menuEntries({ ...cleanMenu(null), secret: on }); return [...e.bar, ...e.more, ...e.off].some(i => i.id === 'secret') }
  const inQuick = (on: boolean) => quickChoices({ ...cleanMenu(null), secret: on }, { ai: true, tripId: 't' }).some(g => g.list.some(a => a.id === 'secret'))

  it('選單、快速動作、今天頁、旅程回顧都沒有；打開才有', async () => {
    expect([inMenu(false), inQuick(false), inMenu(true), inQuick(true)]).toEqual([false, false, true, true])
    const strip = mount(SecretStrip, { props: { now }, global: { stubs } }), recap = mount(SecretRecap, { global: { stubs } })
    expect([strip.text(), recap.text()]).toEqual(['', ''])
    await setSecretOn(true, 'one')
    await flushPromises()
    expect(secretOn.value).toBe(true)
    expect(strip.text()).toContain('今天還沒開始')
    expect(recap.text()).toBe('')
  })
})

describe('祕密行動：一支手機玩一天', () => {
  it('發牌、拆信、投票、揭曉、算星星，紀錄存在這支手機', async () => {
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'all', ['x', 'y', 'z'])
    const day = () => secret.days[DATE]
    expect(day().players).toEqual(['x', 'y', 'z'])
    await openLetters(DATE, ['0', 'g', '1'])
    // 線索只說種類和關鍵字，不說是誰的
    const clues = [...clueLines(day(), '0'), ...clueLines(day(), '1')].join('')
    expect(clues).toContain('桌上有 5 個任務：3 個是你們的，2 個是假的，沒有人拿到。')
    expect(clues).toContain('其中 2 個是假任務的')
    for (const n of ['小安', '小美', '阿凱']) expect(clues).not.toContain(n)
    // 筆記每天一份，劇情頁看得到
    saveNotes(DATE, { ...readNotes(DATE), x: { y: { feel: 2, t: '一直笑' } }, free: '先問阿凱' })
    expect(readNotes('2099-01-01')).toEqual({ x: {}, free: '', nx: {}, seq: [] })
    expect(mount(SecretPlot, { global: { stubs } }).get('[data-test="plot-notes"]').text()).toMatch(/怪怪的，一直笑.*先問阿凱/s)
    await startNight(DATE)
    for (const u of day().players) await castVote(DATE, u, { jobs: Object.fromEntries(guessWho(day(), u).map(t => [t, boxOn(DATE).hands[t].slot])), done: true })
    await revealDay(DATE)
    expect(day().phase).toBe('reveal')
    await finishDay(DATE)
    expect(day().phase).toBe('done')
    // 每個人做到 2、猜中另外兩個人 2，任務都被猜中；抽到要被猜中才算演得像的那個任務，再多 2
    for (const u of day().players) expect(day().end!.stars[u]).toBe(taskOf(boxOn(DATE).hands[u])!.id === 'cast' ? 6 : 4)
    expect(localStorage.length).toBeGreaterThan(0)
    const recap = mount(SecretRecap, { global: { stubs } })
    expect(recap.text()).toContain('3 個人完成任務，0 個人沒被猜中')
  })
})

describe('祕密行動：偵探任務和劇本殺', () => {
  const day = (d = DATE) => secret.days[d]

  it('偵探任務：沒打開的信，證物和證詞都看不到；證人晚上不用作答', async () => {
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'case', ['x', 'y', 'z'], { k: 0 })
    const cop = day().players.find(u => !day().wit!.includes(u))!
    const sheet = () => mount(CaseSheet, { props: { day: day(), uid: cop }, global: { stubs: { ...stubs, teleport: true } } }).text()
    expect(sheet()).toContain('封信打開後才看得到')
    await openLetters(DATE, day().letters.map(l => l.id))
    expect(sheet()).not.toContain('封信打開後才看得到')
    await startNight(DATE)
    const T = readTruth(boxOn(DATE).env.z)!
    await castVote(DATE, cop, { a: [T.c, T.h, T.liar, T.ord.indexOf('d'), 1], done: true })
    await revealDay(DATE)
    await finishDay(DATE)
    expect(day().phase).toBe('done')
    expect(day().end!.stars[cop]).toBeGreaterThanOrEqual(5)
  })

  it('想騙大家的角色：讀到那一章之後，自己的本子才寫不一樣的贏法，別人看到的都一樣', async () => {
    await setSecretOn(true, 'one')
    const all = ['x', 'y', 'z', 'p', 'q']
    await startSecretDay(DATE, 'script', all, { sc: 's5' })
    const bad = day().players[scriptOf(day()).bad!], other = day().players[0]
    expect(goalOf(day(), bad)).toEqual(goalOf(day()))
    await openLetters(DATE, ['1', '2'])
    expect(goalOf(day(), bad).stars).toEqual([['沒被猜中', 4], ['被猜中了', 2]])
    expect(goalOf(day(), other)).toEqual(goalOf(day()))
  })

  it('有兇手的劇本：撿到東西拿去問人，被問的人選一句說，晚上看兇手有沒有逃掉', async () => {
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'script', ['x', 'y', 'z', 'p'], { sc: 's7' })
    const s = scriptOf(day()), { killer, ev } = s.crime!, clue = ev[0], by = day().players[clue.by], on = day().players[clue.on]
    const book = (uid: string) => mount(BookSheet, { props: { day: day(), uid }, global: { stubs: { ...stubs, teleport: true } } }), board = () => mount(CaseBoard, { props: { day: day() }, global: { stubs } }).text()
    expect(goalOf(day(), day().players[killer]).win).not.toContain('你是兇手')
    await openLetters(DATE, ['1'])
    expect(clueLines(day(), '1').join()).toContain('兩個人撿到了東西')
    const mine = book(by)
    expect(mine.text()).toContain(clue.n)
    // 沒撿到的人看不到是什麼，案件板也只寫有幾個人還沒問
    expect(book(on).text()).not.toContain(clue.n)
    expect(board()).not.toContain(clue.n)
    expect(board()).toContain('有 2 個人撿到東西')
    await mine.find(`[data-test="ev-to-${clue.on}"]`).trigger('click')
    await mine.find('[data-test="ev-ask"]').trigger('click')
    await flushPromises()
    const asked = book(on)
    expect(asked.text()).toContain('拿著東西來問你')
    await asked.find('[data-test="ev-say-1"]').trigger('click')
    await asked.find('[data-test="ev-say"]').trigger('click')
    await flushPromises()
    expect(day().post).toEqual([`a0${clue.on}`, 's01'])
    expect(board()).toContain(clue.say[1].replace('!', ''))
    expect(board()).not.toContain(clue.say[0].replace('!', ''))
    await openLetters(DATE, ['2', '3', '4'])
    expect(goalOf(day(), day().players[killer]).win).toContain('你是兇手')
    await startNight(DATE)
    for (const e of ev) expect(board()).toContain(e.n)
    for (const u of day().players) await castVote(DATE, u, { a: s.q.map(q => q[2]), done: true })
    await revealDay(DATE)
    await finishDay(DATE)
    expect(day().end!.done[day().players[killer]]).toBe(false)
    expect(mount(SecretRecap, { global: { stubs } }).text()).toContain('兇手被抓到了')
  })

  it('劇本殺人比角色少：第一天答檢查點，第二天補齊本子再說真相，筆記和貼的句子跟著走', async () => {
    const NEXT = '2027-01-05'
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'script', ['x', 'y'], { sc: 's4' })
    const c = scriptOf(day())!
    expect(c.roles.length).toBeGreaterThan(2)
    await openLetters(DATE, day().letters.map(l => l.id))
    const id = keyIds(c, 0).find(k => !lineAt(c, k)!.shy)!
    await postLine(DATE, day().players[0], id)
    // 本子裡一次只能選一句，點別句就換過去；共用一支手機時不能放進筆記，別人看得到
    const book = mount(BookSheet, { props: { day: day(), uid: day().players[0] }, global: { stubs: { ...stubs, teleport: true } } }), rows = book.findAll('[data-test="book-line"]')
    const on = () => rows.map((x, i) => x.attributes('aria-pressed') === 'true' ? i : -1).filter(i => i >= 0)
    await rows[0].trigger('click')
    await rows[1].trigger('click')
    expect([on(), book.findAll('[data-test="book-post"]').length, book.find('[data-test="book-note"]').exists()]).toEqual([[1], 1, false])
    await rows[1].trigger('click')
    expect(on()).toEqual([])
    const board = (d: string) => mount(CaseBoard, { props: { day: day(d), uid: day(d).players[0] }, global: { stubs } }).text()
    expect(board(DATE)).not.toContain('留下的本子')
    saveNotes(DATE, { ...readNotes(DATE), free: '先看時間' })
    await startNight(DATE)
    for (const u of day().players) await castVote(DATE, u, { a: checks(day())!.map(x => x[3] as number), done: true })
    await revealDay(DATE)
    await finishDay(DATE)
    expect(Object.values(day().end!.stars)).toEqual([3, 3])

    await startSecretDay(NEXT, 'script', ['x', 'y'], { cont: day() })
    expect([day(NEXT).from, day(NEXT).players, day(NEXT).post]).toEqual([DATE, day().players, [id]])
    expect(readNotes(notesDay(day(NEXT))).free).toBe('先看時間')
    // 怎麼贏：第一天只答檢查點，第二天才是真相和押答案
    expect([goalOf(day()).stars, goalOf(day(NEXT)).stars.map(x => x[1])]).toEqual([[['檢查點，每答對一題', 1]], [2, 1, 1, 1, 1]])
    // 早上的前情提要：昨晚確認的事、還沒解開的問題
    const sofar = mount(SecretSoFar, { props: { day: day(NEXT) }, global: { stubs } }).text()
    for (const t of [...checks(day()).map(x => x[4]), ...c.q.map(q => q[0]), ...c.roles.slice(2).map(r => r.n)]) expect(sofar).toContain(t)
    // 中午：第二封信打開後才能押，押了不能改
    const [a, b] = day(NEXT).players, bet = () => mount(SecretBet, { props: { day: day(NEXT) }, global: { stubs } }).find('[data-test="bet-open"]').exists()
    await openLetters(NEXT, ['1'])
    await placeBet(NEXT, a, c.q[0][2])
    expect([bet(), boxOn(NEXT).votes[a]]).toEqual([false, undefined])
    await openLetters(NEXT, ['2'])
    expect(bet()).toBe(true)
    await placeBet(NEXT, a, c.q[0][2])
    await placeBet(NEXT, a, 9)
    expect(boxOn(NEXT).votes[a].bet).toBe(c.q[0][2])
    await openLetters(NEXT, day(NEXT).letters.map(l => l.id))
    await placeBet(NEXT, b, c.q[0][2])
    expect(boxOn(NEXT).votes[b]).toBeUndefined()
    // 撿到的本子：開會前只有撿到的人看得到，也只有他能貼
    const f = foundBy(day(NEXT), a)[0], line = `${f.r}${f.c}0`
    const mine = mount(BookSheet, { props: { day: day(NEXT), uid: a }, global: { stubs: { ...stubs, teleport: true } } })
    await mine.get(`[data-test="book-of-${f.r}"]`).trigger('click')
    expect(mine.get('[data-test="book-role"]').text()).toBe(`你撿到${c.roles[f.r].n}的本子`)
    await postLine(NEXT, b, line)
    expect(day(NEXT).post).not.toContain(line)
    await postLine(NEXT, a, line)
    expect(day(NEXT).post).toContain(line)
    expect(board(NEXT)).toContain(`${c.roles[f.r].n}的本子，撿到的人貼的`)
    expect(board(NEXT)).not.toContain('留下的本子')
    await startNight(NEXT)
    expect(board(NEXT)).toContain('留下的本子')
    for (const u of day(NEXT).players) await castVote(NEXT, u, { a: c.q.map(q => q[2] as number), done: true })
    await revealDay(NEXT)
    await finishDay(NEXT)
    for (const n of Object.values(day(NEXT).end!.stars)) expect(n).toBeGreaterThanOrEqual(6)
    expect([a, b].map(u => day(NEXT).end!.lines[u].some(l => l.t === '中午就押中'))).toEqual([true, false])
  })
})

describe('祕密行動：接頭和拆彈小隊', () => {
  const day = () => secret.days[DATE], g = { global: { stubs: { ...stubs, teleport: true } } }
  const hit = (w: ReturnType<typeof mount>, id: string) => w.get(`[data-test="${id}"]`).trigger('click').then(flushPromises)

  it('接頭：信只說送到了，內容在自己的身分裡；PIN 輸入一次就鎖住，先公布成功沒有再公布間諜', async () => {
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'pin', ['x', 'y', 'z'])
    const H = boxOn(DATE).hands, spy = day().players.find(u => H[u].spy)!, [p, q] = day().players.filter(u => u !== spy)
    const facts = H[p].pin!.f.map(i => PIN_FACTS[i].t), sheet = (uid: string) => mount(PinSheet, { props: { day: day(), uid }, ...g }).text()
    expect(sheet(p)).toContain(H[p].slot)
    expect(sheet(p)).not.toContain(facts[0])
    await openLetters(DATE, ['0', 'g', '1'])
    expect([...clueLines(day(), '0'), ...clueLines(day(), '1')].join()).not.toContain(facts[0])
    for (const f of facts) expect(sheet(p)).toContain(f)
    expect(sheet(spy)).toContain('你是間諜')
    await startNight(DATE)
    const w = mount(PinNight, { props: { day: day() }, ...g })
    for (const [u, to] of day().players.map(u => [u, u === p ? q : p])) {
      expect(w.text()).toContain(`把手機交給${day().names[u]}`)
      await hit(w, 'pin-me')
      await hit(w, `face-${to}`)
      for (const k of H[to].slot) await hit(w, `key-${k}`)
      await hit(w, 'pin-lock')
      await w.setProps({ day: { ...day() } })
    }
    await hit(w, 'secret-reveal')
    const r = mount(PinReveal, { props: { day: day() }, ...g })
    expect(r.text()).toContain('接頭成功')
    expect(r.text()).not.toContain(`間諜是${day().names[spy]}`)
    await hit(r, 'pin-tell')
    expect(r.text()).toContain(`間諜是${day().names[spy]}`)
    await hit(r, 'secret-finish')
    // 隊員互相接頭 3；間諜騙到第一個隊員的 PIN 3
    expect(day().end!.stars).toEqual({ [p]: 3, [q]: 3, [spy]: 3 })
    expect(mount(SecretRecap, g).text()).toContain(`接頭成功了，間諜是${day().names[spy]}`)
  })

  it('拆彈：說明書到了才看得到，三關照答案做就拆掉，沒說有間諜', async () => {
    await setSecretOn(true, 'one')
    await startSecretDay(DATE, 'bomb', ['x', 'y', 'z'])
    const H = boxOn(DATE).hands, u0 = day().players[0], pages = () => mount(BombSheet, { props: { day: day(), uid: u0 }, ...g }).text()
    expect(pages()).toContain(H[u0].pg![0])
    expect(pages()).not.toContain(H[u0].pg![1])
    expect(JSON.stringify(goalOf(day()))).not.toContain('間諜')
    await setKit(DATE, 0); await setKit(DATE, 1); await setKit(DATE, 2)
    expect(day().kit).toEqual([1, 2])
    await startNight(DATE)
    const k = readKey(boxOn(DATE).env.v)!, w = mount(BombNight, { props: { day: day() }, ...g })
    const start = () => hit(w, 'bomb-start')
    expect(w.text()).toContain('三關共用 140 秒')
    await start()
    await hit(w, `wire-${k.o[3]}`)
    expect(day().boom).toMatchObject({ s: 0, m: 1 })
    for (const i of k.o) await hit(w, `wire-${i}`)
    expect(day().boom).toMatchObject({ s: 1, m: 1, r: 0 })
    await start()
    expect(w.find('[data-test="bomb-lens"]').exists()).toBe(true)
    for (let i = 0; i < k.n; i++) await hit(w, 'dial-up')
    await hit(w, 'dial-ok')
    expect(day().boom!.s).toBe(2)
    await start()
    await setBoom(DATE, cleared(boomOf(day()), Date.now()))
    await flushPromises()
    expect(day().boom!.w).toBe('y')
    // 有了結果就不能改
    await setBoom(DATE, { ...day().boom!, w: 'n' })
    expect(day().boom!.w).toBe('y')
    for (const u of day().players) await castVote(DATE, u, { who: '' })
    await revealDay(DATE)
    const r = mount(BombReveal, { props: { day: day() }, ...g })
    expect(r.text()).not.toContain('間諜')
    await hit(r, 'bomb-twist')
    await hit(r, 'secret-finish')
    const spy = day().players.find(u => H[u].spy)
    for (const u of day().players) expect(day().end!.stars[u]).toBe(u === spy ? 1 : spy ? 3 : 5)
    expect(mount(SecretRecap, g).text()).toContain('炸彈拆掉了')
  })

  it('大按鈕：連按對的次數；按錯算失誤，時間到就爆', async () => {
    vi.useFakeTimers()
    const d = { ...({} as SecretDay), kit: [], boom: undefined }, k = { o: [0, 1, 2, 3], n: 3, c: 1, m: 1, d: [2, 3, 4] }
    const w = mount(BombBox, { props: { day: d, b: { s: 2, m: 0, l: 60, r: 1 }, k, secs: 55, msg: '' }, ...g }), b = w.get('[data-test="bomb-push"]')
    const tap = async (n: number) => { for (let i = 0; i < n; i++) { await b.trigger('pointerdown'); await b.trigger('pointerup') } vi.advanceTimersByTime(1500) }
    await tap(2)
    expect(w.emitted('slip')![0]).toEqual(['按了 2 下，不對。'])
    await tap(3)
    expect(w.emitted('clear')).toHaveLength(1)
    // 按住的那一種：放開時看秒數最後一個數字
    await w.setProps({ k: { ...k, m: 0, d: [2, 5, 4] } })
    await b.trigger('pointerdown'); vi.advanceTimersByTime(800); await b.trigger('pointerup')
    expect(w.emitted('clear')).toHaveLength(2)
    vi.useRealTimers()
  })
})
