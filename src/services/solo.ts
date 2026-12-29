/**
 * 「昨天的旅人」的存取。一個人玩，進度、照片和寫的信都只存在這支手機，旅伴看不到，也不用網路。
 * 玩完的郵票和海報跟著圖鑑存（見 collection.ts）。規則在 utils/solo.ts。範例行程不存。
 */
import { computed, reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { LETTERS, MAX_SWAP, MORE, canMeet, drawTask, gapKm, newDay, newLetter, newSolo, readSolo, type SoloDay, type SoloDone, type SoloGame, type SoloLetter, type SoloMail } from '../utils/solo'
import { dayIsoDate, tripPhase } from '../utils/today'
import { openIdb } from '../utils/idb'
import { voterName } from './ideaPool'
import { actual } from './actual'
import { askedToJoin, cityName, guard, readJson, secret, secretOn, secretPeople, secretToday, writeJson } from './secret'

const KEY = 'easy_trip_solo_v1:', MAIL = 'easy_trip_solo_mail_v1:'
const solo = reactive({ key: '', g: null as SoloGame | null, /** 上一趟寄來、還沒拆的信 */ mail: null as (SoloMail & { trip: string }) | null })
/** open 今天頁按了「到了」，信封跳出來；go 在信封上按了「現在做」，打開頁面就直接開始 */
export const soloBox = reactive({ open: false, go: false })
export const soloGame = computed(() => solo.g)
const me = () => useAuthStore().user?.uid || 'me', keyOf = () => `${KEY}${secret.tripId}:${secret.uid}`
const save = () => { if (secret.kind !== 'demo' && solo.g) writeJson(solo.key, solo.g) }

/** App.vue 呼叫一次 */
export function startSolo() {
  watch(() => [secret.tripId, secret.uid, secret.kind, useAuthStore().user?.uid], () => {
    const here = secret.tripId && secret.kind && secret.kind !== 'demo'
    Object.assign(solo, { key: secret.tripId ? keyOf() : '', g: here ? readSolo(readJson(keyOf(), null)) : null, mail: here ? readJson(MAIL + me(), null) : null })
    soloBox.open = false
    shots.clear()
  }, { immediate: true })
}

// ---- 今天 ----
/** 行程走到哪一天。範例行程用 secret.demoDate 往下翻 */
export const soloToday = (now: Date) => secretToday(now)?.date || ''
const over = (now: Date) => { const s = useTripStore(); return secret.kind !== 'demo' && tripPhase(s.startDate, s.days.length, now).phase === 'after' }
/** 正在玩的那一天：以前有沒猜完的先猜完 */
export function soloDay(now: Date): SoloDay | undefined {
  const g = solo.g, date = soloToday(now)
  return g?.days.find(d => !d.done) || g?.days.find(d => d.d === date)
}
export const soloMeet = (now: Date) => !!solo.g && canMeet(solo.g, soloToday(now) || (over(now) ? '9999' : ''))
/** 天黑了，可以猜 */
export const soloDark = (d: SoloDay, now: Date) => (d.l.length === LETTERS && d.l.every(l => l.star !== undefined)) || secret.kind === 'demo' || d.d < soloToday(now) || over(now) || now.getHours() >= 17
/** 旅伴一起玩不成，或今天自己走 */
export const soloAlone = computed(() => secretPeople.value.length < 2)
/** 今天頁那一條要提醒什麼 */
export function soloAct(now: Date): string {
  const g = solo.g, d = soloDay(now)
  if (!secretOn.value || askedToJoin.value || useTripStore().isArchived) return ''
  if (!g) return soloAlone.value && soloToday(now) ? '開始' : ''
  if (g.end) return ''
  if (soloMeet(now)) return '去見他'
  if (!d) return soloToday(now) ? '新的一天' : ''
  if (d.l.some(l => l.star === undefined)) return '有信'
  return !d.done && soloDark(d, now) ? '猜猜他是誰' : ''
}

// ---- 開始 ----
export const soloName = () => secret.kind === 'demo' ? '你' : secret.kind === 'cloud' ? voterName(secret.uid) : secretPeople.value[0]?.name || '旅人'
export function startSoloGame(o: { name: string; mood: number }, now: Date) {
  if (!guard()) return
  const store = useTripStore(), start = soloToday(now), mail = solo.mail && solo.mail.trip !== secret.tripId ? solo.mail : null
  if (!start) return
  solo.g = newSolo({ name: Array.from(o.name.trim() || soloName()).slice(0, 12).join(''), mood: o.mood, city: cityName(store.settings.destination?.city), start, last: dayIsoDate(store.startDate, store.days.length - 1) })
  if (mail) solo.g.mail = { t: mail.t, from: mail.from, d: mail.d }
  shots.clear()
  save()
}
/** 拆開上一趟寫給自己的信 */
export function openMail(now: Date) {
  if (!solo.g?.mail || solo.g.mailed) return
  solo.g.mailed = soloToday(now)
  localStorage.removeItem(MAIL + me())
  solo.mail = null
  save()
}
/** 改了什麼就存 */
export function touchSolo(f: (g: SoloGame) => void) { if (solo.g) { f(solo.g); save() } }
export function quitSolo() {
  if (!guard()) return
  void dropShots(solo.key)
  localStorage.removeItem(solo.key)
  solo.g = null
}

// ---- 收信 ----
/** 有沒有方向感應。真的有沒有值，玩的時候才知道；發現沒有，這次就不再抽到 */
let noSensor = false
const hasSensor = () => !noSensor && 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches
const hour = (now: Date) => secret.kind === 'demo' ? 10 : now.getHours()
function prevOf(d: SoloDay, i: number): SoloLetter | undefined { return d.l.slice(0, i).reverse().find(l => l.la !== undefined) }
/** 這封信的上一站，離得夠遠才算 */
export function gapOf(d: SoloDay, i: number) {
  const a = d.l[i], b = prevOf(d, i)
  if (a?.la === undefined || b?.la === undefined) return null
  const to = { la: b.la, ln: b.ln! }, from = { la: a.la, ln: a.ln! }, km = gapKm(from, to)
  return km >= .3 && km <= 100 ? { from, to, km, at: b.at || '上一站' } : null
}
export interface SoloStop { id?: string; title: string; lat?: number; lng?: number }
/** 到了一個地方，收下一封。回傳第幾封，沒有就是 -1 */
export function nextLetter(now: Date, stop?: SoloStop): number {
  const g = solo.g, date = soloToday(now)
  if (!g || g.end || !date || !guard()) return -1
  if (!g.days.length || (g.days.every(d => d.done) && !g.days.some(d => d.d === date))) { if (soloMeet(now)) return -1; g.days.push(newDay(g, date)) }
  const d = g.days.find(x => x.d === date)
  if (!d || d.done || d.l.length >= LETTERS || (stop?.id && d.l.some(l => l.ev === stop.id))) return -1
  // 上一封還沒做，先不送新的
  if (d.l.some(l => l.star === undefined)) return -1
  const i = d.l.length, at = stop ? { at: stop.title, ...(stop.id ? { ev: stop.id } : {}), ...(typeof stop.lat === 'number' && typeof stop.lng === 'number' ? { la: stop.lat, ln: stop.lng } : {}) } : {}
  d.l.push({ ...newLetter(g, 'color'), ...at })
  deal(g, d, i, now)
  save()
  return i
}
/** 在頁面上自己按收信時，算是哪一站：今天最後按「到了」的那一站。範例行程照順序 */
export function stopHere(now: Date): SoloStop | undefined {
  const at = secretToday(now), d = soloDay(now), all = at ? [...useTripStore().days[at.index]?.events || []].filter(e => e.id && !d?.l.some(l => l.ev === e.id)).sort((a, b) => a.time.localeCompare(b.time)) : []
  const e = secret.kind === 'demo' ? all[0] : all.filter(x => actual.stops[x.id!]?.s === 'visited').pop()
  return e && { id: e.id, title: e.title, lat: e.lat, lng: e.lng }
}
function deal(g: SoloGame, d: SoloDay, i: number, now: Date) {
  const l = d.l[i], had = { ...d, l: d.l.filter((_, k) => k !== i) }, not = i < d.l.length && l.seen ? [l.k] : []
  const k = drawTask(g, had, { hour: hour(now), gap: !!gapOf(d, i), sensor: hasSensor() }, not), more = newLetter({ ...g, days: g.days.map(x => x === d ? had : x) }, k)
  d.l[i] = { ...l, ...more, o: l.seen ? l.o : more.o }
  delete d.l[i].r
}
/** 換一個。手機沒有感應時不算次數 */
export function swapTask(i: number, now: Date, free = false) {
  const g = solo.g, d = soloDay(now)
  if (!g || !d || (!free && d.swap >= MAX_SWAP)) return
  d.l[i].seen = true
  if (d.l[i].k === 'shoot') d.nofilm = true
  if (free) noSensor = true
  deal(g, d, i, now)
  if (!free) d.swap++
  save()
}
export function finishTask(i: number, now: Date, star: number, r?: SoloDone) {
  const d = soloDay(now)
  if (!d?.l[i]) return
  Object.assign(d.l[i], { star, seen: true, ...(r ? { r } : {}) })
  save()
}
/** 再補拍一張：照片先存好，再記下來 */
export async function moreFilm(date: string, n: number, r: SoloDone, pic: string) {
  const d = solo.g?.days.find(x => x.d === date)
  if (!d) return
  const i = d.more?.length || 0
  await putShot(date, MORE + i, pic)
  d.more = [...d.more || [], { o: 0, k: 'shoot', n, star: 0, seen: true, r }]
  save()
}
/** 天黑了：還沒收到的信一起收下，沒做的算跳過 */
export function allLetters(now: Date) {
  const g = solo.g, d = soloDay(now)
  if (!g || !d) return
  while (d.l.length < LETTERS) d.l.push({ ...newLetter(g, 'color') })
  d.l.forEach(l => { l.star ??= 0; l.seen = true })
  save()
}
/** 按下「就是他」 */
export function guessSolo(now: Date) {
  const d = soloDay(now)
  if (!d || d.done) return
  d.q.forEach(q => { q.won = !q.x.includes(q.a) })
  d.done = true
  save()
}
/** 見到面，寫一封信給下一次的自己 */
export function meetSolo(text: string, now: Date) {
  const g = solo.g
  if (!g || g.end) return
  g.bye = text.trim().slice(0, 200)
  g.end = soloToday(now) || g.last
  save()
  if (secret.kind !== 'demo' && g.bye) {
    const m = { trip: secret.tripId, t: g.bye, from: g.city, d: g.end }
    writeJson(MAIL + me(), m)
    solo.mail = m
  }
}
/** 今天頁按「到了」 */
export function soloArrived(stop: SoloStop, date: string, now: Date) {
  if (!secretOn.value || askedToJoin.value || !solo.g || solo.g.end || date !== soloToday(now)) return
  if (nextLetter(now, stop) >= 0) soloBox.open = true
}

// ---- 照片：放 IndexedDB，localStorage 放不下 ----
const db = openIdb('easy-trip-solo', 1, d => { if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics') })
/** 這次打開看過的，和範例行程的 */
const shots = reactive(new Map<string, string>())
const shotKey = (d: string, i: number) => `${solo.key}|${d}|${i}`
export async function putShot(d: string, i: number, url: string) {
  const k = shotKey(d, i)
  shots.set(k, url)
  if (secret.kind !== 'demo') await db.write('pics', s => { s('pics').put(url, k) }).catch(e => console.warn('[solo] 照片存不下', e))
}
export async function getShot(d: string, i: number): Promise<string> {
  const k = shotKey(d, i)
  if (!shots.has(k) && secret.kind !== 'demo') { const v = await db.read<string | undefined>('pics', s => s.get(k)).catch(() => undefined); if (v) shots.set(k, v) }
  return shots.get(k) || ''
}
const dropShots = (prefix: string) => db.write('pics', s => { s('pics').delete(IDBKeyRange.bound(`${prefix}|`, `${prefix}|\uffff`)) }).catch(() => undefined)
/** 刪除行程時一起刪 */
export function deleteSoloHere(tripId: string) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith(`${KEY}${tripId}:`)) { localStorage.removeItem(k); if (typeof indexedDB !== 'undefined') void dropShots(k) }
  }
}
