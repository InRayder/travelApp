/**
 * 祕密行動的存取。行程設定打開才有，預設不玩。怎麼發牌、怎麼算星星在 src/utils/secret.ts。
 *   trips/{tripId}/secret/_main               開關、幾支手機、誰參加
 *   trips/{tripId}/secret/{日期}              那一天大家都看得到的
 *   trips/{tripId}/secret/{日期}/hand|card|vote/{uid}   今晚揭曉前只有本人讀得到，主揪也不行（見 firestore.rules）
 *   trips/{tripId}/secret/{日期}/env/{0|1|2|3|v|z}  信封裡的字，那一封打開後才讀得到；z 是偵探任務的真相，揭曉後才讀得到
 *   trips/{tripId}/secret/_long1 到 _long9    長篇劇本殺，一本一份（見 longGame.ts）；最後的作答也放在底下的 vote/{uid}
 * 一支手機輪流玩（沒登入的旅伴也能玩）：全部只存在這支手機。範例行程：旅伴由程式代打，不存。
 * 「到了」的紀錄還是只有本人看得到，這裡只寫「第幾封信打開了」。
 */
import { computed, reactive, ref, watch } from 'vue'
import type { DocumentReference, Firestore } from 'firebase/firestore'
import { EXAMPLE_POOL_NAMES } from '../data/examplePool'
import type { ScriptId } from '../data/secretScripts'
import { FAKES, type CardId } from '../data/secretTasks'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { dayIsoDate, localIsoDate, tripPhase } from '../utils/today'
import {
  answers, boxOf, deal, dueLetters, envOf, guessWho, hasPower, hasTasks, isOverdue, readDay, settle, taskOf, taskOpen, totals,
  type CustomTask, type GameResult, type SecretCard, type SecretDay, type SecretEnv, type SecretHand, type SecretMode, type SecretVote, type Stop,
} from '../utils/secret'
import { CASES } from '../data/secretCases'
import { readSay, readTruth } from '../utils/secretCase'
import { boomOf, type Boom } from '../utils/secretBomb'
import { askOf, crimeOf, extras, isSecret, mayAsk, maySay, mayPress, myClues, pressable, tabled, waitsFor } from '../utils/secretCrime'
import { betOpen, checks, foundAt, foundBy, foundLeft, goesOn, keyIds, lineAt, lineId, mayPost, postLeft, prizes, scriptOf } from '../utils/secretScript'
import { readHand, spiesOf } from '../utils/secretPin'
import { LONG_DOC, arriveOpens, readLong, type LongGame } from '../utils/longGame'
import { syncState } from './cloudSync'
import { getFirebase } from './firebase'
import { voterName } from './ideaPool'

export interface SecretMain { v: number; on: boolean; /** own 每人一支、one 一支輪流傳 */ phones: 'own' | 'one'; by: string; in: Record<string, 'y' | 'n'> }
interface Box { hands: Record<string, SecretHand>; cards: Record<string, SecretCard>; votes: Record<string, SecretVote>; env: Record<string, SecretEnv> }
const emptyBox = (): Box => ({ hands: {}, cards: {}, votes: {}, env: {} })

const ME = 'me', KEY = 'easy_trip_secret_v1:', SEEN = 'easy_trip_secret_seen_v1:', NOTES = 'easy_trip_secret_notes_v1:'
/** 長篇劇本殺：讀到哪裡、重點、筆記 */
export const LONG_HERE = 'easy_trip_long_v1:'

export const secret = reactive({
  tripId: '',
  uid: '',
  kind: '' as '' | 'cloud' | 'local' | 'demo',
  /** 讀得到；雲端行程規則還沒更新時是 false */
  ready: false,
  main: null as SecretMain | null,
  days: {} as Record<string, SecretDay>,
  /** 讀得到的祕密，一天一份 */
  boxes: {} as Record<string, Box>,
  /** 長篇劇本殺，key 是 _long1 這種；作答只有自己的，揭曉後才有大家的 */
  longs: {} as Record<string, LongGame>,
  longVotes: {} as Record<string, Record<string, number[]>>,
  /** 範例行程在玩哪一天 */
  demoDate: '',
  /** 看過（拆開過）哪些信 */
  seen: [] as string[],
})
/** 拆信的畫面（掛在 App.vue） */
export const letterBox = reactive({ date: '', queue: [] as string[] })

/** 這趟有開，而且我沒有說不參加。false 的時候畫面上完全沒有祕密行動 */
export const secretOn = computed(() => !!secret.main?.on && secret.main.in[secret.uid] !== 'n' && !elsewhere.value)
/** 雲端行程、每人一支手機，還沒回答要不要參加 */
export const askedToJoin = computed(() => secretOn.value && secret.kind === 'cloud' && secret.main!.phones === 'own' && !secret.main!.in[secret.uid])
/** 一支手機輪流玩，但手機不是這一支 */
export const elsewhere = computed(() => secret.kind === 'cloud' && secret.main?.phones === 'one' && secret.main.by !== secret.uid)
/** 一支手機輪流傳 */
export const onePhone = computed(() => secret.kind === 'local' || (secret.kind === 'cloud' && secret.main?.phones === 'one'))
/** 資料放在這支手機，不用網路 */
export const offline = computed(() => secret.kind !== 'cloud' || secret.main?.phones === 'one')

/** 可以玩的人 */
export const secretPeople = computed<{ uid: string; name: string }[]>(() => {
  if (secret.kind === 'demo') return [{ uid: ME, name: '你' }, ...Object.entries(EXAMPLE_POOL_NAMES).map(([uid, name]) => ({ uid, name }))]
  if (onePhone.value) return useTripStore().travelerList.map(t => ({ uid: t.id, name: t.name }))
  return syncState.members.filter(m => secret.main?.in[m.uid] === 'y').map(m => ({ uid: m.uid, name: voterName(m.uid) }))
})
/** 範例行程只有三個人，剛好要四個人的劇本由 App 多演一個 */
export const EXTRA = { uid: 'ex_yu', name: '小雨' }
/** 還沒回答的旅伴 */
export const waitingJoin = computed(() => secret.kind === 'cloud' && !onePhone.value ? syncState.members.filter(m => !secret.main?.in[m.uid]).map(m => voterName(m.uid)) : [])

// ---- 今天是哪一天 ----
export function secretToday(now: Date): { date: string; index: number } | null {
  const store = useTripStore()
  if (secret.kind === 'demo') {
    const i = Math.max(0, store.days.findIndex((_, k) => dayIsoDate(store.startDate, k) === secret.demoDate))
    return store.days.length ? { date: dayIsoDate(store.startDate, i), index: i } : null
  }
  const p = tripPhase(store.startDate, store.days.length, now)
  return p.phase === 'during' ? { date: localIsoDate(now), index: p.dayIndex } : null
}
export const stopsOn = (date: string): Stop[] => {
  const store = useTripStore(), day = store.days.find((_, i) => dayIsoDate(store.startDate, i) === date)
  return [...(day?.events || [])].filter(e => e.id).sort((a, b) => a.time.localeCompare(b.time)).map(e => ({ id: e.id!, title: e.title, food: e.category === 'food' }))
}
export const pastDays = (date = '9999') => Object.values(secret.days).filter(d => d.date < date).sort((a, b) => a.date.localeCompare(b.date))
export const boxOn = (date: string): Box => secret.boxes[date] || emptyBox()
export const secretTotals = computed(() => totals(Object.values(secret.days)))

// ---- 寫入：雲端是一筆一筆改，這支手機就直接改 ----
export class Add { constructor(public list: string[]) {} }
const add = (...list: string[]) => new Add(list)
type Patch = Record<string, unknown>
export const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** 「judge.a.b」這種路徑，照著改 */
export function applyPatch(target: Record<string, unknown>, p: Patch) {
  for (const [path, v] of Object.entries(p)) {
    const keys = path.split('.'), last = keys.pop()!
    let o = target
    for (const k of keys) o = (o[k] ??= {}) as Record<string, unknown>
    o[last] = v instanceof Add ? [...new Set([...(o[last] as string[] || []), ...v.list])] : v
  }
}
export function save() {
  if (secret.kind === 'demo' || !offline.value) return
  try {
    localStorage.setItem(KEY + secret.tripId, JSON.stringify({ main: secret.kind === 'local' ? secret.main : null, days: secret.days, boxes: secret.boxes, longs: secret.longs, longVotes: secret.longVotes }))
  } catch (e) { console.warn('[secret] 這台裝置存不下', e) }
}
const why = (e: unknown) => new Error(String((e as { code?: string })?.code || '').includes('permission-denied')
  ? '存不進去，你可能已經不在這趟行程，或管理者還沒更新資料庫規則' : '沒有送出去，看一下網路再試一次')

export async function cloud<T>(run: (db: Firestore, fs: typeof import('firebase/firestore'), at: (...p: string[]) => DocumentReference) => Promise<T>): Promise<T> {
  if (navigator.onLine === false) throw new Error('沒有網路，連上後再試一次')
  const trip = secret.tripId
  try {
    const { db } = await getFirebase(), fs = await import('firebase/firestore')
    return await run(db, fs, (...p) => fs.doc(db, 'trips', trip, 'secret', ...p))
  } catch (e) {
    console.warn('[secret] 寫入失敗', e)
    throw why(e)
  }
}
export const guard = () => useTripStore().guardArchived()

async function patchDay(date: string, p: Patch) {
  if (!guard()) return
  if (offline.value) { applyPatch(secret.days[date] as unknown as Record<string, unknown>, p); save(); return }
  await cloud((_db, fs, at) => fs.updateDoc(at(date), Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v instanceof Add ? fs.arrayUnion(...v.list) : plain(v)]))))
}
/** 兩支手機同時按揭曉、看結局：旅伴的先存好了就用他的，不算失敗 */
export async function firstWins(id: string, to: 'reveal' | 'done', run: () => Promise<unknown>) {
  try { await run() } catch (e) {
    const now = offline.value ? '' : await cloud(async (_db, fs, at) => (await fs.getDoc(at(id))).data()?.phase).catch(() => '')
    if (now !== to && now !== 'done') throw e
  }
}
type Priv = 'hands' | 'cards' | 'votes'
const SUB: Record<Priv, string> = { hands: 'hand', cards: 'card', votes: 'vote' }
async function put<K extends Priv>(date: string, kind: K, uid: string, v: Box[K][string]) {
  if (!guard()) return
  if (!offline.value) await cloud((_db, fs, at) => fs.setDoc(at(date, SUB[kind], uid), plain(v) as unknown as Record<string, unknown>))
  ;(secret.boxes[date] ??= emptyBox())[kind][uid] = plain(v)
  save()
}

// ---- 開關、參加 ----
export async function setSecretOn(on: boolean, phones: SecretMain['phones'] = 'own') {
  if (!guard()) return
  const was = secret.main, mine = { ...(was?.in || {}), [secret.uid]: 'y' as const }
  const next: SecretMain = { v: 1, on, phones: secret.kind === 'local' ? 'one' : phones, by: secret.uid, in: mine }
  if (secret.kind === 'cloud') {
    if (!secret.ready) throw new Error('管理者還沒更新資料庫規則，更新後就能玩')
    await cloud((_db, fs, at) => fs.setDoc(at('_main'), next))
    secret.main = next
    if (phones === 'one') loadHere()
  } else { secret.main = next; save() }
}
export async function joinSecret(yes: boolean) {
  if (!guard()) return
  const v = yes ? 'y' : 'n'
  if (secret.kind === 'cloud') await cloud((_db, fs, at) => fs.updateDoc(at('_main'), { [`in.${secret.uid}`]: v }))
  if (secret.main) secret.main.in[secret.uid] = v
}

// ---- 發牌 ----
/** custom 自己出的任務；k 案子、sc 劇本、own 請 Claude 寫的劇本、cont 接著玩第二天 */
export interface StartMore { custom?: CustomTask | null; k?: number; sc?: ScriptId; own?: string; cont?: SecretDay }
export async function startSecretDay(date: string, mode: SecretMode, players: string[], more: StartMore = {}) {
  if (!guard()) return
  const names = Object.fromEntries((players.includes(EXTRA.uid) ? [...secretPeople.value, EXTRA] : secretPeople.value).map(p => [p.uid, p.uid === ME && secret.kind === 'demo' ? '你' : p.name]))
  const past = pastDays(date), by = onePhone.value ? players[0] : secret.uid
  const d = deal({ date, mode, by, players, names, stops: stopsOn(date), past, ...(secret.kind === 'demo' ? { safe: ME } : {}), ...more })
  if (offline.value) {
    secret.days[date] = d.day
    secret.boxes[date] = { hands: d.hands, cards: {}, votes: {}, env: d.env }
    Object.assign(demoTalk, { told: {}, asks: [], code: '' })
    if (secret.kind === 'demo' && hasPower(d.day)) for (const u of players) if (u !== ME) secret.boxes[date].cards[u] = { v: 1, id: d.hands[u].cards[0], on: false }
    save()
    return
  }
  try {
    await cloud(async (db, fs, at) => {
      const b = fs.writeBatch(db)
      b.set(at(date), plain(d.day))
      for (const [u, h] of Object.entries(d.hands)) b.set(at(date, 'hand', u), plain(h))
      for (const [k, e] of Object.entries(d.env)) b.set(at(date, 'env', k), plain(e))
      await b.commit()
    })
  } catch (e) {
    // 兩個人同時按：先到的算，等畫面換過去就好
    if (secret.days[date]) return
    throw e
  }
}

// ---- 接頭、拆彈小隊 ----
/** 範例行程的旅伴不能當面聊，用對話代替：told 給了真的 y 或假的 x 的 PIN，asks 問過誰第幾個共同祕密 */
export const demoTalk = reactive({ told: {} as Record<string, 'y' | 'x'>, asks: [] as [string, number][], /** 對過暗號的人 */ code: '' })
/** 工具箱：三樣帶兩樣，晚上以前都能換 */
export async function setKit(date: string, i: number) {
  const was = secret.days[date]?.kit || [], kit = was.includes(i) ? was.filter(x => x !== i) : [...was, i].slice(-2)
  await patchDay(date, { kit })
}
/** 拆到哪裡。已經有結果就不能再動 */
export async function setBoom(date: string, b: Boom) {
  const d = secret.days[date]
  if (d && d.phase === 'play' && !d.boom?.w && b.s >= boomOf(d).s) await patchDay(date, { boom: b })
}

// ---- 白天 ----
export async function openLetters(date: string, ids: string[]) {
  if (!ids.length) return
  await patchDay(date, { shown: add(...ids) })
  if (secret.kind === 'demo') botPosts(date)
  Object.assign(letterBox, { date, queue: [...ids] })
}
/** 在今天頁按「到了」：這一站（和前面沒去的站）的信一起打開 */
export async function secretArrived(eventId: string, dayIndex: number, now: Date) {
  if (!secretOn.value || askedToJoin.value) return
  await longArrived(dayIsoDate(useTripStore().startDate, dayIndex), now)
  const store = useTripStore(), date = dayIsoDate(store.startDate, dayIndex), t = secretToday(now), d = secret.days[date]
  if (!d || d.phase !== 'play' || (secret.kind !== 'demo' && t?.date !== date) || !isPlayer(d)) return
  await openLetters(date, dueLetters(d, stopsOn(date).map(s => s.id), { arrived: eventId }).map(l => l.id))
}
/** 長篇劇本殺：到了一站，今天的下一包提早打開 */
async function longArrived(date: string, now: Date) {
  const id = Object.keys(secret.longs).sort().pop(), g = id && secret.longs[id]
  if (!id || !g || secret.kind === 'demo' || date !== localIsoDate(now) || !(onePhone.value || g.players.includes(secret.uid))) return
  const open = arriveOpens(g, now)
  if (open) await patchLong(id, { open }).catch(e => console.warn('[secret] 長篇沒有提早打開，時間到會自己開', e))
}
export async function patchLong(id: string, p: Patch) {
  if (!guard()) return
  if (offline.value) { applyPatch(secret.longs[id] as unknown as Record<string, unknown>, p); save(); return }
  await cloud((_db, fs, at) => fs.updateDoc(at(id), Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v instanceof Add ? fs.arrayUnion(...v.list) : plain(v)]))))
}
/** 這一天我有沒有玩（一支手機的話都算） */
export const isPlayer = (d: SecretDay) => onePhone.value || d.players.includes(secret.uid)

/** 換任務、換膽量：自己那一格的線索也要一起改 */
async function rewrite(date: string, uid: string, next: Partial<Pick<SecretHand, 'swap' | 'lv'>>) {
  const d = secret.days[date], h = boxOn(date).hands[uid]
  if (!d || !h || !taskOpen(d) || !guard()) return
  const to = { ...h, ...next }, env = (d.mode === 'spy' && !h.spy) ? {} : envOf(d.mode, to)
  if (offline.value) {
    secret.boxes[date].hands[uid] = to
    for (const [k, e] of Object.entries(env)) Object.assign(secret.boxes[date].env[k], e)
    save()
    return
  }
  await cloud(async (db, fs, at) => {
    const b = fs.writeBatch(db)
    b.update(at(date, 'hand', uid), next)
    for (const [k, e] of Object.entries(env)) b.update(at(date, 'env', k), e)
    await b.commit()
  })
  secret.boxes[date].hands[uid] = to
}
export const swapTask = (date: string, uid: string) => rewrite(date, uid, { swap: (boxOn(date).hands[uid]?.swap || 0) + 1 })
export const setLevel = (date: string, uid: string, lv: number) => rewrite(date, uid, { lv })

export const pickCard = (date: string, uid: string, id: CardId) => put(date, 'cards', uid, { v: 1, id, on: false })
export async function useCard(date: string, uid: string, more: Partial<SecretCard> = {}) {
  const c = boxOn(date).cards[uid], d = secret.days[date]
  if (!c || !d) return
  const next = { ...c, ...more, on: true }
  if (c.id === 'double') next.at = d.games.filter(g => g.c).length
  await put(date, 'cards', uid, next)
  if (next.fake && FAKES.includes(next.fake)) await patchDay(date, { fakes: add(next.fake) })
  if (next.who) await pull(date)
}
export async function addGame(date: string, g: GameResult) {
  await patchDay(date, { games: [...plain(secret.days[date].games), g] })
  // 範例行程：旅伴贏的線索，一條公開、一條留著
  const d = secret.days[date]
  if (secret.kind === 'demo') botCrime(date)
  if (secret.kind === 'demo' && d.mode === 'script') for (const p of prizes(d)) if (p.uid !== ME && !p.pub) await setPub(date, p.i, p.i % 2 === 0)
}
export function knockEgg(date: string, at: number, uid: string, k: number) {
  const games = plain(secret.days[date].games)
  if (!games[at] || Object.values(games[at].got).includes(k)) return Promise.resolve()
  games[at].got[uid] = k
  return patchDay(date, { games })
}
export const setEvent = (date: string, v: string) => patchDay(date, { ev: v })
export const setMeal = (date: string, uid: string, n: number) => patchDay(date, { [`meal.${uid}`]: n })
export const setGoalOk = (date: string, ok: boolean) => patchDay(date, { goalOk: ok })

// ---- 劇本殺 ----
/** 把自己本子（或撿到的本子）裡的一句貼到案件板。貼了收不回來 */
export async function postLine(date: string, uid: string, id: string) {
  const d = secret.days[date]
  if (d && mayPost(d, uid, id)) await patchDay(date, { post: add(id) })
}
/** 兇手劇本：拿撿到的東西去問一個人。只能問一次 */
export async function askAbout(date: string, uid: string, e: number, to: number) {
  const d = secret.days[date]
  if (d && mayAsk(d, uid, e, to)) await patchDay(date, { post: add(`a${e}${to}`) })
  if (secret.kind === 'demo') botCrime(date)
}
/** 被問到的人，兩句真話選一句說 */
export async function sayOne(date: string, uid: string, e: number, k: number) {
  const d = secret.days[date]
  if (d && maySay(d, uid, e)) await patchDay(date, { post: add(`s${e}${k}`) })
  if (secret.kind === 'demo') botCrime(date)
}
/** 用第 i 場小遊戲贏的追問，逼出另一句 */
export async function pressMore(date: string, uid: string, e: number, i: number) {
  const d = secret.days[date]
  if (d && mayPress(d, uid, e, i)) await patchDay(date, { post: add(`x${e}${i}`) })
}
/** 範例行程的旅伴：十次有六次問對人，被問到就選不會露餡的那句，有追問就用掉 */
function botCrime(date: string) {
  const d = secret.days[date], ev = crimeOf(d)?.ev
  if (!ev || tabled(d)) return
  const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], put = (id: string) => { d.post = [...(d.post || []), id] }
  const bots = d.players.filter(u => u !== ME)
  for (const u of bots) for (const e of myClues(d, u)) if (!askOf(d, e)) put(`a${e}${Math.random() < .6 ? ev[e].on : any(d.players.map((_, r) => r).filter(r => r !== ev[e].by && r !== ev[e].on))}`)
  for (const u of bots) for (const a of waitsFor(d, u)) put(`s${a.e}${any([0, 1].filter(k => !isSecret(ev[a.e], k)))}`)
  for (const u of bots) for (const i of extras(d, u)) { const a = any(pressable(d, u)); if (a) put(`x${a.e}${i}`) }
}
/** 第二天中午押答案。放在自己的投票裡，揭曉前別人看不到；押了不能改 */
export async function placeBet(date: string, uid: string, n: number) {
  const d = secret.days[date]
  if (d && betOpen(d) && boxOn(date).votes[uid]?.bet === undefined) await put(date, 'votes', uid, { ...boxOn(date).votes[uid], v: 1, bet: n })
}
/** 小遊戲贏的線索要不要公開 */
export const setPub = (date: string, i: number, yes: boolean) => patchDay(date, { [`pub.p${i}`]: yes ? 'y' : 'n' })
/** 兩天的劇本不等明天，當晚就說出真相 */
export const sayTonight = (date: string) => patchDay(date, { fin: true })
/** 這趟的城市；沒填就用故事裡的月見 */
export const cityName = (city?: string) => city?.split(/[、,／/]/)[0].trim().slice(0, 12) || '月見'
/** 劇本裡的城市，換成這趟的 */
export const inCity = (t: string) => t.replace(/\{城\}/g, cityName(useTripStore().settings.destination?.city))
/** 範例行程的旅伴：先貼一句閒話，再貼手上看得到的關鍵句 */
function botPosts(date: string) {
  const d = secret.days[date]
  if (d?.mode !== 'script') return
  const s = scriptOf(d)
  if (s.crime) { botCrime(date); return }
  d.players.forEach((u, r) => {
    if (u === ME) return
    const open = d.from ? 4 : 1 + ['1', '2', '3'].filter(n => d.shown.includes(n)).length
    const see = s.roles[r].ch.slice(0, open).flatMap((c, k) => c.map((_, i) => lineId(r, k, i))).filter(id => !lineAt(s, id)!.shy)
    const keys = keyIds(s, r), idle = see.filter(id => !keys.includes(id))
    const want = [idle[2], ...see.filter(id => keys.includes(id)), ...idle.slice(3)].filter(id => id && !d.post?.includes(id))
    d.post = [...(d.post || []), ...want.slice(0, Math.max(0, postLeft(d, r)))]
    // 撿到的本子：先貼一句關鍵的，再貼一句別的
    for (const f of foundBy(d, u)) {
      const all = s.roles[f.r].ch[f.c].map((_, i) => lineId(f.r, f.c, i)), key = all.filter(id => keyIds(s, f.r).includes(id))
      d.post = [...d.post, ...[...key.slice(0, 1), ...all.filter(id => !key.includes(id)), ...key.slice(1)].filter(id => !d.post!.includes(id)).slice(0, Math.max(0, foundLeft(d, f.r, f.c)))]
    }
  })
}

// ---- 晚上 ----
/** 開始結算：還沒打開的信全部打開，猜任務的選項也拿得到了 */
export const startNight = (date: string) => patchDay(date, { shown: add(...secret.days[date].letters.map(l => l.id), 'v') })
export async function castVote(date: string, uid: string, v: Omit<SecretVote, 'v'>) {
  const bet = boxOn(date).votes[uid]?.bet
  await put(date, 'votes', uid, { v: 1, ...(bet === undefined ? {} : { bet }), ...plain(v) })
  await patchDay(date, { voted: add(uid) })
  if (secret.kind === 'demo') botVotes(date)
}
export async function revealDay(date: string) {
  await firstWins(date, 'reveal', () => patchDay(date, { phase: 'reveal' }))
  await pull(date)
}
export const judgeTask = (date: string, target: string, voter: string, ok: boolean) => patchDay(date, { [`judge.${target}.${voter}`]: ok })
export async function finishDay(date: string) {
  await pull(date)
  const d = secret.days[date]
  if (!d || d.phase !== 'reveal') return
  await firstWins(date, 'done', () => patchDay(date, { phase: 'done', end: settle(d, boxOn(date)) }))
}
/** 明天有補給箱的人 */
export const nextBox = (d: SecretDay) => boxOf([d], d.players)

/** 範例行程裡給間諜的假 PIN */
export const FAKE_PIN = '0000'
/** 範例行程的旅伴：任務隨便猜、都說有做到；案子和劇本三題大概對兩題 */
function botVotes(date: string) {
  const d = secret.days[date], b = secret.boxes[date], any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)]
  if (d.mode === 'pin') {
    // 你給過真 PIN 的人會用它；隊員沒拿到你的，就相信另一個
    const spies = spiesOf(b)
    for (const u of d.players) if (u !== ME && !b.votes[u]) {
      const told = demoTalk.told[u], who = told ? ME : any(d.players.filter(x => x !== u && x !== ME))
      b.votes[u] = { v: 1, who: told || !spies.includes(u) ? who : '', ...(told === 'y' ? { task: b.hands[ME].slot } : told === 'x' ? { task: FAKE_PIN } : spies.includes(u) ? {} : { task: b.hands[who].slot }) }
      applyPatch(d as unknown as Record<string, unknown>, { voted: add(u), [`meal.${u}`]: Math.random() < .5 ? 1 : 0 })
    }
    return
  }
  if (d.mode === 'bomb') {
    const spy = spiesOf(b)[0] || ''
    for (const u of d.players) if (u !== ME && !b.votes[u]) {
      b.votes[u] = { v: 1, who: any(['', spy, ...d.players].filter(x => x !== u)) }
      applyPatch(d as unknown as Record<string, unknown>, { voted: add(u) })
    }
    return
  }
  if (!hasTasks(d)) {
    const s = scriptOf(d), t = readTruth(b.env.z), guess = (right: number, n: number) => Math.random() < .67 ? right : Math.floor(Math.random() * n)
    for (const u of d.players) if (u !== ME && !b.votes[u] && answers(d, u)) {
      const a = d.mode === 'case' ? t ? [guess(t.c, 4), guess(t.h, 4), guess(t.liar, 2), guess(t.ord.indexOf('d'), 3), guess(1, 4)] : []
        : goesOn(d) ? checks(d).map(c => guess(c[3], c[2].length)) : s.q.map(q => guess(q[2], q[1].length))
      b.votes[u] = { v: 1, a, ...(d.from ? { bet: guess(s.q[0][2], s.q[0][1].length) } : {}) }
      applyPatch(d as unknown as Record<string, unknown>, { voted: add(u) })
    }
    return
  }
  for (const u of d.players) if (u !== ME && !b.votes[u]) {
    const slots = Object.keys(b.env.v).filter(s => s !== b.hands[u].slot)
    b.votes[u] = d.mode === 'spy' ? { v: 1, who: any(d.players.filter(x => x !== u)), task: any(slots), done: true } : { v: 1, jobs: Object.fromEntries(guessWho(d, u).map(x => [x, any(slots)])), done: true }
    applyPatch(d as unknown as Record<string, unknown>, { voted: add(u), [`meal.${u}`]: Math.random() < .5 ? 1 : 0 })
  }
}

/** 隔天早上還沒結算的，自動公布。沒說做到的不算，沒投票的算棄權 */
export async function settleOverdue(now = new Date()) {
  if (!secretOn.value || askedToJoin.value || secret.kind === 'demo' || useTripStore().isArchived) return
  for (const d of Object.values(secret.days)) if (isOverdue(d, localIsoDate(now), now) && isPlayer(d)) {
    try {
      if (d.phase === 'play') await revealDay(d.date)
      await finishDay(d.date)
    } catch (e) { console.warn('[secret] 自動結算沒有成功，可能旅伴的手機先算好了', e) }
  }
}

// ---- 看過的信、筆記：只存在這支手機 ----
export const readJson = <T>(k: string, no: T): T => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? no } catch { return no } }
export const writeJson = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* 存不下就算了 */ } }
export const isSeen = (date: string, id: string) => secret.seen.includes(`${date}:${id}`)
export function markSeen(date: string, id: string) {
  if (isSeen(date, id)) return
  secret.seen = [...secret.seen, `${date}:${id}`]
  if (secret.kind !== 'demo') writeJson(SEEN + secret.tripId, secret.seen)
}
/** x 每個人怪不怪；nx 選項刪掉 1、圈起來 2（第幾題-第幾個）；seq 先後順序；hl 本子裡畫的重點 */
export interface SecretNotes { x: Record<string, { feel?: number; t?: string }>; free: string; nx: Record<string, number>; seq: string[] }
/** 兩天的劇本共用一份筆記 */
export const notesDay = (d: SecretDay) => d.from || d.date
const notesKey = (date: string) => `${NOTES}${secret.tripId}:${secret.uid}:${date}`
/** 範例行程的筆記只留到關掉 App，切換頁籤時還在 */
const demoNotes = new Map<string, SecretNotes>()
/** 每天一份，因為每天都重新發任務 */
export const readNotes = (date: string): SecretNotes => ({ x: {}, free: '', nx: {}, seq: [], ...(secret.kind === 'demo' ? structuredClone(demoNotes.get(date)) : readJson<Partial<SecretNotes>>(notesKey(date), {})) })
export const saveNotes = (date: string, n: SecretNotes) => { if (secret.kind === 'demo') demoNotes.set(date, n); else writeJson(notesKey(date), n) }

/** 刪除行程時，這支手機上的也刪掉 */
export function deleteSecretHere(tripId: string) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k === KEY + tripId || k === SEEN + tripId || k?.startsWith(`${NOTES}${tripId}:`) || k?.startsWith(`${LONG_HERE}${tripId}:`)) localStorage.removeItem(k)
  }
}
/** 雲端上每一天底下的祕密。擁有者讀不到內容，用名單推出文件 id 來刪 */
export const secretPaths = (tripId: string, id: string, d: Record<string, unknown>) => id === '_main' ? [] : LONG_DOC.test(id) ? (Array.isArray(d.players) ? d.players : []).map(u => `trips/${tripId}/secret/${id}/vote/${u}`) : [
  ...(Array.isArray(d.players) ? d.players : []).flatMap(u => ['hand', 'card', 'vote'].map(s => `trips/${tripId}/secret/${id}/${s}/${u}`)),
  ...['0', '1', '2', '3', 'v', 'z'].map(l => `trips/${tripId}/secret/${id}/env/${l}`),
]

// ---- 讀 ----
function loadHere() {
  const raw = readJson<{ main?: SecretMain; days?: Record<string, unknown>; boxes?: Record<string, Box>; longs?: Record<string, unknown>; longVotes?: Record<string, Record<string, number[]>> }>(KEY + secret.tripId, {})
  secret.days = Object.fromEntries(Object.entries(raw.days || {}).flatMap(([k, d]) => { const x = readDay(d, k); return x ? [[k, x]] : [] }))
  secret.boxes = raw.boxes || {}
  for (const b of Object.values(secret.boxes)) for (const [u, h] of Object.entries(b.hands || {})) b.hands[u] = readHand(h)
  secret.longs = Object.fromEntries(Object.entries(raw.longs || {}).flatMap(([k, d]) => { const x = LONG_DOC.test(k) && readLong(d); return x ? [[k, x]] : [] }))
  secret.longVotes = raw.longVotes || {}
  if (secret.kind === 'local') secret.main = raw.main || null
}
function readMain(d: Record<string, unknown> | undefined): SecretMain | null {
  if (!d || typeof d.on !== 'boolean') return null
  const who = d.in && typeof d.in === 'object' ? d.in as Record<string, unknown> : {}
  return { v: 1, on: d.on, phones: d.phones === 'one' ? 'one' : 'own', by: String(d.by || ''), in: Object.fromEntries(Object.entries(who).filter((x): x is [string, 'y' | 'n'] => x[1] === 'y' || x[1] === 'n')) }
}

/** 把這一天讀得到、還沒讀的祕密讀進來 */
async function pull(date: string, again = 2): Promise<void> {
  const d = secret.days[date]
  if (offline.value || !d || !d.players.includes(secret.uid)) return
  const trip = secret.tripId, uid = secret.uid
  const { db } = await getFirebase(), { doc, getDoc, getDocs, collection } = await import('firebase/firestore')
  const b: Box = secret.boxes[date] ??= emptyBox()
  const one = async (sub: string, id: string) => (await getDoc(doc(db, 'trips', trip, 'secret', date, sub, id))).data()
  try {
    if (d.phase === 'play') {
      const envs = (d.mode === 'script' || d.mode === 'pin' ? [] : d.mode === 'bomb' ? ['v'] : d.mode === 'case' ? ['0', '1', '2', '3'] : ['0', '1', 'v']).filter(k => !b.env[k] && (d.shown.includes(k) || (k === '1' && d.box === uid && d.shown.includes('0'))))
      const spied = b.cards[uid]?.who
      await Promise.all([
        ...envs.map(async k => { const v = await one('env', k); if (v) b.env[k] = v as SecretEnv }),
        ...(b.hands[uid] ? [] : [one('hand', uid).then(v => { if (v) b.hands[uid] = readHand(v) })]),
        ...(b.cards[uid] ? [] : [one('card', uid).then(v => { if (v) b.cards[uid] = v as SecretCard })]),
        ...(b.votes[uid] ? [] : [one('vote', uid).then(v => { if (v) b.votes[uid] = v as SecretVote })]),
        ...(spied && !b.cards[spied] ? [one('card', spied).then(v => { if (v) b.cards[spied] = v as SecretCard })] : []),
      ])
    } else await Promise.all((['hands', 'cards', 'votes', 'env'] as const).map(async k => {
      const s = await getDocs(collection(db, 'trips', trip, 'secret', date, k === 'env' ? 'env' : SUB[k]))
      if (!s.empty) (b[k] as Record<string, unknown>) = Object.fromEntries(s.docs.map(x => [x.id, k === 'hands' ? readHand(x.data()) : x.data()]))
    }))
  } catch (e) {
    // 剛打開的信，伺服器可能慢一點才認得
    if (again && secret.tripId === trip) { await new Promise(r => setTimeout(r, 1200)); return pull(date, again - 1) }
    console.warn('[secret] 讀不到', e)
  }
}

let stop: (() => void) | undefined
/** 第一次用的人在範例上記過帳，重新打開後不算「沒改過的範例」，還是要能試玩：這趟一律當試玩 */
export const playDemo = ref('')
/** App.vue 呼叫一次。letter：旅伴按了「到了」，信打開了；ask：有人拿東西來問我；reveal：今晚揭曉了 */
export function startSecret(on: { letter: (n: number) => void; ask: () => void; reveal: () => void }) {
  const list = useTripListStore(), auth = useAuthStore()
  watch(() => [list.activeTripId, !!list.activeTrip?.cloud, auth.user?.uid || '', playDemo.value] as const, async ([tripId, isCloud, uid]) => {
    stop?.()
    stop = undefined
    Object.assign(letterBox, { date: '', queue: [] })
    const demo = !!tripId && !isCloud && (list.isPristineExample(tripId) || playDemo.value === tripId), kind = !tripId ? '' : demo ? 'demo' : isCloud ? (uid ? 'cloud' : '') : 'local'
    Object.assign(secret, { tripId, uid: kind === 'cloud' ? uid : ME, kind, ready: kind === 'local' || kind === 'demo', main: null, days: {}, boxes: {}, longs: {}, longVotes: {}, demoDate: '', seen: kind === 'demo' ? [] : readJson<string[]>(SEEN + tripId, []) })
    if (kind === 'local') loadHere()
    if (kind !== 'cloud') { void settleOverdue(); return }
    let live = true, off = () => {}, first = true
    stop = () => { live = false; off() }
    try {
      const { db } = await getFirebase(), { collection, onSnapshot } = await import('firebase/firestore')
      if (!live) return
      off = onSnapshot(collection(db, 'trips', tripId, 'secret'), { includeMetadataChanges: true }, snap => {
        const was = secret.days, days: Record<string, SecretDay> = {}, longs: Record<string, LongGame> = {}
        let main = secret.main
        for (const d of snap.docs) {
          // 自己剛改、還沒送到的先不算：信封裡的字要等伺服器認得才讀得到
          if (d.metadata.hasPendingWrites) { if (was[d.id]) days[d.id] = was[d.id]; if (secret.longs[d.id]) longs[d.id] = secret.longs[d.id]; continue }
          if (d.id === '_main') main = readMain(d.data())
          else if (LONG_DOC.test(d.id)) { const x = readLong(d.data()); if (x) longs[d.id] = x }
          else { const x = readDay(d.data(), d.id); if (x) days[d.id] = x }
        }
        if (!snap.docs.some(d => d.id === '_main')) main = null
        secret.main = main
        const wasReady = secret.ready
        secret.ready = true
        if (offline.value) { if (!wasReady) loadHere(); return }
        secret.days = days
        secret.longs = longs
        const today = days[localIsoDate(new Date())], before = today && was[today.date]
        if (!first && today && before && isPlayer(today) && secretOn.value) {
          const fresh = today.letters.filter(l => today.shown.includes(l.id) && !before.shown.includes(l.id) && !(letterBox.date === today.date && letterBox.queue.includes(l.id)))
          if (fresh.length && !today.shown.includes('v')) on.letter(today.letters.indexOf(fresh[fresh.length - 1]) + 1)
          if (waitsFor(today, uid).some(a => !before.post?.includes(`a${a.e}${a.to}`))) on.ask()
          if (before.phase === 'play' && today.phase === 'reveal') on.reveal()
        }
        first = false
        if (!snap.metadata.fromCache) void settleOverdue()
      }, e => {
        // 規則還沒更新時讀不到，就當沒有這個功能
        console.warn('[secret] 讀取失敗', e)
        Object.assign(secret, { main: null, days: {}, longs: {}, ready: false })
      })
    } catch (e) { console.warn('[secret]', e) }
  }, { immediate: true })
  // 今天和昨天的祕密跟著公開的紀錄讀
  watch(() => Object.values(secret.days).filter(d => d.phase !== 'done').map(d => `${d.date}|${d.phase}|${d.shown.join()}|${d.players.includes(secret.uid)}`).join('\n'), k => {
    for (const l of k.split('\n')) if (l) void pull(l.split('|')[0])
  }, { immediate: true })
  setInterval(() => void settleOverdue(), 5 * 60_000)
  window.addEventListener('online', () => { for (const d of Object.values(secret.days)) if (d.phase !== 'done') void pull(d.date) })
}
/** 信裡的線索，一行一條。順序照格子的亂數代號排，看不出是誰的 */
export function clueLines(d: SecretDay, id: string): string[] {
  // 章節和文件的名字，內容在本子和案件板
  if (d.mode === 'script') return d.from ? foundAt(d, +id).map(f => `${d.names[f.uid]}撿到${scriptOf(d).roles[f.r].n}的本子，第${'一二三四'[f.c]}章`) : [...(+id < 4 ? [`你的本子多了第${'一二三四'[+id]}章`] : []), ...scriptOf(d).docs.filter(x => x.at === +id).map(x => inCity(x.n)), ...(crimeOf(d)?.ev.some(x => x.at === +id) ? ['有兩個人撿到了東西，看看是不是你'] : [])]
  if (d.mode === 'case') {
    const c = CASES[d.k ?? 0]
    return id === '0' ? [c.one[0]] : id === '3' ? [c.four[0]] : readSay(boxOn(d.date).env[id])
  }
  // 內容只有自己看得到，信裡只說送到了
  if (d.mode === 'pin') return id === '0' ? ['總部送來第一個共同祕密，收在「我的身分」裡。自己看就好。'] : ['第二個共同祕密到了，收在「我的身分」裡。', '小心，間諜也知道其中一個。']
  if (d.mode === 'bomb') return id === '0' ? ['說明書第二頁送到了，收在「我的說明書」裡。自己看就好。'] : ['說明書第三頁送到了，收在「我的說明書」裡。', '最後一關很吵，要專心聽。']
  const e = boxOn(d.date).env[id] || {}
  const all = Object.keys(e).sort().map(k => e[k])
  if (d.mode === 'spy' || !all.length) return all
  // 人人有任務：不說是誰的。總數比人多，要講清楚多的是混進來的假任務
  const n = d.players.length, fake = all.length - n
  if (id === '0') return [...(fake > 0 ? [`桌上有 ${all.length} 個任務：${n} 個是你們的，${fake} 個是假的，沒有人拿到。`] : []), `${[...new Set(all)].map(x => `和${x}有關的 ${all.filter(y => y === x).length} 個`).join('，')}。`]
  return [`任務的關鍵字：${all.join('、')}。`, ...(fake > 0 ? [`其中 ${fake} 個是假任務的。`] : [])]
}
/** 看以前那一天的時候才讀 */
export const loadDay = (date: string) => { const d = secret.days[date]; return !d || Object.keys(boxOn(date).hands).length >= d.players.length ? Promise.resolve() : pull(date) }
/** 旅伴剛選好超能力時，重看一次 */
export const refreshDay = (date: string) => pull(date)
export const myTask = (date: string, uid = secret.uid) => { const h = boxOn(date).hands[uid]; return h ? taskOf(h) : undefined }
