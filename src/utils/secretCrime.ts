/**
 * 兇手劇本：拿撿到的東西問人、對方兩句真話選一句、算星星。純函式，東西寫在劇本的 crime.ev。
 * 每一步都是一個代號，加進公開紀錄的 post，加了收不回來：
 *   a{東西}{角色} 拿去問誰；s{東西}{句} 被問的人說了哪一句；x{東西}{場} 用第幾場小遊戲贏的追問，逼出另一句
 */
import type { Clue, Script } from '../data/secretScripts'
import type { Secrets, SecretDay } from './secret'
import { opened, roleAt, scriptOf } from './secretScript'

export const crimeOf = (d: SecretDay) => d.mode === 'script' ? scriptOf(d).crime : undefined
const clues = (d: SecretDay): Clue[] => crimeOf(d)?.ev || []
/** 開會了：沒問的東西全部攤開，也不能再逼問 */
export const tabled = (d: SecretDay) => d.shown.includes('v') || d.phase !== 'play'
export const okStep = (s: Script, id: string) => {
  const m = /^([asx])(\d)(\d)$/.exec(id), e = m && s.crime?.ev[+m[2]]
  return !!e && (m[1] === 'a' ? +m[3] < s.roles.length && +m[3] !== e.by : m[1] === 's' ? +m[3] < 2 : +m[3] < 2)
}
const step = (d: SecretDay, k: string, e: number) => { const id = d.post?.find(x => x[0] === k && +x[1] === e); return id === undefined ? undefined : +id[2] }

/** 到目前為止被撿到的東西，第幾件 */
export const foundClues = (d: SecretDay) => clues(d).flatMap((c, e) => opened(d).includes(c.at) ? [e] : [])
export const myClues = (d: SecretDay, uid: string) => foundClues(d).filter(e => clues(d)[e].by === roleAt(d, uid))
/** 拿去問了誰、有沒有問對人、說了哪幾句（照說的順序）。還沒問就是 undefined */
export interface Asked { e: number; to: number; hit: boolean; said: number[] }
export function askOf(d: SecretDay, e: number): Asked | undefined {
  const to = step(d, 'a', e)
  if (to === undefined) return undefined
  const hit = clues(d)[e].on === to, k = step(d, 's', e) ?? (tabled(d) ? 0 : undefined)
  // 開會前還沒選的，算說第一句
  return { e, to, hit, said: !hit || k === undefined ? [] : step(d, 'x', e) === undefined ? [k] : [k, 1 - k] }
}
export const askedAll = (d: SecretDay) => (d.post || []).filter(x => x[0] === 'a').map(x => +x[1]).filter((e, i, l) => l.indexOf(e) === i).map(e => askOf(d, e)!)
/** 等這個人選一句說 */
export const waitsFor = (d: SecretDay, uid: string) => askedAll(d).filter(a => a.hit && !a.said.length && a.to === roleAt(d, uid))
/** 撿到了還沒拿去問的 */
export const unasked = (d: SecretDay) => foundClues(d).filter(e => !askOf(d, e))

export const mayAsk = (d: SecretDay, uid: string, e: number, to: number) => !tabled(d) && myClues(d, uid).includes(e) && !askOf(d, e) && to !== roleAt(d, uid) && !!d.players[to]
export const maySay = (d: SecretDay, uid: string, e: number) => !tabled(d) && waitsFor(d, uid).some(a => a.e === e)
/** 算星星的小遊戲，每一場有一次追問。好幾個人贏就輪著拿；沒有人贏就沒有 */
export const extraOf = (d: SecretDay, i: number) => { const g = d.games.filter(x => x.c)[i]; return g?.win.length ? g.win[i % g.win.length] : '' }
/** 這個人還沒用的追問，是第幾場贏的 */
export const extras = (d: SecretDay, uid: string) => crimeOf(d) && !tabled(d) ? [0, 1].filter(i => extraOf(d, i) === uid && !d.post?.some(x => x[0] === 'x' && +x[2] === i)) : []
/** 可以逼對方再說一句的：別人說過一句的 */
export const pressable = (d: SecretDay, uid: string) => askedAll(d).filter(a => a.said.length === 1 && a.to !== roleAt(d, uid))
export const mayPress = (d: SecretDay, uid: string, e: number, i: number) => extras(d, uid).includes(i) && pressable(d, uid).some(a => a.e === e)

/** 說出來的話。! 是把想藏的事講出去了 */
export const sayText = (c: Clue, k: number) => c.say[k].replace(/^!/, '')
export const isSecret = (c: Clue, k: number) => c.say[k][0] === '!'
/** 這個角色想藏的事，被問出來了沒有 */
export const leaked = (d: SecretDay, r: number) => askedAll(d).some(a => a.to === r && a.said.some(k => isSecret(clues(d)[a.e], k)))

/** 沒有動手的人：三題各 2 顆，守住自己的事 1 顆。兇手和共犯看他們有沒有都猜中。每種角色最多 7 顆 */
export function settleCrime(d: SecretDay, s: Pick<Secrets, 'votes'>, add: (u: string, n: number, t: string) => void): Record<string, boolean> {
  const sc = scriptOf(d), { killer, helper } = sc.crime!, done: Record<string, boolean> = {}
  const calm = d.players.filter((_, r) => r !== killer && r !== helper)
  const right = (u: string, i: number) => s.votes[u]?.a?.[i] === sc.q[i][2], all = (i: number) => calm.every(u => right(u, i))
  d.players.forEach((u, r) => {
    if (r === killer) {
      if (!all(1)) add(u, 5, '沒被猜中')
      if (!all(0)) add(u, 2, '時間沒被看穿')
      done[u] = !all(1)
    } else if (r === helper) {
      if (!all(1)) add(u, 4, '保護了兇手')
      if (!all(2)) add(u, 3, '沒被猜中')
      done[u] = !all(1)
    } else {
      const n = sc.q.filter((_, i) => right(u, i)).length
      add(u, n * 2, `答對 ${n} 題`)
      if (!leaked(d, r)) add(u, 1, '守住祕密')
      done[u] = n === sc.q.length
    }
  })
  return done
}
