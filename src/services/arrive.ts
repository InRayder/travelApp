/**
 * 到新地方拍一下：第一次到一座城市，拍張照就播抵達動畫。
 * 照片只存在這台裝置的 IndexedDB，寫當天的日記時自動帶進去；存了日記旅伴才看得到。
 */
import { reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import type { Event } from '../stores/types'
import { isQuotaError, openIdb } from '../utils/idb'
import { firstTime, hourOf, noteLine, regionLine, townId } from '../utils/arrive'
import { countsAsPlace, shortName } from '../utils/collection'
import { localIsoDate } from '../utils/today'
import { asWx, weatherTown, type Town } from '../utils/weatherTown'
import type { Wx } from '../city3d/stage'
import { setStop } from './actual'
import { collection } from './collection'
import { canSee } from './tickets'
import { fetchDayWeather } from './weather'

/** 一張抵達的照片；圖另外放，列清單時不用全部讀進來 */
export interface Shot {
    id: string
    tripId: string
    /** 哪個帳號拍的；沒登入時沒有這欄 */
    uid?: string
    /** 圖鑑的貼紙 id */
    town: string
    name: string
    date: string
    time: string
    at: string
    /** 第一次到的完整版，圖鑑重播用 */
    full: boolean
    hour: number
    wx: Wx
    /** 已經放進日記，或存日記時拿掉了 */
    diary?: boolean
}

/** 要不要拍的小視窗 */
export interface Ask {
    town: Town
    /** 站名，空的是不在行程裡的地方 */
    stop: string
    eventId?: string
    /** 完整版；不是就只浮出站名 */
    full: boolean
    /** 第一次到這座城市 */
    fresh: boolean
    /** 這趟是範例或預覽，不會存 */
    demo: boolean
    date: string
    time: string
    /** 剛按「到了」：上面寫幾點到 */
    arrived?: string
    undo?: () => void
    at?: { lat: number; lng: number }
    /** 行程上沒有的城市：拍了就幫他記一筆「臨時多去」，才拿得到貼紙 */
    extra?: boolean
}
/** 正在播的動畫 */
export interface Show {
    town: Town
    title: string
    region: string
    note: string
    full: boolean
    ar: boolean
    /** data URL，沒有就用天空的顏色 */
    photo: string
    hour: number
    wx: Wx
    date: string
    time: string
    replay: boolean
    demo: boolean
    ask?: Ask
}
/** 今天還沒拍的城市 */
interface Late { tripId: string; date: string; town: Town; stop: string; eventId?: string; fresh: boolean }

const KEY = 'easy_trip_arrive_v1'
interface Kept { late: Late | null; /** 問過的城市：行程 id|城市 */ asked: string[] }
function readKept(): Kept {
    try {
        const r = JSON.parse(localStorage.getItem(KEY) || 'null')
        return { late: r?.late?.town?.name ? r.late : null, asked: Array.isArray(r?.asked) ? r.asked : [] }
    } catch { return { late: null, asked: [] } }
}
export const arrive = reactive({ uid: '', ask: null as Ask | null, show: null as Show | null, shots: [] as Shot[], ...readKept() })
function keep() {
    arrive.asked = arrive.asked.slice(-200)
    try { localStorage.setItem(KEY, JSON.stringify({ late: arrive.late, asked: arrive.asked })) } catch { /* 存不下就只記到關掉為止 */ }
}

const SHOTS = 'shots', PHOTOS = 'photos'
const db = openIdb('easy_trip_arrive', 1, d => { d.createObjectStore(SHOTS, { keyPath: 'id' }); d.createObjectStore(PHOTOS) })
const rows = () => db.read(SHOTS, s => s.getAll() as IDBRequest<Shot[]>)
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** App.vue 呼叫一次：登入或登出時重新讀 */
export function startArrive() {
    const auth = useAuthStore()
    watch(() => auth.user?.uid || '', async uid => {
        Object.assign(arrive, { uid, shots: [] })
        try {
            // 短版的照片只給日記用，一個月後清掉
            const old = new Date(Date.now() - 30 * 864e5).toISOString(), all = await rows()
            await drop(all.filter(s => !s.full && s.at < old))
            if (arrive.uid === uid) arrive.shots = all.filter(s => canSee(s, uid) && (s.full || s.at >= old)).sort((a, b) => a.at.localeCompare(b.at))
        } catch (e) { console.warn('[arrive] 照片讀不到', e) }
    }, { immediate: true })
}
async function drop(list: Shot[]) {
    if (!list.length) return
    await db.write([SHOTS, PHOTOS], s => list.forEach(x => { s(SHOTS).delete(x.id); s(PHOTOS).delete(x.id) }))
    const gone = new Set(list.map(x => x.id))
    arrive.shots = arrive.shots.filter(x => !gone.has(x.id))
}
export const photoOf = (s: Shot) => db.read(PHOTOS, x => x.get(s.id) as IDBRequest<string | undefined>).then(p => p || '').catch(() => '')
/** 圖鑑重播用的那一張：最新的 */
export const shotOf = (town: string) => arrive.shots.filter(s => s.full && s.town === town).pop()

/** 從這趟的紀錄和圖鑑，看這座城市要不要問 */
function stateOf(town: Town, date: string, tripId: string, demo: boolean) {
    const id = townId(town), card = [...collection.value.cities, ...collection.value.regions].find(c => c.id === id)
    const kind = demo ? 'new' : firstTime(card ? [...card.places, card.sticker] : [], date, tripId)
    const shot = !demo && arrive.shots.some(s => s.full && s.town === id)
    return { id, kind: shot ? 'old' as const : kind }
}

export interface Arrival {
    event: Event
    date: string
    time: string
    /** 「11:52 到，跟計畫一樣準」 */
    text: string
    demo: boolean
    /** 今天已經記過的其他站（範例用：同一座城市只問一次） */
    before?: Event[]
    undo?: () => void
    /** 還算數嗎：問之前可能已經按了復原 */
    still?: () => boolean
}
/** 按了「到了」：第一次到這座城市就問要不要拍 */
export async function askArrival(a: Arrival): Promise<void> {
    const e = a.event, tripId = useTripStore().id
    if (e.lat == null || e.lng == null || !countsAsPlace(e)) return
    const town = await weatherTown({ lat: e.lat, lng: e.lng })
    if (!town.label) return
    const { id, kind } = stateOf(town, a.date, tripId, a.demo), key = `${tripId}|${id}`
    if (kind === 'old') return
    if (a.demo) {
        for (const b of a.before || []) if (b.lat != null && b.lng != null && countsAsPlace(b) && townId(await weatherTown({ lat: b.lat, lng: b.lng })) === id) return
    } else if (arrive.asked.includes(key) && arrive.late?.eventId !== e.id) return
    if (arrive.ask || arrive.show || useTripStore().id !== tripId || a.still?.() === false) return
    const fresh = kind === 'new'
    if (!a.demo) {
        arrive.late = { tripId, date: a.date, town, stop: shortName(e.title), eventId: e.id, fresh }
        arrive.asked = [...arrive.asked.filter(k => k !== key), key]
        keep()
    }
    arrive.ask = { town, stop: shortName(e.title), eventId: e.id, full: true, fresh, demo: a.demo, date: a.date, time: a.time, arrived: a.text, undo: a.undo, at: { lat: e.lat, lng: e.lng } }
}
/** 自己按「拍一下」：這一站拍過完整版就播短的 */
export async function askStop(e: Event, date: string, time: string, demo: boolean): Promise<void> {
    const at = e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null
    const town = at ? await weatherTown(at) : null
    const kind = town?.label && countsAsPlace(e) ? stateOf(town, date, useTripStore().id, demo).kind : 'old'
    arrive.ask = { town: town || { name: '', label: '', base: '', country: '' }, stop: shortName(e.title), eventId: e.id, full: kind !== 'old', fresh: kind === 'new', demo, date, time, ...(at ? { at } : {}) }
}
/** 不在行程裡的地方：看現在在哪座城市。找不到是哪裡回傳 false */
export async function askHere(at: { lat: number; lng: number }, date: string, time: string, demo: boolean): Promise<boolean> {
    const town = await weatherTown(at)
    if (!town.label) return false
    const { kind } = stateOf(town, date, useTripStore().id, demo), full = kind !== 'old'
    arrive.ask = { town, stop: '', full, fresh: kind === 'new', demo, date, time, at, extra: full }
    return true
}
/** 今天頁的「還沒拍」 */
export function askLate(time: string) {
    const l = arrive.late
    if (l) arrive.ask = { town: l.town, stop: l.stop, eventId: l.eventId, full: true, fresh: l.fresh, demo: false, date: l.date, time }
}
export function dropLate() { arrive.late = null; keep() }

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** 那裡現在的天氣，模型跟著下雨下雪。網路慢就當晴天，不讓人等 */
async function weatherNow(at?: { lat: number; lng: number }): Promise<Wx> {
    if (!at) return '晴'
    const now = new Date()
    const w = await Promise.race([fetchDayWeather(at.lat, at.lng, localIsoDate(now)), new Promise<null>(r => setTimeout(r, 1200, null))]).catch(() => null)
    const h = w?.hours.reduce((a, b) => Math.abs(b.hour - now.getHours()) < Math.abs(a.hour - now.getHours()) ? b : a, w.hours[0])
    return w ? asWx(h?.label || w.label) : '晴'
}
/** 要播的內容。photo 空的是鏡頭 AR，等按下快門才有 */
export async function showFor(ask: Ask, photo: string, lum: number | null): Promise<Show> {
    const now = new Date(), wx = ask.full ? await weatherNow(ask.at) : '晴'
    return {
        town: ask.town, full: ask.full, ar: false, photo, wx, hour: hourOf(lum, now.getHours()), date: ask.date, time: ask.time || hm(now), replay: false, demo: ask.demo, ask,
        title: ask.full ? ask.town.label : ask.stop || ask.town.label,
        region: ask.full ? regionLine(ask.town) : ask.stop ? ask.town.label : regionLine(ask.town),
        note: ask.full ? noteLine(ask.town, ask.stop) : '',
    }
}
/** 拍好了：照片存起來，行程上沒有的城市順便記一筆 */
export async function saveShot(s: Show): Promise<void> {
    const ask = s.ask
    if (!ask || ask.demo || !s.photo) return
    const trip = useTripStore(), town = townId(s.town)
    if (arrive.late && (arrive.late.eventId === ask.eventId || townId(arrive.late.town) === town)) dropLate()
    if (ask.extra && ask.at) setStop(`x_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, { s: 'visited', by: 'checkin', d: s.date, a: s.time, t: s.town.label, x: true, la: Math.round(ask.at.lat * 100) / 100, ln: Math.round(ask.at.lng * 100) / 100 })
    const shot: Shot = { id: crypto.randomUUID(), tripId: trip.id, town, name: s.title, date: s.date, time: s.time, at: new Date().toISOString(), full: s.full, hour: s.hour, wx: s.wx, ...(arrive.uid ? { uid: arrive.uid } : {}) }
    try {
        await db.write([SHOTS, PHOTOS], x => { x(SHOTS).put(plain(shot)); x(PHOTOS).put(s.photo, shot.id) })
        arrive.shots = [...arrive.shots, shot]
    } catch (e) {
        console.warn('[arrive] 照片沒有存起來', e)
        useNotificationStore().add(isQuotaError(e) ? '這台裝置的空間不夠，照片沒有留下來' : '照片沒有留下來。用無痕視窗的話，換成一般視窗再試', 'error', 6000)
    }
}
/** 圖鑑的重播 */
export async function replay(town: Town): Promise<void> {
    const s = shotOf(townId(town)), photo = s ? await photoOf(s) : ''
    arrive.show = { town, title: town.label, region: regionLine(town), note: noteLine(town), full: true, ar: false, photo, hour: s?.hour ?? 12, wx: s?.wx ?? '晴', date: s?.date || '', time: s?.time || '', replay: true, demo: false }
}
export const deleteShot = (town: string) => drop(arrive.shots.filter(s => s.full && s.town === town))

/** 這天拍了、還沒放進日記的 */
export const diaryShots = (tripId: string, date: string) => arrive.shots.filter(s => s.tripId === tripId && s.date === date && !s.diary)
/** 日記存好了：不再帶進去。短版的用完就刪，完整版留給圖鑑重播 */
export async function doneDiary(list: Shot[]): Promise<void> {
    const full = list.filter(s => s.full)
    full.forEach(s => { s.diary = true })
    if (full.length) await db.write(SHOTS, x => full.forEach(s => { x(SHOTS).put(plain(s)) }))
    await drop(list.filter(s => !s.full))
}

/** 本機行程上傳後 id 會換，照片跟著走 */
export async function moveShots(from: string, to: string, uid: string): Promise<void> {
    const mine = (await rows()).filter(s => s.tripId === from).map(({ uid: _old, ...s }): Shot => ({ ...s, tripId: to, ...(uid ? { uid } : {}) }))
    if (mine.length) await db.write(SHOTS, x => mine.forEach(s => { x(SHOTS).put(s) }))
    arrive.shots = arrive.shots.map(s => mine.find(m => m.id === s.id) || s)
}
/** 刪掉行程：等著放日記的短版刪掉；圖鑑的留著，跟貼紙一樣 */
export const dropTripShots = async (tripId: string) => drop((await rows()).filter(s => s.tripId === tripId && !s.full))
/** 刪除帳號時：刪掉這個帳號拍的 */
export const deleteMyShots = async (uid: string) => drop((await rows()).filter(s => s.uid === uid))
