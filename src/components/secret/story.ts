/** 偵探任務、劇本殺的畫面共用：題目、案件板上的句子 */
import { CASES } from '../../data/secretCases'
import { boxOn, inCity, onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { API, holds, readSay, type Item } from '../../utils/secretCase'
import { askedAll, crimeOf, sayText, tabled, unasked } from '../../utils/secretCrime'
import { allIn, asMine, chapters, checks, goesOn, lineAt, postsOf, prizes, roleAt, scriptOf } from '../../utils/secretScript'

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
  // 選項是角色的話，把演的人也寫上去
  const who = (o: string) => { const r = crimeOf(d) ? scriptOf(d).roles.findIndex(x => x.n === o) : -1; return r < 0 ? inCity(o) : `${o}（${d.names[d.players[r]] || '旅伴'}）` }
  return scriptOf(d).q.map(q => ({ t: inCity(q[0]), o: q[1].map(who), star: q[3], right: q[2] }))
}
/** 筆記裡可以刪的選項。劇本的題目會透露劇情，線索到齊才拿出來 */
export const crossable = (d: SecretDay) => d.mode === 'case' || (d.mode === 'script' && allIn(d)) ? asks(d) : []

/** 一個角色貼出來的句子，改成「我」 */
export const saidBy = (d: SecretDay, role: number) => postsOf(d, role).map(id => inCity(asMine(lineAt(scriptOf(d), id)!.t)))
/** 筆記的先後順序可以挑哪些句子 */
export function facts(d: SecretDay): string[] {
  if (d.mode === 'case') return [...[0, 1].flatMap(w => sayOf(d, w).map(t => `${witName(d, w)}：${t}`)), ...(!onePhone.value && holds(d, secret.uid).includes('sheet') ? caseOf(d).sheet : [])]
  if (d.mode !== 'script') return []
  const c = crimeOf(d), role = (r: number) => scriptOf(d).roles[r].n
  if (c) return [...askedAll(d).flatMap(a => a.said.map(k => `${role(a.to)}：${sayText(c.ev[a.e], k)}`)), ...(tabled(d) ? unasked(d).map(e => `${c.ev[e].n}：${c.ev[e].h}`) : [])]
  return [...new Set([...scriptOf(d).roles.flatMap((_, r) => saidBy(d, r)), ...prizes(d).filter(p => p.pub === 'y' && p.t).map(p => inCity(p.t))])]
}

/** 怎麼贏、星星怎麼算。給 uid 就是只給這個人看的，想騙大家的角色讀到那一章後會不一樣 */
export interface Goal { win: string; stars: [string, number][] }
export function goalOf(d: SecretDay, uid = ''): Goal {
  const spy = !!uid && !!boxOn(d.date).hands[uid]?.spy
  if (d.mode === 'pin') return {
    win: spy ? '假裝是隊員，騙到一個隊員真的 PIN。' : '找出誰是隊員，拿到他真的 PIN，晚上輸入。每個人只能輸入一次。',
    stars: [...(spy ? [] : [['輸入的是隊友真的 PIN', 2], ['他輸入的也是你的，兩個人都再加', 1], ['間諜拿到你給的假 PIN', 1]] as Goal['stars']), ...(uid && !spy ? [] : [[uid ? '騙到一個隊員真的 PIN' : '間諜：騙到一個隊員真的 PIN', 3]] as Goal['stars'])],
  }
  // 有沒有間諜，只有他自己的那一頁會寫
  if (d.mode === 'bomb') return spy ? { win: '讓炸彈爆掉，別被發現。', stars: [['炸彈爆了', 4], ['炸彈被拆掉', 1]] }
    : { win: '晚上一起拆完三關，時間不能用完，也不能失誤太多次。', stars: [['炸彈拆掉了，每個人', 3], ['沒拆掉，每個人', 1], ...(d.players.length > 2 ? [['拆完會問一題，答對', 2]] as Goal['stars'] : [])] }
  if (d.mode === 'case') {
    const c = caseOf(d)
    return { win: '過半的偵探兩題都答對，大家就找到真相。說謊的證人要想辦法不被抓到。', stars: [[`偵探：${c.ask[0]}`, 2], [`偵探：${c.ask[1]}`, 2], ['偵探：抓到誰在說謊', 1], ['偵探：論破，指出哪句是編的、跟什麼對不起來', 1], ['說謊的證人：沒被過半的偵探抓到', 3], ['說謊的證人：沒有人論破', 1], ['說實話的證人：過半的偵探答對前兩題，每題', 2], ['說實話的證人：過半的偵探抓到誰在說謊', 1]] }
  }
  if (goesOn(d)) return { win: '今晚先各自回答檢查點，明天再說出真相。', stars: [['檢查點，每答對一題', 1]] }
  const s = scriptOf(d)
  if (s.crime) {
    const r = roleAt(d, uid), kill: Goal['stars'] = [['沒被猜中', 5], ['出事的時間沒被看穿', 2]], help: Goal['stars'] = [['兇手沒被猜中', 4], ['自己沒被猜中', 3]], calm: Goal['stars'] = [['最後三題，每答對一題', 2], ['自己想藏的事，沒有被問出來', 1]]
    if (uid && !chapters(d).includes(2)) return { win: '你們四個人裡，有一個兇手、一個共犯。讀到第三章，就知道是不是你。', stars: [] }
    if (uid && r === s.crime.killer) return { win: '你是兇手。別讓大家猜到是你。只要有一個無辜的人猜錯，你就逃掉了。', stars: kill }
    if (uid && r === s.crime.helper) return { win: '你是共犯。別讓大家猜到兇手，也別被發現你做了什麼。', stars: help }
    if (uid) return { win: '你是無辜的。找出真相，也守住自己想藏的事。', stars: calm }
    const tag = (n: string, l: Goal['stars']) => l.map(([t, k]): [string, number] => [`${n}：${t}`, k])
    return { win: '四個人裡有一個兇手、一個共犯，另外兩個人無辜。無辜的兩個人都猜中兇手，兇手就被抓到了。每種角色最多都是 7 顆。', stars: [...tag('無辜的人', calm), ...tag('兇手', kill), ...tag('共犯', help)] }
  }
  if (uid && roleAt(d, uid) === s.bad && chapters(d).includes(2)) return { win: '別讓大家猜到是你。猜中你的人沒有超過一半，就是你贏。', stars: [['沒被猜中', 4], ['被猜中了', 2]] }
  return { win: '一起找出真相。一半以上的人三題全對，全隊就過關。', stars: [['最後三題，每答對一題', 2], ['自己本子裡重要的句子都貼出來', 1], ['自己不想說的事，沒有貼出去', 1], ...(d.from ? [['中午就押中答案', 1] as [string, number]] : []), ['三題全對，而且贏來的線索沒有公開', 1]] }
}
