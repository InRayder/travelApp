/**
 * 受邀的人不想登入：從邀請連結拿一份離線版，存在自己的手機，之後不會和原本那趟同步（api/offline.js）。
 *
 * 離線版在行程索引記著是哪個邀請來的（TripMeta.offline）。之後登入：
 * - 邀請還能用：問要不要加入原本那趟。說不要，離線版就是自己的一趟，不再問
 * - 加入後：離線版沒動過就收掉，動過就問要不要留。內容不會自動併進大家的行程
 */
import { reactive } from 'vue'
import { useTripStore } from '../stores/trip'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import { hashString } from '../stores/tripCore/cloudDocs'
import type { ChecklistCategory, Event, Guide, TripMeta } from '../stores/types'
import type { TripCopy, CopySource } from '../utils/copyTrip'
import { isUntouched, PRE_TRIP } from '../utils/preTrip'
import { cleanTrip } from '../utils/sharedTrip'
import { localIsoDate } from '../utils/today'
import { deleteTrip } from './cloudSync'
import { pendingInvite } from './inviteLink'
import { hasLocalJournal } from './journal'
import { fetchInvite, inviteState } from './members'
import { hasTickets } from './tickets'

export interface OfflineOffer { tripId: string; title: string; by: string }

async function ask(code: string, only: '' | 'peek' | 'version') {
    let res: Response
    try { res = await fetch(`/api/offline?code=${encodeURIComponent(code)}${only ? `&${only}=1` : ''}`, { cache: 'no-store' }) } catch { throw new Error('連不上網路，連上後再試一次') }
    const body = await res.json().catch(() => null)
    if (!res.ok || !body) throw new Error(body?.message || '現在拿不到，請再試一次')
    return body as OfflineOffer & { trip?: unknown; version?: string }
}
/** 這個邀請能不能不登入就拿；不能、連不上都是 null */
export async function offlineOffer(code: string): Promise<OfflineOffer | null> {
    try { return await ask(code, 'peek') } catch { return null }
}

/** 日期照原本的，跟「複製行程」不一樣 */
function toCopy(t: CopySource): TripCopy {
    const id = (e: Event): Event => ({ ...e, id: crypto.randomUUID() })
    return { ...t, startDate: t.startDate || localIsoDate(new Date()), days: t.days.map(d => d.events.map(id)), backups: t.backups.map(id), checklists: [] }
}

/** App 打開就會自己補的：行前準備的內建項目、攻略封面圖 */
const listsOf = (lists: ChecklistCategory[] = []) => lists.map(c => c.id === PRE_TRIP ? { ...c, items: c.items.filter(i => !isUntouched(i)) } : c).filter(c => c.id !== PRE_TRIP || c.items.length)
const guidesOf = (guides: Record<string, Guide> = {}) => Object.entries(guides).map(([k, { thumbnail_url: _u, thumbnail_credit: _c, thumbnail_page: _p, ...g }]) => [k, g])
/** 行程內容的指紋：拿來看離線版有沒有改過 */
function printOf(id: string): string {
    try {
        const t = JSON.parse(localStorage.getItem(getTripStorageKey(id)) || '{}')
        return hashString(JSON.stringify([t.title, t.startDate, t.days, t.backups, t.expenses, t.passes, guidesOf(t.attractionGuides), listsOf(t.checklists), t.travelers, t.travelerNames]))
    } catch { return '' }
}

/** 這個邀請的離線版，有兩份時給最新拿的 */
export const offlineOf = (code: string) => useTripListStore().trips.filter(t => t.offline?.code === code).sort((a, b) => b.offline!.at.localeCompare(a.offline!.at))[0]
/** 「12/30 02:40 拿的」 */
export function takenAt(t: TripMeta): string {
    const d = new Date(t.offline?.at || '')
    return isNaN(+d) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 拿的`
}

export async function takeOffline(code: string): Promise<string> {
    const got = await ask(code, ''), src = cleanTrip(got.trip)
    if (!src) throw new Error('這趟還沒有內容，請對方排好再給你')
    const list = useTripListStore(), store = useTripStore(), old = list.trips.filter(t => t.offline?.code === code)
    const kept = []
    for (const t of old) if (await touched(t)) kept.push(t)
    const now = new Date(), title = kept.length ? `${src.title}（${now.getMonth() + 1}/${now.getDate()} 拿的）` : src.title
    const id = list.createTrip(title)
    store.initBlankTrip(id, title)
    // 少了幣別，行程頁會整頁空白：缺的用預設的補
    store.applyCopiedTrip({ ...toCopy(src), currencies: { ...store.currencies, ...src.currencies } })
    // 重新載入一次，存的就是打開後的樣子，之後比對才準
    store.loadData(id)
    store.saveData()
    const version = got.version || ''
    list.setOffline(id, { code, tripId: got.tripId, print: printOf(id), at: now.toISOString(), version })
    // 留著的舊版不用再提醒這一版
    for (const t of kept) list.setOffline(t.id, { ...t.offline!, seen: version })
    for (const t of old) if (!kept.includes(t)) await deleteTrip(t.id)
    return id
}

/** 雲端改過、還沒提醒過的離線版 */
export const newer = reactive({ id: '', title: '', version: '' })
const checked = new Map<string, number>()
const AGAIN_MS = 30 * 60_000
/** 打開離線版時跟雲端比對，30 分鐘內不重複問。沒網路、邀請過期就比不了，先不說 */
export async function checkNewer(id: string) {
    const from = useTripListStore().trips.find(t => t.id === id)?.offline
    if (!from || Date.now() - (checked.get(id) || 0) < AGAIN_MS) return
    checked.set(id, Date.now())
    try {
        const { version, title } = await ask(from.code, 'version')
        if (version && version !== from.version && version !== from.seen && useTripListStore().activeTripId === id) Object.assign(newer, { id, title, version })
    } catch { checked.delete(id) }
}
/** 先不用：這一版不再提醒，之後又改了才會再說 */
export function skipNewer() {
    const list = useTripListStore(), from = list.trips.find(t => t.id === newer.id)?.offline
    if (from) list.setOffline(newer.id, { ...from, seen: newer.version })
    newer.id = ''
}
/** 自己按「拿最新的」。已經是最新的就回傳 false */
export async function refreshOffline(id: string): Promise<boolean> {
    const from = useTripListStore().trips.find(t => t.id === id)?.offline
    if (!from) return false
    if ((await ask(from.code, 'version')).version === from.version) return false
    await takeOffline(from.code)
    return true
}

/** 看過就會自己產生的東西，不算動過 */
const AUTO = /^easy_trip_(data_v7|example_v1|collection|landmarks|journal_seen|secret_seen|menu)/
/** 離線版有沒有動過：行程內容，或存在別處的日記、到了、手札、票券… 分不出來就當作動過，不會誤刪 */
export async function touched(t: TripMeta): Promise<boolean> {
    if (!t.offline || printOf(t.id) !== t.offline.print) return true
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!
        if (key.includes(t.id) && !AUTO.test(key) && !['{}', '[]', 'null', ''].includes(localStorage.getItem(key) || '')) return true
    }
    try { return await hasLocalJournal(t.id) || await hasTickets(t.id) } catch { return true }
}

/** 不再問這份離線版要不要加入，之後就是自己的一趟 */
export function settleOffline(code: string) {
    const list = useTripListStore()
    for (const t of list.trips.filter(x => x.offline?.code === code)) list.setOffline(t.id, null)
}

/** 登入後呼叫：手上有離線版、邀請還能用，就打開加入視窗。不能用了的變成自己的一趟 */
export async function offerOriginal() {
    if (pendingInvite.code) return
    for (const code of new Set(useTripListStore().trips.flatMap(t => t.offline && !t.cloud ? t.offline.code : []))) {
        try {
            const inv = await fetchInvite(code)
            if (inv && inviteState(inv) === 'ok') { pendingInvite.code = code; return }
            settleOffline(code)
        } catch (e) { console.warn('[offline] 還問不到邀請能不能用，下次再試', e) }
    }
}

/** 加入後，還留著的離線版（改過的），等他選要不要留 */
export const leftover = reactive({ ids: [] as string[], tripId: '', title: '' })
/** 加入原本那趟之後呼叫：沒動過的離線版收掉。回傳有沒有要問的 */
export async function tidyOffline(tripId: string): Promise<boolean> {
    const list = useTripListStore(), mine = list.trips.filter(t => !t.cloud && t.offline?.tripId === tripId), keep: TripMeta[] = []
    for (const t of mine) {
        if (await touched(t)) keep.push(t)
        else await deleteTrip(t.id)
    }
    Object.assign(leftover, { ids: keep.map(t => t.id), tripId, title: keep[0]?.title || '' })
    return !!keep.length
}
export async function resolveLeftover(keep: boolean) {
    const list = useTripListStore(), ids = leftover.ids
    leftover.ids = []
    for (const id of ids) {
        if (keep) list.setOffline(id, null)
        else await deleteTrip(id)
    }
}
