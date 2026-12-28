/**
 * 長篇劇本殺的存取。整趟玩同一本，跟每天的祕密行動分開，兩邊可以一起玩。怎麼分包、怎麼算分在 src/utils/longGame.ts。
 *   trips/{tripId}/secret/_long1 到 _long9   一本一份，號碼最大的是現在這本。大家都看得到，手機只顯示自己的本子
 *   trips/{tripId}/secret/_longN/vote/{uid}  最後一晚的作答，揭曉前只有本人讀得到
 * 一支手機輪流玩、範例行程的規矩跟 secret.ts 一樣。讀到哪裡、重點、筆記只存在自己的手機。
 */
import { computed, reactive, shallowReactive, watch } from 'vue'
import { madeLong, type LongId, type LongPlay } from '../../shared/longBook'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { MAX_LONG, ROLES, inLongCity, openCount, packsOf, readable, settleLong, stepsOf, type LongGame } from '../utils/longGame'
import { localIsoDate } from '../utils/today'
import { getFirebase } from './firebase'
import { LONG_HERE, Add, cityName, cloud, guard, offline, onePhone, patchLong, plain, readJson, save, secret, secretPeople, writeJson } from './secret'

/** 內建的三本。難度、介紹要先看得到，內容選了才下載 */
export const LONG_SHELF: { id: Exclude<LongId, 'w'>; t: string; d: string; lv: number; tag: string }[] = [
  { id: 'photo', t: '少了一個人的合照', d: '二十年前五個人出門，回來的只有四個。今天，有人寄信叫你們再走一次。', lv: 38, tag: '去哪裡玩都可以' },
  { id: 'rain', t: '下雨才賣的餅', d: '一家只在下雨天開門的餅店，把食譜拆成六頁，放在六個地方。', lv: 51, tag: '故事走熊本、福岡、阿蘇的景點' },
  { id: 'inn', t: '第五位客人', d: '山上的旅館快關門了。登記簿上有五位客人，大家只看到四個。', lv: 63, tag: '去哪裡玩都可以，比較難' },
]
const FILES: Record<Exclude<LongId, 'w'>, () => Promise<unknown>> = {
  photo: () => import('../data/longBooks/photo.json').then(m => m.default), inn: () => import('../data/longBooks/inn.json').then(m => m.default), rain: () => import('../data/longBooks/rain.json').then(m => m.default),
}
const books = shallowReactive(new Map<string, LongPlay>()), keyOf = (g: Pick<LongGame, 'id' | 'own' | 'city'>) => `${g.id}|${g.city}|${g.own?.length || 0}|${g.own?.slice(0, 200) || ''}`
/** 這一本的內容；還在下載是 undefined */
export const bookOf = (g: Pick<LongGame, 'id' | 'own' | 'city'>) => books.get(keyOf(g))
export async function loadBook(g: Pick<LongGame, 'id' | 'own' | 'city'>): Promise<LongPlay> {
  const k = keyOf(g), had = books.get(k)
  if (had) return had
  const b = g.id === 'w' ? madeLong(g.own || '') : await FILES[g.id]() as LongPlay
  if (!b) throw new Error('這一本打不開，請更新 App 再試一次')
  const out = inLongCity(b, g.city)
  books.set(k, out)
  return out
}

// ---- 現在這本 ----
export const longList = computed(() => Object.entries(secret.longs).sort(([a], [b]) => b.localeCompare(a)).map(([doc, g]) => ({ doc, g })))
/** 最新的一本；收起來的不算 */
export const longNow = computed(() => { const l = longList.value[0]; return l && !l.g.quit ? l : undefined })
export const inLong = (g: LongGame) => onePhone.value || g.players.includes(secret.uid)
/** 這支手機上有哪幾個角色 */
export const rolesHere = (g: LongGame) => ROLES.filter(r => g.cast[r] && (onePhone.value || g.cast[r] === secret.uid))
export const clocked = () => secret.kind !== 'demo'

// ---- 只存在這支手機的 ----
export interface LongNotes { who: Record<number, { f?: number; t?: string }>; time: { d: number; t: string; w: string }[]; cut: Record<number, number[]>; free: string }
export interface LongHere { i: number; marks: string[]; notes: Record<number, LongNotes> }
const heres = reactive<Record<string, LongHere>>({}), hereKey = (doc: string) => `${LONG_HERE}${secret.tripId}:${secret.uid}:${doc}`
export function longHere(doc: string): LongHere {
  const k = hereKey(doc)
  if (!heres[k]) heres[k] = { i: 0, marks: [], notes: {}, ...(secret.kind === 'demo' ? {} : readJson<Partial<LongHere>>(k, {})) }
  return heres[k]
}
export const saveLongHere = (doc: string) => { if (secret.kind !== 'demo') writeJson(hereKey(doc), heres[hereKey(doc)]) }
/** 今天頁要不要提醒：打開了還沒看的東西 */
export function longFresh(now: Date): boolean {
  const l = longNow.value, b = l && bookOf(l.g)
  if (!l || !b || !inLong(l.g)) return false
  const steps = stepsOf(b, l.g, rolesHere(l.g)), i = longHere(l.doc).i, s = steps[i]
  return i < readable(steps, openCount(l.g, now, clocked()), l.g.phase) && !(s?.k === 'wait' && l.g.voted.length < l.g.players.length)
}

// ---- 開始、收起來 ----
export interface LongStart { id: LongId; own?: string; /** 四個角色各給誰，空的是程式演 */ cast: string[]; days: number; start: string }
export async function startLong(o: LongStart) {
  if (!guard()) return
  const n = longList.value.length ? Number(longList.value[0].doc.slice(5)) + 1 : 1
  if (n > MAX_LONG) throw new Error(`一趟最多玩 ${MAX_LONG} 本`)
  const players = o.cast.filter(Boolean), names = Object.fromEntries(secretPeople.value.filter(p => players.includes(p.uid)).map(p => [p.uid, p.name]))
  const g: LongGame = {
    v: 1, id: o.id, ...(o.own ? { own: o.own } : {}), by: onePhone.value ? players[0] : secret.uid, players, names, cast: o.cast, days: o.days, start: o.start,
    city: cityName(useTripStore().settings.destination?.city), open: 0, said: {}, chk: {}, voted: [], phase: 'play',
  }
  await loadBook(g)
  const doc = `_long${n}`
  // 試玩離開再回來，編號會一樣：從頭開始讀
  heres[hereKey(doc)] = { i: 0, marks: [], notes: {} }
  if (!offline.value) {
    try { await cloud((_db, fs, at) => fs.setDoc(at(doc), plain(g) as unknown as Record<string, unknown>)) } catch (e) {
      // 兩個人同時按：先到的算
      if (secret.longs[doc]) return
      throw e
    }
  }
  secret.longs[doc] = g
  save()
}
/** 不玩了。收起來就能開新的一本 */
export const quitLong = (doc: string) => patchLong(doc, { quit: true })

// ---- 玩 ----
/** 不等時間，打開下一包。大家的手機會一起打開 */
export async function openNext(doc: string, now: Date) {
  const g = secret.longs[doc], n = openCount(g, now, clocked()) + 1
  if (n <= packsOf(g.days).length) await patchLong(doc, { open: n })
}
export async function sayLong(doc: string, n: number, k: number) { if (secret.longs[doc].said[n] === undefined) await patchLong(doc, { [`said.${n}`]: k }) }
/** 程式演的角色被問到：比較常說有線索的那一句 */
export const askBot = (doc: string, b: LongPlay, n: number) => { const w = b.items[n].w; return sayLong(doc, n, w === undefined ? Number(Math.random() < .5) : Math.random() < .7 ? w : 1 - w) }
export const setLongCheck = (doc: string, n: number, k: number) => patchLong(doc, { [`chk.${n}`]: k })
export async function castLong(doc: string, uid: string, a: number[]) {
  if (!guard()) return
  if (!offline.value) await cloud((_db, fs, at) => fs.setDoc(at(doc, 'vote', uid), { v: 1, a }))
  ;(secret.longVotes[doc] ??= {})[uid] = a
  await patchLong(doc, { voted: new Add([uid]) })
}
/** 揭曉：先公布，再由這支手機算好存起來。沒作答的當作程式演 */
export async function revealLong(doc: string, b: LongPlay, now: Date) {
  if (!guard()) return
  if (secret.longs[doc].phase === 'play') await patchLong(doc, { phase: 'reveal' })
  if (!offline.value) {
    const { db } = await getFirebase(), { collection, getDocs } = await import('firebase/firestore')
    const s = await getDocs(collection(db, 'trips', secret.tripId, 'secret', doc, 'vote'))
    secret.longVotes[doc] = Object.fromEntries(s.docs.map(d => [d.id, Array.isArray(d.data().a) ? d.data().a as number[] : []]))
  }
  const g = secret.longs[doc]
  if (g.phase === 'done') return
  try {
    await patchLong(doc, { phase: 'done', end: settleLong(b, g, secret.longVotes[doc] || {}, localIsoDate(now)) })
  } catch (e) {
    // 旅伴的手機先算好了，用先到的
    if (secret.longs[doc].phase !== 'done') throw e
  }
}

/** App.vue 呼叫一次：現在這本的內容先下載好，今天頁才知道有沒有新的 */
export function startLongGame() {
  const auth = useAuthStore()
  watch(() => [longNow.value?.doc, longNow.value && keyOf(longNow.value.g), auth.user?.uid] as const, () => { if (longNow.value) void loadBook(longNow.value.g).catch(e => console.warn('[long]', e)) }, { immediate: true })
}
