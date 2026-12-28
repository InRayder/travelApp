/** 劇本殺：本子一章一章開、貼句子的額度、檢查點、算星星。純函式，劇本在 src/data/secretScripts.ts */
import { SCRIPTS, type Script, type ScriptId } from '../data/secretScripts'
import { bookScript, canPlay, cleanBook, parseBook, SCRIPT_LIMITS } from '../../shared/scriptBook'
import type { Secrets, SecretDay } from './secret'

/** 請 Claude 寫的劇本，整本跟著那一天走。每次讀都要檢查，因為是旅伴的手機放的；同一本只算一次 */
const made = new Map<string, Script | null>()
export function madeScript(own: string): Script | null {
  let s = made.get(own)
  if (s === undefined) {
    const b = own.length <= SCRIPT_LIMITS.json ? parseBook(own) : null
    s = canPlay(b) ? bookScript(cleanBook(b)) : null
    if (made.size > 40) made.clear()
    made.set(own, s)
  }
  return s
}
export const scriptOf = (d: Pick<SecretDay, 'sc' | 'own'>): Script => (d.own && madeScript(d.own)) || SCRIPTS.find(s => s.id === d.sc) || SCRIPTS[0]
export const isScript = (v: unknown): v is ScriptId => SCRIPTS.some(s => s.id === v)
/** 這個人數能不能玩：人少可以分兩天，兇手劇本要剛好 */
export const fitsScript = (s: Script, n: number) => s.crime ? n === s.roles.length : n <= s.roles.length
/** 一句話拆成：文字、是不是關鍵、是不是不想說的事 */
export function parseLine(l: string): { t: string; key: boolean; shy: boolean } {
  const m = /^(\*?)(!?)([\s\S]*)$/.exec(l)!
  return { t: m[3], key: !!m[1], shy: !!m[2] }
}
/** 貼到案件板時改成「我」，引號裡的話不動 */
export const asMine = (t: string) => t.replace(/「[^」]*」|你們|你/g, m => m === '你' ? '我' : m === '你們' ? '我們' : m)

/** 照 players 的順序，第幾個人就演第幾個角色 */
export const roleAt = (d: SecretDay, uid: string) => d.players.indexOf(uid)
export const lacking = (d: SecretDay) => Math.max(0, scriptOf(d).roles.length - d.players.length)
/** 今晚只答檢查點，明天再繼續 */
export const goesOn = (d: SecretDay) => d.mode === 'script' && lacking(d) > 0 && !d.from && !d.fin
/** 第幾封信打開了：1 到 4 */
export const opened = (d: SecretDay) => [1, 2, 3, 4].filter(n => d.shown.includes(String(n)))
/** 自己的本子看得到哪幾章。第一章一開始就有，第二天整本都在 */
export const chapters = (d: SecretDay) => d.from ? [0, 1, 2, 3] : [0, ...opened(d).filter(n => n < 4)]
/** 沒人演的角色，大家看得到哪幾章：不等明天就一次給；第二天先給撿到的人看，晚上開會前才全部攤開 */
export const leftChapters = (d: SecretDay) => d.fin ? [0, 1, 2, 3] : d.from && (d.shown.includes('v') || d.phase !== 'play') ? opened(d).map(n => n - 1) : []
/** 第二天撿到的本子：r 角色、c 第幾章。每封信輪流換人撿 */
export interface Found { r: number; c: number; uid: string }
export const foundAt = (d: SecretDay, n: number): Found[] => !d.from ? [] : Array.from({ length: lacking(d) }, (_, k) => ({ r: d.players.length + k, c: n - 1, uid: d.players[(n - 1 + k) % d.players.length] }))
export const foundBy = (d: SecretDay, uid: string) => opened(d).flatMap(n => foundAt(d, n)).filter(f => f.uid === uid)
export const docsOf = (d: SecretDay) => scriptOf(d).docs.filter(x => x.at === 0 || !!d.from || d.shown.includes(String(x.at)))
/** 線索都到齊了，才拿出晚上的題目 */
export const allIn = (d: SecretDay) => !goesOn(d) && d.shown.includes('4')

/** 句子的代號：角色、章、第幾句 */
export const lineId = (role: number, ch: number, i: number) => `${role}${ch}${i}`
export const lineAt = (s: Script, id: string) => { const l = s.roles[+id[0]]?.ch[+id[1]]?.[+id[2]]; return l === undefined ? undefined : parseLine(l) }
export const keyIds = (s: Script, role: number) => (s.roles[role]?.ch || []).flatMap((c, k) => c.flatMap((l, i) => parseLine(l).key ? [lineId(role, k, i)] : []))
export const postsOf = (d: SecretDay, role: number) => (d.post || []).filter(id => +id[0] === role)
/** 每封信一句（兩人劇本兩句），最後一封多一句；第二天從滿額開始，再多兩句 */
export function quota(d: SecretDay): number {
  if (scriptOf(d).crime) return 0
  const per = scriptOf(d).roles.length === 2 ? 2 : 1
  return d.from ? per * 4 + 3 : opened(d).length * per + (d.shown.includes('4') ? 1 : 0)
}
export const postLeft = (d: SecretDay, role: number) => quota(d) - postsOf(d, role).length
/** 撿到的每一章可以貼兩句，不算在自己的額度裡 */
export const foundLeft = (d: SecretDay, r: number, c: number) => 2 - (d.post || []).filter(id => +id[0] === r && +id[1] === c).length
/** 這個人還能不能貼這一句 */
export function mayPost(d: SecretDay, uid: string, id: string): boolean {
  const r = roleAt(d, uid)
  if (r < 0 || d.post?.includes(id) || !lineAt(scriptOf(d), id)) return false
  return +id[0] === r ? postLeft(d, r) > 0 : foundBy(d, uid).some(f => f.r === +id[0] && f.c === +id[1]) && foundLeft(d, +id[0], +id[1]) > 0
}
/** 第二天中午先押第一題的答案：第二封信打開後，到第四封信打開前 */
export const betOpen = (d: SecretDay) => d.mode === 'script' && !!d.from && d.phase === 'play' && d.shown.includes('2') && !d.shown.includes('4') && !d.shown.includes('v')
/** 今晚的檢查點：到場的角色答得出來的最後三題 */
export const checks = (d: SecretDay) => (scriptOf(d).ck || []).filter(c => c[0] < d.players.length).slice(-3)

/** 小遊戲贏的線索：算星星的每一場一條，好幾個人贏就輪著拿。空字串是空信封 */
export interface Prize { i: number; uid: string; t: string; pub?: 'y' | 'n' }
export const prizes = (d: SecretDay): Prize[] => scriptOf(d).crime ? [] : d.games.filter(g => g.c).flatMap((g, i) => g.win.length ? [{ i, uid: g.win[i % g.win.length], t: scriptOf(d).win[(i + (d.from ? 2 : 0)) % 4] || '', pub: d.pub?.[`p${i}`] }] : [])

export function settleScript(d: SecretDay, s: Pick<Secrets, 'votes'>, add: (u: string, n: number, t: string) => void): Record<string, boolean> {
  const sc = scriptOf(d), done: Record<string, boolean> = {}
  if (goesOn(d)) {
    const ck = checks(d)
    for (const u of d.players) {
      const n = ck.filter((c, i) => s.votes[u]?.a?.[i] === c[3]).length
      add(u, n, '檢查點')
      done[u] = n === ck.length
    }
    return done
  }
  const right = (u: string) => sc.q.map((q, i) => s.votes[u]?.a?.[i] === q[2]), bad = sc.bad !== undefined ? d.players[sc.bad] : undefined
  d.players.forEach((u, r) => {
    if (u === bad) {
      const others = d.players.filter(x => x !== u), hit = others.filter(x => right(x)[0]).length * 2 > others.length
      add(u, hit ? 2 : 4, hit ? '把位子交出去了' : '沒被猜中')
      done[u] = !hit
      return
    }
    const ok = right(u), n = ok.filter(Boolean).length, mine = d.post || []
    add(u, sc.q.reduce((a, q, i) => a + (ok[i] ? q[3] : 0), 0), `答對 ${n} 題`)
    if (keyIds(sc, r).every(id => mine.includes(id))) add(u, 1, '貼對線索')
    if (!postsOf(d, r).some(id => lineAt(sc, id)?.shy)) add(u, 1, '守住祕密')
    if (d.from && s.votes[u]?.bet === sc.q[0][2]) add(u, 1, '中午就押中')
    if (n === sc.q.length && prizes(d).some(p => p.uid === u && p.t && p.pub !== 'y')) add(u, 1, '獨家線索')
    done[u] = n === sc.q.length
  })
  return done
}
/** 想騙大家的角色：晚上只是假裝作答 */
export function faking(d: SecretDay, uid: string): boolean {
  const s = scriptOf(d), r = roleAt(d, uid)
  return s.crime ? r === s.crime.killer || r === s.crime.helper : r >= 0 && r === s.bad
}
/** 全隊有沒有找到真相：作答的人過半數三題全對。兇手劇本看兇手有沒有逃掉 */
export function teamWon(d: SecretDay): boolean {
  const sc = scriptOf(d)
  if (sc.crime) return d.end?.done[d.players[sc.crime.killer]] === false
  const l = d.players.filter((_, r) => r !== sc.bad)
  return l.filter(u => d.end?.done[u]).length * 2 >= l.length && l.some(u => d.end?.done[u])
}
