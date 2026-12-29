/**
 * 祕密行動玩完拿到的東西：劇本殺的電影海報、偵探任務的票根、成就要算的數字。純函式。
 * 每一趟算好後存進圖鑑的紀錄（TripFacts.sec），行程刪掉了也還在。圖在 components/secret/award/。
 */
import type { LongId, LongPlay, LongScene } from '../../shared/longBook'
import type { MoodName } from '../../shared/scriptBook'
import type { AchievementId } from '../data/achievements'
import type { ScriptId } from '../data/secretScripts'
import { stampsOf, wonLong, type LongGame } from './longGame'
import type { SecretDay } from './secret'
import { API, detectives, solved } from './secretCase'
import { goesOn, scriptOf, teamWon } from './secretScript'

/** 一張海報：s 哪個劇本、c 城市、p 照角色順序的名字、top 星星最多的是第幾個、ok 0 沒解開 1 解開 2 滿分、at 去過的地方 */
export interface FilmFact { s: ScriptId; d: string; c: string; p: string[]; top: number[]; ok: 0 | 1 | 2; at: string[] }
/** 一張票根：k 哪個案子、cops 偵探、wits 證人、a 真相（誰、哪裡，第幾個） */
export interface TicketFact { k: number; d: string; c: string; cops: string[]; wits: string[]; ok: boolean; a: number[] }
/** 長篇劇本殺畫郵票和海報要的：片名、氣氛、六章的名字和場景、四個造型。內建有專屬畫的兩本不用 */
export interface MadeLook { t: string; sub: string; mood: MoodName; ch: string[]; sc: LongScene[]; lk: number[]; key?: string }
/** 一本長篇：b 哪一本、p 海報上的名字、ok 好結局、got 六張郵票（1 走完、2 全對） */
export interface LongFact { b: LongId; t: string; d: string; c: string; p: string; ok: boolean; got: number[]; m?: MadeLook }
/** 「昨天的旅人」走完一趟：on 他身上五樣、got 每一樣 0 沒猜過 1 猜錯 2 猜對、day 第幾天猜的、ok 每晚都猜對。跟長篇放在同一個清單，用 b 分 */
export interface SoloFact { b: 'solo'; t: string; d: string; from: string; c: string; p: string; ok: boolean; got: number[]; day: number[]; on: string[]; stars: number }
/** 一天的數字：贏了幾場小遊戲、是不是星星最多、猜中臥底、做完幾個任務 */
export interface TallyFact { d: string; game: number; star: number; eye: number; job: number }
export interface SecretFacts { films: FilmFact[]; tickets: TicketFact[]; days: TallyFact[]; /** 沒玩過長篇或「昨天的旅人」就沒有這格 */ longs?: (LongFact | SoloFact)[] }
export const isSolo = (l: LongFact | SoloFact): l is SoloFact => l.b === 'solo'
/** 上限（firestore.rules 也有一樣的檢查） */
export const SECRET_LIMIT = 60

export interface AwardInput {
  days: SecretDay[]
  /** 我是誰；共用一支手機時分不出來，誰做到都算 */
  me: string | null
  city: string
  /** 這幾天去過哪些地方 */
  stops: (dates: string[]) => string[]
  /** 揭曉過的長篇 */
  longs?: LongFact[]
  /** 「昨天的旅人」：走完才有 fact，成就可能先拿到 */
  solo?: { fact?: SoloFact; hits: Partial<Record<AchievementId, string>> }
}

/** 每個人三題都答對；兇手劇本看有沒有人拿到滿分 7 顆（小遊戲和全隊目標不算） */
export function perfect(d: SecretDay): boolean {
  const s = scriptOf(d), e = d.end
  if (!e || goesOn(d)) return false
  if (!s.crime) return d.players.every((u, r) => r === s.bad || e.done[u])
  const role = (t: string) => t.startsWith('答對 ') || ['守住祕密', '沒被猜中', '時間沒被看穿', '保護了兇手'].includes(t)
  return d.players.some(u => (e.lines[u] || []).filter(l => role(l.t)).reduce((a, l) => a + l.n, 0) >= 7)
}
/** 平均挑幾個，順序不變 */
const spread = (l: string[], n: number) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))])

/** 玩完內建劇本就有一張，沒解開也有。兩天的劇本，星星和去過的地方兩天都算 */
export function filmOf(d: SecretDay, o: Pick<AwardInput, 'days' | 'city' | 'stops'>): FilmFact | null {
  if (d.mode !== 'script' || !d.end || goesOn(d)) return null
  const id = scriptOf(d).id
  // 海報只有內建的劇本有
  if (id === 'w') return null
  const first = d.from ? o.days.find(x => x.date === d.from) : undefined, n = d.players.map(u => (d.end!.stars[u] || 0) + (first?.end?.stars[u] || 0)), most = Math.max(...n)
  return {
    s: id, d: d.date, c: o.city, p: d.players.map(u => d.names[u] || '旅伴'), top: n.flatMap((x, i) => x === most ? [i] : []),
    ok: perfect(d) ? 2 : teamWon(d) ? 1 : 0, at: spread([...new Set(o.stops([...(d.from ? [d.from] : []), d.date]))], 4),
  }
}
export function ticketOf(d: SecretDay, city: string): TicketFact | null {
  if (d.mode !== 'case' || !d.end) return null
  const name = (u: string) => u === API ? '阿琵' : d.names[u] || '旅伴'
  return { k: d.k ?? 0, d: d.date, c: city, cops: detectives(d).map(name), wits: (d.wit || []).map(name), ok: solved(d), a: d.end.ans || [] }
}

export const madeLook = (b: LongPlay): MadeLook => ({ t: b.t, sub: b.sub, mood: b.mood || '溫馨', ch: b.ch.map(c => c.t), sc: b.ch.map(c => c.scene || '老街'), lk: b.looks || [0, 1, 2, 3], ...(b.key ? { key: b.key } : {}) })
/** 大家都是主演，沒人演的角色由阿琵客串 */
export const longNames = (g: LongGame) => [...g.cast.filter(Boolean).map(u => g.names[u]), ...(g.cast.some(u => !u) ? ['客串', '阿琵'] : [])].join('　')
/** done：走完的是哪幾章；揭曉後六章都算 */
export const longFactOf = (b: LongPlay, g: LongGame, date: string, done = [0, 1, 2, 3, 4]): LongFact => ({
  b: b.id, t: b.t, d: g.end?.d || date, c: g.city, p: longNames(g), ok: wonLong(b, g), got: stampsOf(b, g, done), ...(b.id === 'photo' || b.id === 'inn' ? {} : { m: madeLook(b) }),
})

/** 這趟玩過的每一天。都還沒結算過就是 null */
export function secretFacts(o: AwardInput): { sec: SecretFacts; hits: Partial<Record<AchievementId, string>> } | null {
  const days = o.days.filter(d => d.end && (!o.me || d.players.includes(o.me))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, SECRET_LIMIT)
  const longs = [...(o.solo?.fact ? [o.solo.fact] : []), ...(o.longs || [])].slice(0, SECRET_LIMIT)
  if (!days.length && !longs.length && !Object.keys(o.solo?.hits || {}).length) return null
  const hits: Partial<Record<AchievementId, string>> = { ...o.solo?.hits, ...(days[0] ? { mission: days[0].date } : {}), ...(days[4] ? { streak: days[4].date } : {}) }
  const hit = (id: AchievementId, d: string, yes: boolean) => { if (yes) hits[id] ||= d }
  const tally = days.map((d): TallyFact => {
    const e = d.end!, mine = o.me ? [o.me] : d.players, most = Math.max(...Object.values(e.stars)), got = (u: string, t: string) => (e.lines[u] || []).some(l => l.t === t)
    hit('actor', d.date, d.mode === 'spy' && mine.includes(e.who[0]) && !e.hit[e.who[0]])
    hit('unseen', d.date, d.mode === 'all' && mine.some(u => e.hit[u] === false))
    hit('refute', d.date, d.mode === 'case' && detectives(d).some(u => mine.includes(u) && e.done[u]))
    hit('noon', d.date, mine.some(u => got(u, '中午就押中')))
    hit('sealed', d.date, mine.some(u => got(u, '守住祕密')))
    return {
      d: d.date, game: d.games.filter(g => g.win.some(u => mine.includes(u))).length, star: most > 0 && mine.some(u => e.stars[u] === most) ? 1 : 0,
      eye: mine.filter(u => got(u, '猜中臥底')).length, job: mine.filter(u => e.tasks[u] && e.done[u]).length,
    }
  })
  return { hits, sec: { films: days.flatMap(d => filmOf(d, o) || []), tickets: days.flatMap(d => ticketOf(d, o.city) || []), days: tally, ...(longs.length ? { longs } : {}) } }
}
/** 內容有沒有變。雲端讀回來的欄位順序不一定，照固定順序排 */
export const secretKey = (s?: SecretFacts) => s ? [s.films.map(f => [f.s, f.d, f.c, f.p, f.top, f.ok, f.at]), s.tickets.map(t => [t.k, t.d, t.c, t.cops, t.wits, t.ok, t.a]), s.days.map(x => [x.d, x.game, x.star, x.eye, x.job]), ...(s.longs?.length ? [s.longs.map(l => [l.b, l.t, l.d, l.c, l.p, l.ok, l.got, ...(isSolo(l) ? [l.from, l.day, l.on, l.stars] : [])])] : [])] : 0
