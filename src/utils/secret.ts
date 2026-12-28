/**
 * 祕密行動：發牌、信封什麼時候開、算星星（純函式）。存取在 src/services/secret.ts，題庫在 src/data/secretTasks.ts。
 *
 * 一天有一份大家都看得到的紀錄（SecretDay），其他是祕密：
 * - hand 每個人的任務、card 選了哪個超能力、vote 晚上猜了誰：今晚揭曉前只有本人看得到
 * - env 信封裡的字：那一封打開後才看得到
 */
import { CARDS, EVENTS, FAKES, GOALS, LEVELS, MEALS, ROLES, SPECIAL_TASKS, TASKS, type CardId, type GameId, type RawTask, type TaskKind } from '../data/secretTasks'
import { CASES } from '../data/secretCases'
import type { ScriptId } from '../data/secretScripts'
import { hm } from './actual'
import { dealCase, settleCase } from './secretCase'
import { dealBomb, packKey, settleBomb, type Boom } from './secretBomb'
import { crimeOf, okStep, settleCrime } from './secretCrime'
import { dealPin, settlePin, spiesIn, type PinHand } from './secretPin'
import { fitsScript, goesOn, isScript, lineAt, madeScript, scriptOf, settleScript } from './secretScript'

export type SecretMode = 'spy' | 'all' | 'pin' | 'bomb' | 'case' | 'script'
/** 短片、簡報、結局用哪一組 */
export type StoryId = 'spy' | 'all' | 'pin' | 'bomb' | 'case0' | 'case1' | 'case2' | 'case3' | ScriptId
export const MODES: { id: SecretMode; name: string; min: number; desc: string }[] = [
  { id: 'spy', name: '一個臥底', min: 3, desc: '一個人偷偷做任務，其他人找出是誰。' },
  { id: 'all', name: '人人有任務', min: 2, desc: '每個人都有祕密任務，晚上互猜。' },
  { id: 'pin', name: '接頭', min: 3, desc: '找出真的隊友，拿到他的 PIN。有人會混進來騙。' },
  { id: 'bomb', name: '拆彈小隊', min: 2, desc: '白天收說明書，晚上兩分鐘，用說的一起拆。' },
  { id: 'case', name: '偵探任務', min: 2, desc: '兩個證人，一個說謊。對照證物，找出真相。' },
  { id: 'script', name: '隨行劇本殺', min: 2, desc: '每人演一個角色，本子一章一章送來，一起找出真相。' },
]
export const modeName = (m: SecretMode) => MODES.find(x => x.id === m)!.name
/** 這一天玩的是什麼：案子和劇本用它的名字 */
export const dayTitle = (d: SecretDay) => d.mode === 'case' ? CASES[d.k ?? 0].n : d.mode === 'script' ? `${scriptOf(d).t}${d.from ? '（第二天）' : ''}` : modeName(d.mode)
/** w 是請 Claude 寫的劇本，短片和結局跟著劇本走 */
export const storyOf = (d: SecretDay): StoryId | 'w' => d.mode === 'case' ? `case${d.k ?? 0}` as StoryId : d.mode === 'script' ? scriptOf(d).id : d.mode
/** 有祕密任務的玩法 */
export const hasTasks = (d: SecretDay) => d.mode === 'spy' || d.mode === 'all'
/** 有超能力、餐桌諜對諜、補給箱的玩法 */
export const hasPower = (d: SecretDay) => hasTasks(d) || d.mode === 'pin'
/** 有案件板（案件簿）的玩法 */
export const hasBoard = (d: SecretDay) => d.mode === 'case' || d.mode === 'script'
export const MAX_PLAYERS = 6
/** 任務一天可以換幾次 */
export const MAX_SWAPS = 2

/** 一封信。clue 線索、game 小遊戲、event 突發事件；stop 到了哪一站打開，沒有的話 t 幾點打開 */
export interface Letter { id: string; k: 'clue' | 'game' | 'event'; stop?: string; t?: string; ev?: number }
/** win 誰贏了；pot 每顆蛋裡有幾顆星，got 誰敲了第幾顆；c 有算星星 */
export interface GameResult { id: GameId; win: string[]; pot: number[]; got: Record<string, number>; c: boolean }
export interface Line { n: number; t: string }
/** 結算後大家都看得到的結果 */
export interface SecretEnd {
  who: string[]
  tasks: Record<string, string>
  done: Record<string, boolean>
  /** 被抓到、被猜中 */
  hit: Record<string, boolean>
  stars: Record<string, number>
  lines: Record<string, Line[]>
  /** 誰放了哪一條假線索 */
  fakes: Record<string, string>
  /** 今天用掉的任務，之後先不再出現 */
  used: number[]
  /** 偵探任務的真相：誰、哪裡，第幾個 */
  ans?: number[]
}
export type SecretPhase = 'play' | 'reveal' | 'done'
export interface SecretDay {
  v: number
  date: string
  mode: SecretMode
  by: string
  players: string[]
  names: Record<string, string>
  letters: Letter[]
  /** 已經打開的信；'v' 是晚上猜任務的選項 */
  shown: string[]
  fakes: string[]
  goal: number
  goalOk: boolean
  games: GameResult[]
  /** 突發事件的結果：出局的人、'yes'、'no'，空字串是還沒選 */
  ev: string
  /** 每個人騙到幾個人 */
  meal: Record<string, number>
  voted: string[]
  phase: SecretPhase
  /** 大家認不認同：judge[誰的任務][誰投的] */
  judge: Record<string, Record<string, boolean>>
  /** 補給箱：昨天星星最少的人，可以提早看下一條線索 */
  box: string
  /** 偵探任務：第幾個案子、兩個證人（api 是阿琵演的） */
  k?: number
  wit?: string[]
  /** 劇本殺：哪個劇本、貼到案件板的句子、贏來的線索公不公開（p0、p1）、第二天時第一天是哪天、當晚就要說出真相 */
  sc?: ScriptId | 'w'
  /** 請 Claude 寫的劇本，整本的 JSON（shared/scriptBook.js）。sc 是 w 的時候才有 */
  own?: string
  post?: string[]
  pub?: Record<string, 'y' | 'n'>
  from?: string
  fin?: boolean
  /** 拆彈小隊：帶了哪幾樣工具、拆到哪裡 */
  kit?: number[]
  boom?: Boom
  end?: SecretEnd
}

export interface Task { t: string; k: TaskKind; w: string; c: string; star: number; id?: RawTask['id']; role?: number; i: number; by?: string }
/** deck：臥底是每次三種膽量，換一次就看下三個；人人有任務是一次一個 */
export interface SecretHand { v: number; spy: boolean; slot: string; deck: Task[]; swap: number; lv: number; meal: number; cards: CardId[]; /** 證人照著念的三句話 */ say?: string[]; /** 偵探自己看到的 */ mine?: string; /** 接頭：暗號、票根、共同祕密。slot 是自己的 PIN */ pin?: PinHand; /** 拆彈：三關的說明書；間諜多三句假的 */ pg?: string[]; lie?: string[] }
export interface SecretCard { v: number; id: CardId; /** 按了「現在用」 */ on: boolean; /** 透視眼看誰 */ who?: string; /** 用的時候玩過幾場 */ at?: number; fake?: string; /** 時光倒流換到第幾場的哪顆蛋 */ egg?: { g: number; k: number } }
/** who 猜誰是臥底；task 猜哪個任務（臥底）；jobs 猜每個人的任務；done 自己有沒有做到 */
export interface SecretVote { v: number; who?: string; task?: string; jobs?: Record<string, string>; done?: boolean; /** 偵探任務、劇本殺的答案，第幾題選第幾個 */ a?: number[]; /** 劇本殺第二天中午押的答案 */ bet?: number }
export type SecretEnv = Record<string, string>

export interface Stop { id: string; title: string; food?: boolean }
type Rand = () => number
const pickOf = <T>(l: T[], r: Rand): T => l[Math.floor(r() * l.length) % l.length]
export const shuffle = <T>(l: T[], r: Rand = Math.random): T[] => {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
export const CN = (n: number) => ['零', '一', '兩', '三', '四', '五', '六'][n] || String(n)
export const fillN = (t: string, n: number) => t.replace(/\{n\}/g, CN(n))

/** 目前的任務 */
export const taskOf = (h: SecretHand): Task | undefined => h.deck[h.spy ? h.swap * 3 + h.lv : h.swap]
export const canSwap = (h: SecretHand) => h.swap < MAX_SWAPS && h.deck.length > (h.swap + 1) * (h.spy ? 3 : 1)

// ---- 發牌 ----
const ALL = [...TASKS, ...SPECIAL_TASKS]
const similar = (a: RawTask, b: RawTask) => a === b || (a.g || []).some(x => (b.g || []).includes(x))
/** 抽一個：人數做得到、跟今天的其他任務不像、這趟沒玩過的優先 */
function draw(from: RawTask[], n: number, not: RawTask[], used: Set<number>, r: Rand): RawTask {
  const fit = from.filter(t => (t.m || 2) <= n && !not.includes(t))
  const far = fit.filter(t => !not.some(x => similar(t, x))), fresh = (l: RawTask[]) => l.filter(t => !used.has(ALL.indexOf(t)))
  return pickOf([fresh(far), far, fresh(fit), fit].find(l => l.length)!, r)
}
interface Fill { n: number; stops: Stop[]; others: string[]; r: Rand }
function toTask(t: RawTask, f: Fill): Task {
  const role = t.id === 'cast' ? Math.floor(f.r() * ROLES.length) : undefined
  const stop = t.at === 'food' ? f.stops.find(s => s.food)?.title : f.stops[f.stops.length - 1]?.title
  return {
    t: fillN(t.t, f.n).replace('在{站}', stop ? `在${stop}` : t.at === 'food' ? '吃飯的時候' : '今天的某一站')
      .replace('{人}', f.others.length ? pickOf(f.others, f.r) : '一位旅伴').replace('{角色}', role === undefined ? '' : ROLES[role].n),
    k: t.k, w: role === undefined ? t.w : ROLES[role].w, c: t.c, star: LEVELS[t.lv].star, i: ALL.indexOf(t),
    ...(t.id ? { id: t.id } : {}), ...(role === undefined ? {} : { role }),
  }
}

/** 偵探任務四份證物、劇本殺四章：平均放在今天的站，站不夠就看時間。小遊戲跟第二封一起到 */
export function planFour(stops: Stop[], ids: string[], first: boolean): Letter[] {
  const n = stops.length, from = first ? 0 : 1, times = first ? ['10:00', '13:00', '15:30', '18:00'] : ['12:00', '14:30', '17:00', '19:00']
  const at = ids.map((_, i) => n - from >= ids.length ? from + Math.floor(i * (n - 1 - from) / (ids.length - 1)) : from + i)
  // 有站的在前面，後面不夠的用時間；時間的那幾封到點就開，也會把前面的一起帶出來
  const put = (i: number): Pick<Letter, 'stop' | 't'> => stops[at[i]] ? { stop: stops[at[i]].id } : { t: times[i] }
  return ids.flatMap((id, i) => [{ id, k: 'clue' as const, ...put(i) }, ...(i === 1 ? [{ id: 'g', k: 'game' as const, ...put(i) }] : [])])
}
/** 信封放哪幾站：四站以上早、中、下午、傍晚各一；太少就改用時間 */
export function planLetters(stops: Stop[], ev: number | null): Letter[] {
  const n = stops.length
  const at = n >= 3 ? [0, Math.floor(n / 3), Math.floor(2 * n / 3), n - 1] : n ? [0] : []
  const times = [n ? '' : '10:00', '12:00', '15:00', '18:00']
  const put = (i: number): Pick<Letter, 'stop' | 't'> => at[i] !== undefined && !(n === 3 && i === 3) ? { stop: stops[at[i]].id } : { t: times[i] || '10:00' }
  return [
    { id: '0', k: 'clue', ...put(0) }, { id: 'g', k: 'game', ...put(1) }, { id: '1', k: 'clue', ...put(2) },
    ...(ev === null ? [] : [{ id: 'e', k: 'event' as const, ev, ...put(3) }]),
  ]
}

export interface CustomTask { t: string; k: TaskKind; w: string }
export interface DealInput {
  date: string; mode: SecretMode; by: string; players: string[]; names: Record<string, string>
  stops: Stop[]; past: SecretDay[]; custom?: CustomTask | null
  /** 偵探任務的案子、劇本殺的劇本；cont 是接著玩第二天的第一天 */
  k?: number; sc?: ScriptId; own?: string; cont?: SecretDay
  /** 這個人不會是間諜：範例行程的你，因為另外兩個人由 App 代打 */
  safe?: string
}
export interface Deal { day: SecretDay; hands: Record<string, SecretHand>; env: Record<string, SecretEnv> }

/** 偵探任務、劇本殺：沒有任務和超能力 */
function dealStory(p: DealInput, r: Rand): Deal {
  const bare = (): SecretHand => ({ v: 1, spy: false, slot: '', deck: [], swap: 0, lv: 0, meal: 0, cards: [] })
  const hands: Record<string, SecretHand> = Object.fromEntries(p.players.map(u => [u, bare()]))
  const day: SecretDay = {
    v: 1, date: p.date, mode: p.mode, by: p.by, players: [...p.players], names: namesOf(p),
    letters: planFour(p.stops, p.mode === 'case' ? ['0', '1', '2', '3'] : ['1', '2', '3', '4'], p.mode === 'case' || !!p.cont),
    shown: [], fakes: [], goal: drawGoal(p, r), goalOk: false, games: [], ev: '', meal: {}, voted: [], phase: 'play', judge: {}, box: '',
  }
  if (p.mode === 'script') {
    // 照 players 的順序發角色，所以先洗牌；第二天角色不變
    const own = p.cont ? p.cont.own : p.own
    day.players = p.cont ? [...p.cont.players] : shuffle(p.players, r)
    return { hands, env: {}, day: { ...day, sc: own ? 'w' : p.cont?.sc || p.sc || 's3', ...(own ? { own } : {}), post: [...(p.cont?.post || [])], ...(p.cont ? { from: p.cont.date } : {}) } }
  }
  const k = p.k ?? 0, c = dealCase(k, p.players, r)
  c.wit.forEach((u, w) => { if (hands[u]) Object.assign(hands[u], { spy: w === c.truth.liar, say: Object.values(c.env[String(w + 1)]) }) })
  for (const u of p.players) if (!c.wit.includes(u)) hands[u].mine = c.mine
  return { hands, env: c.env, day: { ...day, k, wit: c.wit } }
}

/** 抽誰當臥底、間諜。當過的人機會變小，但還是抽得到，不然最後一天用刪的就猜得出來 */
function drawSpy(p: DealInput, not: string[], r: Rand): string {
  const times = (uid: string) => p.past.filter(d => ['spy', 'pin', 'bomb'].includes(d.mode) && d.end?.who.includes(uid)).length
  return pickOf(p.players.filter(u => !not.includes(u)).flatMap(uid => Array(times(uid) ? Math.max(1, 3 - times(uid)) : 6).fill(uid) as string[]), r)
}
/** 接頭、拆彈小隊：信照「一個臥底」的時間送，內容在每個人手上 */
function dealTeam(p: DealInput, r: Rand): Deal {
  const n = p.players.length, not = p.safe ? [p.safe] : [], hands: Record<string, SecretHand> = {}
  const day: SecretDay = {
    v: 1, date: p.date, mode: p.mode, by: p.by, players: [...p.players], names: namesOf(p), letters: planLetters(p.stops, drawEvent(p, r)),
    shown: [], fakes: [], goal: drawGoal(p, r), goalOk: false, games: [], ev: '', meal: {}, voted: [], phase: 'play', judge: {}, box: p.mode === 'pin' ? boxOf(p.past, p.players) : '',
  }
  const base = (): SecretHand => ({ v: 1, spy: false, slot: '', deck: [], swap: 0, lv: 0, meal: 0, cards: [] })
  if (p.mode === 'pin') {
    const spies: string[] = []
    while (spies.length < spiesIn(n)) spies.push(drawSpy(p, [...not, ...spies], r))
    // 煙霧彈放的是假的任務線索，這裡沒有線索可以混
    const cards = CARDS.map(c => c.id).filter(id => id !== 'smoke')
    for (const [u, h] of Object.entries(dealPin(p.players, spies, r))) hands[u] = { ...base(), ...h, meal: Math.floor(r() * MEALS.length), cards: shuffle(cards, r).slice(0, 3) }
    return { hands, env: {}, day }
  }
  // 照 players 的順序輪流動手，所以先洗牌。兩個人沒有間諜，三個人以上十次有三次也沒有
  day.players = shuffle(p.players, r)
  const b = dealBomb(day.players, n > 2 && r() >= .3 ? drawSpy(p, not, r) : '', r)
  for (const u of p.players) { const { spy, pg, lie } = b.hands[u]; hands[u] = { ...base(), spy, pg, ...(spy ? { lie } : {}) } }
  return { hands, env: { v: packKey(b.key) }, day }
}
const namesOf = (p: DealInput) => Object.fromEntries(p.players.map(u => [u, (p.names[u] || '旅伴').slice(0, 40)]))
/** 突發事件四次有三次會有；沒玩過的優先 */
function drawEvent(p: DealInput, r: Rand): number | null {
  const played = new Set(p.past.flatMap(d => d.letters.map(l => l.ev))), all = EVENTS.map((_, i) => i).filter(i => !(EVENTS[i].t.includes('上一站') && p.stops.length < 2)), fresh = all.filter(i => !played.has(i))
  return r() < .75 ? pickOf(fresh.length ? fresh : all, r) : null
}
function drawGoal(p: DealInput, r: Rand): number {
  const all = GOALS.map((_, i) => i), fresh = all.filter(i => !p.past.some(d => d.goal === i))
  return pickOf(fresh.length ? fresh : all, r)
}

export function deal(p: DealInput, r: Rand = Math.random): Deal {
  if (p.mode === 'case' || p.mode === 'script') return dealStory(p, r)
  if (p.mode === 'pin' || p.mode === 'bomb') return dealTeam(p, r)
  const n = p.players.length, used = new Set(p.past.flatMap(d => d.end?.used || []))
  if (TASKS.filter((_, i) => !used.has(i)).length < 16) used.clear()
  const ids = new Set<string>()
  const slot = () => { let s: string; do s = Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(r() * 23)]).join(''); while (ids.has(s)); ids.add(s); return s }
  const fill = (uid: string): Fill => ({ n, stops: p.stops, others: p.players.filter(x => x !== uid).map(x => p.names[x] || '旅伴'), r })
  const env: Record<string, SecretEnv> = { '0': {}, '1': {}, v: {} }
  const hands: Record<string, SecretHand> = {}
  const cards = CARDS.map(c => c.id)
  const base = () => ({ v: 1, meal: Math.floor(r() * MEALS.length), cards: shuffle(cards, r).slice(0, 3), swap: 0 })
  const seen: RawTask[] = []
  const take = (from: RawTask[]) => { const t = draw(from, n, seen, used, r); seen.push(t); return t }

  if (p.mode === 'spy') {
    const spy = drawSpy(p, [], r)
    for (const uid of p.players) {
      const s = uid === spy
      hands[uid] = { ...base(), spy: s, slot: slot(), lv: 1, deck: s ? Array.from({ length: (MAX_SWAPS + 1) * 3 }, (_, i) => toTask(take(TASKS.filter(t => t.lv === i % 3)), fill(uid))) : [] }
    }
    Object.assign(env, envOf('spy', hands[spy]))
    for (let i = 0; i < 3; i++) env.v[slot()] = toTask(take(TASKS), fill('')).t
  } else {
    const to = p.custom ? pickOf(p.players.filter(x => x !== p.by), r) : ''
    // 先發每個人的第一個，再發備用的，第一輪才不會太像
    const firsts = p.players.map(() => take(ALL))
    p.players.forEach((uid, i) => {
      const deck = [toTask(firsts[i], fill(uid))]
      if (uid === to && p.custom) deck[0] = { ...p.custom, c: '', star: 2, i: -1, by: p.by }
      hands[uid] = { ...base(), spy: false, slot: slot(), lv: 0, deck }
    })
    for (let k = 0; k < MAX_SWAPS; k++) for (const uid of p.players) if (uid !== to || !p.custom) hands[uid].deck.push(toTask(take(ALL), fill(uid)))
    for (const uid of p.players) { const e = envOf('all', hands[uid]); for (const k of Object.keys(env)) Object.assign(env[k], e[k]) }
    for (let i = 0; i < 2; i++) { const t = toTask(take(TASKS), fill('')), s = slot(); env['0'][s] = t.k; env['1'][s] = t.w; env.v[s] = t.t }
  }
  return {
    hands, env,
    day: {
      v: 1, date: p.date, mode: p.mode, by: p.by, players: [...p.players], names: namesOf(p),
      letters: planLetters(p.stops, drawEvent(p, r)),
      shown: [], fakes: [], goal: drawGoal(p, r), goalOk: false, games: [], ev: '', meal: {}, voted: [], phase: 'play', judge: {}, box: boxOf(p.past, p.players),
    },
  }
}
/** 這個人的任務，在每一封信裡要寫的字。換任務或換膽量時重寫一次 */
export function envOf(mode: SecretMode, h: SecretHand): Record<string, SecretEnv> {
  const t = taskOf(h)
  if (!t) return {}
  return mode === 'spy' ? { '0': { [h.slot]: `今天的任務，和${t.k}有關。` }, '1': { [h.slot]: t.c }, v: { [h.slot]: t.t } } : { '0': { [h.slot]: t.k }, '1': { [h.slot]: t.w || '？？？' }, v: { [h.slot]: t.t } }
}
/** 上一次結算星星最少的人；大家一樣多就沒有 */
export function boxOf(past: SecretDay[], players: string[]): string {
  const last = [...past].filter(d => d.end).sort((a, b) => a.date.localeCompare(b.date)).pop()
  if (!last?.end) return ''
  const s = players.filter(u => last.end!.stars[u] !== undefined).map(u => [u, last.end!.stars[u]] as const)
  const low = Math.min(...s.map(x => x[1])), all = s.filter(x => x[1] === low)
  return !s.length || all.length === s.length ? '' : all[new Date(`${last.date}T00:00:00Z`).getUTCDate() % all.length][0]
}

// ---- 信封 ----
const atTime = (t: string, now: Date) => hm(now) >= t
/**
 * 現在該打開哪幾封。到了一站，前面沒去的站的信也一起開；
 * 沒有站的信看時間；晚上八點以後，還沒開的全部可以開
 */
export function dueLetters(d: SecretDay, order: string[], o: { arrived?: string; now?: Date }): Letter[] {
  if (d.phase !== 'play') return []
  const at = o.arrived ? order.indexOf(o.arrived) : -1
  const due = d.letters.filter(l => {
    if (d.shown.includes(l.id)) return false
    if (o.now && atTime(l.t || '20:00', o.now)) return true
    return !!l.stop && !!o.arrived && order.indexOf(l.stop) <= at
  })
  // 劇本的章節、案子的證物要照順序：後面的到了，前面的也一起開
  if (!hasBoard(d) || !due.length) return due
  const last = d.letters.indexOf(due[due.length - 1])
  return d.letters.filter((l, i) => i <= last && !d.shown.includes(l.id))
}
/** 第幾封 */
export const letterNo = (d: SecretDay, id: string) => d.letters.findIndex(l => l.id === id) + 1
/** 任務還能不能換：第一條線索打開前 */
export const taskOpen = (d: SecretDay) => d.phase === 'play' && !d.shown.includes('0')

/** 可以結算了：晚上八點、今天最後一站到了，或已經是隔天 */
export function canSettle(d: SecretDay, order: string[], arrived: (id: string) => boolean, today: string, now: Date): boolean {
  if (d.phase !== 'play') return false
  return today > d.date || (today === d.date && (now.getHours() >= 20 || (order.length > 0 && arrived(order[order.length - 1]))))
}
/** 隔天早上六點還沒結算，自動公布 */
export const isOverdue = (d: SecretDay, today: string, now: Date) => d.phase !== 'done' && today > d.date && (now.getHours() >= 6 || +new Date(`${today}T00:00:00Z`) - +new Date(`${d.date}T00:00:00Z`) > 86_400_000)

// ---- 小遊戲 ----
export const countedGames = (d: SecretDay) => d.games.filter(g => g.c)
/** 前兩個小遊戲算星星，同一個只算第一次 */
export const gameCounts = (d: SecretDay, id: GameId) => d.phase === 'play' && countedGames(d).length < 2 && !d.games.some(g => g.id === id)
/** 三顆蛋裡是 1、2、4 顆星；贏的人比較多就多放幾顆 */
export const eggs = (winners: number, r: Rand = Math.random) => shuffle([1, 2, 4, 1, 2, 1].slice(0, Math.max(3, winners)), r)
/** 每個贏家敲到哪顆；沒敲就離開的，照順序補上 */
export function eggOf(g: GameResult): Record<string, number> {
  const got = { ...g.got }, left = g.pot.map((_, i) => i).filter(i => !Object.values(got).includes(i))
  for (const u of g.win) if (got[u] === undefined) got[u] = left.shift() ?? 0
  return got
}

// ---- 晚上 ----
/** 人人有任務要猜哪幾個人；五個人以上每人只猜三個 */
export function guessWho(d: SecretDay, uid: string): string[] {
  const i = d.players.indexOf(uid), o = [...d.players.slice(i + 1), ...d.players.slice(0, i)]
  return o.length > 3 ? o.slice(0, 3) : o
}
/** 過半認同就算；沒有人投票也算，一半一半算本人的 */
export function agreed(d: SecretDay, uid: string): boolean {
  const v = Object.entries(d.judge[uid] || {}).filter(([k]) => k !== uid).map(x => x[1])
  return v.filter(Boolean).length * 2 >= v.length
}
export interface Secrets { hands: Record<string, SecretHand>; votes: Record<string, SecretVote>; cards: Record<string, SecretCard>; env?: Record<string, SecretEnv> }

/** 誰猜中這個人的任務。自己出的題不能算自己猜中 */
export function guessedBy(d: SecretDay, uid: string, s: Secrets): string[] {
  const h = s.hands[uid], by = h && taskOf(h)?.by
  return h ? d.players.filter(u => u !== uid && u !== by && guessWho(d, u).includes(uid) && s.votes[u]?.jobs?.[uid] === h.slot) : []
}
export const spyOf = (s: Secrets) => Object.keys(s.hands).find(u => s.hands[u].spy) || ''

export function settle(d: SecretDay, s: Secrets): SecretEnd {
  const lines: Record<string, Line[]> = Object.fromEntries(d.players.map(u => [u, []]))
  const add = (u: string, n: number, t: string) => { if (n) lines[u]?.push({ n, t }) }
  const done: Record<string, boolean> = {}, hit: Record<string, boolean> = {}, tasks: Record<string, string> = {}
  const shield = (u: string) => s.cards[u]?.id === 'shield'
  const spy = d.mode === 'spy' ? spyOf(s) : ''
  for (const u of d.players) {
    const t = s.hands[u] && taskOf(s.hands[u])
    if (t) { tasks[u] = t.t; done[u] = !!s.votes[u]?.done && agreed(d, u) }
  }
  let who = spy ? [spy] : [], ans: number[] | undefined
  if (d.mode === 'case') {
    const c = settleCase(d, s, add)
    who = c.who
    ans = c.ans
    Object.assign(done, c.done)
    Object.assign(hit, c.hit)
  } else if (d.mode === 'pin') {
    const c = settlePin(d, s, add)
    who = c.who
    Object.assign(done, c.done)
    Object.assign(hit, c.hit)
  } else if (d.mode === 'bomb') who = settleBomb(d, s, add)
  else if (d.mode === 'script') Object.assign(done, (crimeOf(d) ? settleCrime : settleScript)(d, s, add))
  else if (spy) {
    const right = d.players.filter(u => u !== spy && s.votes[u]?.who === spy)
    hit[spy] = right.length > 1
    if (done[spy]) {
      add(spy, taskOf(s.hands[spy])!.star, '完成任務')
      if (!hit[spy]) add(spy, 2, '沒被抓到'); else if (shield(spy)) add(spy, 2, '護身罩')
    }
    for (const u of d.players) if (u !== spy) {
      if (right.includes(u)) add(u, 2, '猜中臥底'); else if (shield(u)) add(u, 1, '護身罩')
      if (s.votes[u]?.task && s.votes[u].task === s.hands[spy].slot) add(u, 1, '猜中任務')
    }
  } else for (const u of d.players) {
    const by = guessedBy(d, u, s), cast = s.hands[u] && taskOf(s.hands[u])?.id === 'cast'
    hit[u] = by.length > 0
    for (const v of by) add(v, 1, `猜中${d.names[u] || '旅伴'}`)
    if (!done[u]) continue
    add(u, 2, '完成任務')
    if (cast) { if (hit[u]) add(u, 2, '演得夠像') } else if (!hit[u]) add(u, 2, '沒被猜中'); else if (shield(u)) add(u, 2, '護身罩')
  }
  // 小遊戲：先算每個人兩場的星星，超能力再改
  const counted = countedGames(d), total: Record<string, number> = {}
  for (const u of d.players) {
    const c = s.cards[u]
    total[u] = 0
    counted.forEach((g, i) => {
      const egg = eggOf(g), mine = g.win.includes(u) ? g.pot[c?.egg?.g === i ? c.egg.k : egg[u]] || 1 : 1
      const n = c?.id === 'double' && c.on && c.at === i ? mine * 2 : mine
      total[u] += n
      add(u, n, gameName(g.id))
    })
    if (c?.id === 'redo' && !c.egg) add(u, 1, '時光倒流沒用到')
  }
  const top = Math.max(...Object.values(total))
  for (const u of d.players) {
    if (s.cards[u]?.id === 'copy') add(u, top - total[u] || 1, '複製貓')
    add(u, Math.min(2, d.meal[u] || 0), '餐桌諜對諜')
    if (d.ev && d.ev !== 'no' && d.ev !== u) { const e = d.letters.find(l => l.id === 'e')?.ev; add(u, 1, e === undefined ? '突發事件' : EVENTS[e]?.n || '突發事件') }
    if (d.goalOk) add(u, 1, '全隊目標')
  }
  return {
    who, tasks, done, hit, lines, ...(ans ? { ans } : {}),
    stars: Object.fromEntries(d.players.map(u => [u, lines[u].reduce((a, x) => a + x.n, 0)])),
    fakes: Object.fromEntries(d.players.filter(u => s.cards[u]?.fake).map(u => [u, s.cards[u].fake!])),
    used: d.players.map(u => s.hands[u] && taskOf(s.hands[u])?.i).filter((i): i is number => typeof i === 'number' && i >= 0),
  }
}
const gameName = (id: GameId) => ({ price: '估價王', match: '默契大考驗', bomb: '傳炸彈', ten: '讀秒高手', fast: '快手', mime: '比手畫腳', hunt: '街頭尋寶', odd: '誰的詞不一樣', memo: '記憶行李' })[id] || '小遊戲'

/** 整趟的星星，多的排前面 */
export function totals(days: SecretDay[]): { uid: string; name: string; n: number }[] {
  const m = new Map<string, { uid: string; name: string; n: number }>()
  for (const d of days) if (d.end) for (const u of d.players) {
    const x = m.get(u) || { uid: u, name: '', n: 0 }
    m.set(u, { uid: u, name: d.names[u] || x.name || '旅伴', n: x.n + (d.end.stars[u] || 0) })
  }
  return [...m.values()].sort((a, b) => b.n - a.n)
}
/** 最後一晚的獎：不管星星多少，每個獎給最符合的人 */
export function awards(days: SecretDay[]): { t: string; name: string; uid: string }[] {
  const ended = days.filter(d => d.end), count = (f: (d: SecretDay, u: string) => number) => {
    const s = new Map<string, number>()
    for (const d of ended) for (const u of d.players) s.set(u, (s.get(u) || 0) + f(d, u))
    const best = [...s].sort((a, b) => b[1] - a[1])[0]
    return best && best[1] > 0 ? best[0] : ''
  }
  const name = (u: string) => ended.map(d => d.names[u]).filter(Boolean).pop() || '旅伴'
  const sum = (d: SecretDay, u: string, t: (x: string) => boolean) => (d.end!.lines[u] || []).filter(l => t(l.t)).reduce((a, l) => a + l.n, 0)
  return [
    { t: '最強偵探', uid: count((d, u) => sum(d, u, x => x.startsWith('猜中') || x.startsWith('找到') || x.startsWith('認出') || x.startsWith('守住寶物') || x.startsWith('答對') || ['論破', '抓到說謊的人', '找對隊友', '抓到間諜', '相信隊友'].includes(x))) },
    { t: '最會演', uid: count((d, u) => sum(d, u, x => ['完成任務', '沒被抓到', '沒被猜中', '演得夠像', '說謊沒被發現', '沒被論破', '把位子交出去了', '保護了兇手', '時間沒被看穿', '騙到 PIN', '騙過間諜', '讓炸彈爆掉'].includes(x))) },
    { t: '遊戲王', uid: count((d, u) => countedGames(d).filter(g => g.win.includes(u)).length) },
  ].filter(a => a.uid).map(a => ({ ...a, name: name(a.uid) }))
}

// ---- 讀資料：旅伴寫的，形狀不對的丟掉 ----
const str = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : ''
const int = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0
const strs = (v: unknown, n: number, len = 128) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string').slice(0, n).map(x => x.slice(0, len))
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}
const mapOf = <T>(v: unknown, f: (x: unknown) => T): Record<string, T> => Object.fromEntries(Object.entries(obj(v)).slice(0, 12).map(([k, x]) => [k, f(x)]))

export function readDay(raw: unknown, date: string): SecretDay | null {
  const d = obj(raw), players = strs(d.players, MAX_PLAYERS)
  if (!MODES.some(m => m.id === d.mode) || players.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const mode = d.mode as SecretMode, wit = strs(d.wit, 2)
  // 案子、劇本不認得，或人比角色多，這一天就不能玩
  if (mode === 'case' && (!CASES[int(d.k)] || wit.length !== 2 || !players.some(u => !wit.includes(u)))) return null
  const own = mode === 'script' && d.sc === 'w' && typeof d.own === 'string' ? d.own : undefined
  const book = mode !== 'script' ? undefined : own ? madeScript(own) : isScript(d.sc) ? scriptOf({ sc: d.sc }) : null
  if (book === null || (book && !fitsScript(book, players.length))) return null
  const e = d.end ? obj(d.end) : null
  return {
    v: 1, date, mode, by: str(d.by, 128), players, names: mapOf(d.names, x => str(x, 40)),
    letters: (Array.isArray(d.letters) ? d.letters : []).slice(0, 6).map(obj).filter(l => ['clue', 'game', 'event'].includes(l.k as string)).map(l => ({
      id: str(l.id, 4), k: l.k as Letter['k'], ...(l.stop ? { stop: str(l.stop, 80) } : {}), ...(l.t ? { t: str(l.t, 5) } : {}), ...(l.k === 'event' ? { ev: EVENTS[int(l.ev)] ? int(l.ev) : 0 } : {}),
    })),
    shown: strs(d.shown, 8, 4), fakes: strs(d.fakes, 6, 60).filter(f => FAKES.includes(f)), goal: GOALS[int(d.goal)] ? int(d.goal) : 0, goalOk: d.goalOk === true,
    games: (Array.isArray(d.games) ? d.games : []).slice(0, 12).map(obj).map(g => ({ id: str(g.id, 10) as GameId, win: strs(g.win, 6), pot: (Array.isArray(g.pot) ? g.pot : []).slice(0, 6).map(int), got: mapOf(g.got, int), c: g.c === true })),
    ev: str(d.ev, 128), meal: mapOf(d.meal, int), voted: strs(d.voted, 6), phase: d.phase === 'reveal' || d.phase === 'done' ? d.phase : 'play',
    judge: mapOf(d.judge, x => mapOf(x, y => y === true)), box: str(d.box, 128),
    ...(mode === 'case' ? { k: int(d.k), wit } : {}),
    ...(mode === 'bomb' ? { kit: [...new Set((Array.isArray(d.kit) ? d.kit : []).map(int))].filter(i => i >= 0 && i < 3).slice(0, 2), ...(d.boom ? { boom: readBoom(obj(d.boom)) } : {}) } : {}),
    ...(book ? {
      sc: book.id, ...(own ? { own } : {}), post: strs(d.post, 60, 3).filter(id => book.crime ? okStep(book, id) : lineAt(book, id)), pub: mapOf(d.pub, x => x === 'y' ? 'y' as const : 'n' as const),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(str(d.from, 10)) ? { from: str(d.from, 10) } : {}), ...(d.fin === true ? { fin: true } : {}),
    } : {}),
    ...(e ? { end: {
      who: strs(e.who, 6), tasks: mapOf(e.tasks, x => str(x, 80)), done: mapOf(e.done, x => x === true), hit: mapOf(e.hit, x => x === true), stars: mapOf(e.stars, int),
      lines: mapOf(e.lines, x => (Array.isArray(x) ? x : []).slice(0, 20).map(obj).map(l => ({ n: int(l.n), t: str(l.t, 60) }))),
      fakes: mapOf(e.fakes, x => str(x, 60)), used: (Array.isArray(e.used) ? e.used : []).slice(0, 12).map(int),
      ...(Array.isArray(e.ans) ? { ans: e.ans.slice(0, 2).map(int) } : {}),
    } } : {}),
  }
}

const readBoom = (b: Record<string, unknown>): Boom => {
  const w = b.w === 'y' || b.w === 'n' ? b.w : undefined
  // 三關都過了才會是 3，那時一定有結果
  return { s: Math.min(w ? 3 : 2, Math.max(0, int(b.s))), m: Math.max(0, int(b.m)), l: Math.min(140, Math.max(0, int(b.l))), r: Math.max(0, int(b.r)), ...(w ? { w } : {}) }
}

/** 還沒玩完、今天可以接著玩的劇本：最近一天是兩天劇本的第一天，而且還沒有第二天 */
export function toContinue(past: SecretDay[]): SecretDay | undefined {
  const d = [...past].sort((a, b) => a.date.localeCompare(b.date)).filter(x => x.phase === 'done' && goesOn(x)).pop()
  return d && !past.some(x => x.from === d.date) ? d : undefined
}
/** 這個人晚上要不要作答：證人不用，兩個人拆彈也不用猜。劇本裡想騙大家的人也要假裝作答，不然看「還在等誰」就知道是誰 */
export const answers = (d: SecretDay, uid: string) => d.mode === 'case' ? !d.wit?.includes(uid) : d.mode !== 'bomb' || d.players.length > 2
export const voters = (d: SecretDay) => d.players.filter(u => answers(d, u))
