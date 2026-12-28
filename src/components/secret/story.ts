/** 偵探任務、劇本殺的畫面共用：題目、案件板上的句子 */
import { CASES } from '../../data/secretCases'
import { boxOn, inCity, onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { API, holds, readSay, type Item } from '../../utils/secretCase'
import { allIn, asMine, checks, goesOn, lineAt, postsOf, prizes, scriptOf } from '../../utils/secretScript'

export const caseOf = (d: SecretDay) => CASES[d.k ?? 0]
/** 第 w 個證人叫什麼；兩個人玩時有一個是阿琵 */
export const witName = (d: SecretDay, w: number) => d.wit?.[w] === API ? '阿琵' : d.names[d.wit?.[w] || ''] || '旅伴'
export const itemName = (d: SecretDay, x: Item) => ({ pic: caseOf(d).one[0], photo: caseOf(d).four[0], sheet: '現場資料', mine: '偵探自己看到的' })[x]

/** 信封裡的字：一支手機或範例行程時資料都在手上，還沒打開的不能拿出來 */
export const envOn = (d: SecretDay, id: string) => d.shown.includes(id) || d.phase !== 'play' ? boxOn(d.date).env[id] : undefined
export const sayOf = (d: SecretDay, w: number) => readSay(envOn(d, String(w + 1)))

/** 晚上要答的題目，right 是正解（案子的正解要揭曉才知道） */
export interface Ask { t: string; o: string[]; star: number; right?: number }
export function asks(d: SecretDay): Ask[] {
  if (d.mode === 'case') { const c = caseOf(d); return [{ t: c.ask[0], o: c.sus.map(x => x[0]), star: 2 }, { t: c.ask[1], o: c.loc.map(x => x[0]), star: 2 }, { t: '誰在說謊？', o: [witName(d, 0), witName(d, 1)], star: 1 }] }
  if (goesOn(d)) return checks(d).map(c => ({ t: inCity(c[1]), o: c[2].map(inCity), star: 1, right: c[3] }))
  return scriptOf(d).q.map(q => ({ t: inCity(q[0]), o: q[1].map(inCity), star: q[3], right: q[2] }))
}
/** 筆記裡可以刪的選項。劇本的題目會透露劇情，線索到齊才拿出來 */
export const crossable = (d: SecretDay) => d.mode === 'case' || (d.mode === 'script' && allIn(d)) ? asks(d) : []

/** 一個角色貼出來的句子，改成「我」 */
export const saidBy = (d: SecretDay, role: number) => postsOf(d, role).map(id => inCity(asMine(lineAt(scriptOf(d), id)!.t)))
/** 筆記的先後順序可以挑哪些句子 */
export function facts(d: SecretDay, hl: string[]): string[] {
  if (d.mode === 'case') return [...[0, 1].flatMap(w => sayOf(d, w).map(t => `${witName(d, w)}：${t}`)), ...(!onePhone.value && holds(d, secret.uid).includes('sheet') ? caseOf(d).sheet : [])]
  if (d.mode !== 'script') return []
  const s = scriptOf(d)
  // 大家共用一支手機時，畫的重點是別人的祕密，不放進來
  const mine = onePhone.value ? [] : hl.flatMap(id => { const l = lineAt(s, id); return l ? [inCity(asMine(l.t))] : [] })
  return [...new Set([...mine, ...d.players.flatMap((_, r) => saidBy(d, r)), ...prizes(d).filter(p => p.pub === 'y' && p.t).map(p => inCity(p.t))])]
}
