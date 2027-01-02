/**
 * 雲端行程同步（Firestore）。
 *
 * - 作用中的雲端行程：監聽 trips/{id} 與各子集合，別台裝置的變更即時套用。
 * - 本機存檔（tripStore.saveData）後稍等一下，把有變的文件寫回雲端。
 * - 離線時 Firestore 會把寫入排隊，連上網路後自動送出；畫面一律以本機資料為準。
 * - 衝突：本機改過、還沒上傳的文件保留本機版，其他用雲端版。兩人都改過同一份文件（例如同一天的行程）時，
 *   逐格合起來，同一格兩邊都改才用後送出的，並提醒（utils/tripMerge.ts）。
 * - 除了新增的記帳，寫入前都會先確認雲端還是上次看到的樣子；變了就先合再送。所以沒網路時改的留在這台，連上才送。
 * - 記帳例外：修改和刪除會先比對雲端版本，逐格合起來；同一格兩邊都改，先留雲端的，讓使用者選（expenseClash.ts）。
 *
 * 「上次確認的雲端版本」指紋存在 localStorage，關掉 App 再開也能分辨哪些是離線時改的。
 */
import { reactive } from 'vue'
import type { Firestore, DocumentData } from 'firebase/firestore'
import { getFirebase } from './firebase'
import { useTripStore } from '../stores/trip'
import { useTripListStore, getTripStorageKey } from '../stores/tripList'
import { saveHooks } from '../stores/tripCore/saveHooks'
import {
    SUBCOLLECTIONS, TRIP_DOC, contentOf, diffDocs, hashAll, hashDoc, mergeTrip, metaOf, ordersOf, reconcile, splitTrip,
    type CloudDoc, type CloudDocs, type TripSnapshot
} from '../stores/tripCore/cloudDocs'
import { normalizeSavedTrip } from '../stores/tripCore/migrations'
import { stripAiSettings } from '../stores/tripCore/deviceAi'
import type { TripMeta, PaymentAccount } from '../stores/types'
import { toAccountList } from '../utils/payment'
import { mergeExpense } from '../utils/expenseMerge'
import { mergeOne, mergePlan, slim, type TripClash } from '../utils/tripMerge'
import { tellMerged, whereOf } from './tripClash'
import { CLASH_KEY_PREFIX, addClash, loadClashes } from './expenseClash'
import { ownerSelfId, resolveTravelerId, travelerList } from '../utils/travelers'
import { useNotificationStore } from '../stores/notification'
import { backupJournals, deleteJournal, deleteJournalCloud, journalId, moveJournal, pullJournal } from './journal'
import { dropTripShots, moveShots } from './arrive'
import { deleteActual, moveActual } from './actual'
import { deleteRefunds, moveRefunds } from './refunds'
import { deleteMyLists, readMyLists } from './myLists'
import { flattenLists, joinLists, type MyLists } from '../utils/listSplit'
import { deleteTickets, moveTickets } from './tickets'
import { moveFacts } from './collection'
import { dropTripPages, moveTripPages } from './bookPages'

export type SyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'offline' | 'error'

export const syncState = reactive({
    status: 'idle' as SyncStatus,
    tripId: null as string | null,
    lastSyncedAt: null as string | null,
    error: '' as string,
    /** 雲端行程已被刪除或自己已被移出時為 true */
    lost: false,
    /** 這台裝置第一次打開這個雲端行程，內容還沒拿到（這時改的東西會被雲端蓋掉） */
    firstLoad: false,
    /** 作用中雲端行程的成員（給「設定 → 成員」顯示） */
    members: [] as MemberInfo[],
    ownerId: '' as string,
    /** 結算鎖定後才要送出、所以留在這台裝置的記帳筆數 */
    heldExpenses: 0
})

export interface MemberInfo {
    uid: string
    name: string
    photoURL: string
    role: 'owner' | 'member'
    canEdit: boolean
    canExpense: boolean
    joinedAt: string
    /** 這個帳號在行程裡是哪一位旅伴（旅伴 ID；舊資料記名字的會對應回 ID） */
    traveler: string
    /** 這個帳號自己設定的收款帳號（設定 → 信用卡與收款帳號），可以有多組 */
    payments?: PaymentAccount[]
}

export function membersOf(data: DocumentData | undefined): MemberInfo[] {
    if (!data) return []
    const ids: string[] = data.memberIds || []
    return ids.map(uid => {
        const m = data.members?.[uid] || {}
        const isOwner = data.ownerId === uid
        return {
            uid,
            name: m.name || '旅伴',
            photoURL: m.photoURL || '',
            role: isOwner ? 'owner' : 'member',
            canEdit: isOwner || m.canEdit === true,
            canExpense: isOwner || m.canExpense === true,
            joinedAt: m.joinedAt || '',
            traveler: typeof m.travelerId === 'string' && m.travelerId ? m.travelerId
                : typeof m.traveler === 'string' && m.traveler ? resolveTravelerId(m.traveler, data.travelers || [], data.travelerNames) : '',
            payments: toAccountList(m.payments)
        } as MemberInfo
    }).sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.joinedAt.localeCompare(b.joinedAt)))
}

export function getCloudUser(): CloudUser | null {
    return currentUser
}

export interface CloudUser {
    uid: string
    name: string
    photoURL: string
    provider: string
}

const SYNCED_KEY_PREFIX = 'easy_trip_sync_v1:'
const ORDERS_KEY_PREFIX = 'easy_trip_orders_v1:'
const INFLIGHT_KEY_PREFIX = 'easy_trip_inflight_v1:'
const BASES_KEY_PREFIX = 'easy_trip_bases_v1:'
const DRAFTS_KEY_PREFIX = 'easy_trip_docbases_v1:'
export const BACKUP_KEY_PREFIX = 'easy_trip_backup_v1:'
const PUSH_DELAY_MS = 800
/** 連不到雲端時，隔多久再試一次 */
const RETRY_MS = 15000
const BATCH_LIMIT = 450

let currentUser: CloudUser | null = null
let session: {
    tripId: string
    unsubs: Array<() => void>
    remote: CloudDocs
    synced: Record<string, string>
    pending: Set<string>
    ready: boolean
    pushTimer: ReturnType<typeof setTimeout> | null
    applyTimer: ReturnType<typeof setTimeout> | null
    inflight: Inflight
    /** 每份文件的排序值。別人刪掉的雲端已經查不到，要靠這份才算得出一樣的指紋，不然會當成本機改過、又傳回去 */
    orders: Record<string, number>
    /** 雲端拒絕寫入時的主文件；主文件沒變之前不自動重送，免得一直失敗 */
    deniedMain: string | null
    /** 每筆記帳上次跟雲端一致時的內容：旅伴也改了同一筆時，靠它分出誰改了哪一格 */
    bases: CloudDocs
    /** 要先比對雲端版本才能存、還沒存好的記帳 */
    waiting: Set<string>
    guarding: Promise<void> | null
    /** 行程、清單、攻略、票券上次跟雲端一致時的內容（長字串換成指紋），h 是完整內容的指紋 */
    docBases: DocBases
    /** 記帳以外、還沒存好的文件 */
    unsent: Set<string>
    /** 正在存的內容；雲端先通知、存檔的回覆還沒到時，才認得出是自己剛存的 */
    sending: { docs: CloudDocs; rels: string[] } | null
    saving: Promise<void> | null
} | null = null

/**
 * 已經交給 Firestore、雲端還沒確認的文件：sent 是送出的指紋，prev 是送出前雲端可能的指紋。
 * 雲端還停在 prev 就代表沒寫進去（被拒絕、App 被關掉時快取不見），要當成本機的修改，不能當成被別人刪掉。
 */
type Inflight = Record<string, { sent: string; prev: string[] }>

type DocBases = Record<string, { h: string; d: CloudDoc }>

const loadSynced = (tripId: string): Record<string, string> | null => {
    try {
        const raw = localStorage.getItem(SYNCED_KEY_PREFIX + tripId)
        return raw ? JSON.parse(raw) : null
    } catch {
        return null
    }
}
const saveSynced = (tripId: string, synced: Record<string, string>) =>
    localStorage.setItem(SYNCED_KEY_PREFIX + tripId, JSON.stringify(synced))

const loadInflight = (tripId: string): Inflight => {
    try { return JSON.parse(localStorage.getItem(INFLIGHT_KEY_PREFIX + tripId) || '{}') || {} } catch { return {} }
}
const saveInflight = (s: { tripId: string; inflight: Inflight }) => {
    if (Object.keys(s.inflight).length) localStorage.setItem(INFLIGHT_KEY_PREFIX + s.tripId, JSON.stringify(s.inflight))
    else localStorage.removeItem(INFLIGHT_KEY_PREFIX + s.tripId)
}
const loadOrders = (tripId: string): Record<string, number> => {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY_PREFIX + tripId) || '{}') || {} } catch { return {} }
}
const saveOrders = (s: { tripId: string; orders: Record<string, number> }, docs: CloudDocs) => {
    s.orders = ordersOf(docs)
    localStorage.setItem(ORDERS_KEY_PREFIX + s.tripId, JSON.stringify(s.orders))
}
const isExpense = (rel: string) => rel.startsWith('expenses/')
const loadBases = (tripId: string): CloudDocs => {
    try { return JSON.parse(localStorage.getItem(BASES_KEY_PREFIX + tripId) || '{}') || {} } catch { return {} }
}
const saveBases = (s: { tripId: string; bases: CloudDocs }) => {
    // 存不下就算了：少了它只會多問一次，不會蓋掉
    try { localStorage.setItem(BASES_KEY_PREFIX + s.tripId, JSON.stringify(s.bases)) } catch { localStorage.removeItem(BASES_KEY_PREFIX + s.tripId) }
}
const loadDocBases = (tripId: string): DocBases => {
    try { return JSON.parse(localStorage.getItem(DRAFTS_KEY_PREFIX + tripId) || '{}') || {} } catch { return {} }
}
const saveDocBases = (s: { tripId: string; docBases: DocBases }) => {
    // 存不下就算了：少了它只是分不出誰改的，兩邊都留
    try { localStorage.setItem(DRAFTS_KEY_PREFIX + s.tripId, JSON.stringify(s.docBases)) } catch { localStorage.removeItem(DRAFTS_KEY_PREFIX + s.tripId) }
}
const docBaseOf = (d: CloudDoc) => ({ h: hashDoc(d), d: slim(contentOf(d)) as CloudDoc })
const expensesOf = (docs: CloudDocs): CloudDocs => Object.fromEntries(Object.entries(docs).filter(([rel]) => isExpense(rel)).map(([rel, d]) => [rel, contentOf(d)!]))
/** 清掉「上次同步到哪」。這台的行程內容清掉時一定要一起清：不然再打開時，空白的行程會被當成使用者把東西都刪了，雲端跟著清空 */
export const dropSyncRecord = (tripId: string) => {
    localStorage.removeItem(BASES_KEY_PREFIX + tripId)
    localStorage.removeItem(DRAFTS_KEY_PREFIX + tripId)
    localStorage.removeItem(CLASH_KEY_PREFIX + tripId)
    localStorage.removeItem(ORDERS_KEY_PREFIX + tripId)
    localStorage.removeItem(SYNCED_KEY_PREFIX + tripId)
    localStorage.removeItem(INFLIGHT_KEY_PREFIX + tripId)
}

const fullPath = (tripId: string, rel: string) => (rel === TRIP_DOC ? `trips/${tripId}` : `trips/${tripId}/${rel}`)

function localDocs(): CloudDocs {
    const store = useTripStore()
    return splitTrip(store.toSnapshot(), { ...session?.orders, ...ordersOf(session?.remote || {}) })
}

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false

// ------------------------------------------------------------------
// 啟動／停止
// ------------------------------------------------------------------

export function setCloudUser(user: CloudUser | null) {
    currentUser = user
    if (!user) {
        stopTripSync()
        stopWatchingCloudTrips()
        cloudListState.loaded = false
        cloudListState.count = 0
        cloudListState.error = ''
    }
}

/** 切換到某個行程時呼叫：雲端行程就開始同步，本機行程就停止 */
export async function syncActiveTrip() {
    const list = useTripListStore()
    const meta = list.trips.find(t => t.id === list.activeTripId)
    if (!currentUser || !meta?.cloud) {
        stopTripSync()
        return
    }
    if (session?.tripId === meta.id) return
    await startTripSync(meta.id)
}

export function stopTripSync() {
    if (!session) return
    // 還沒送出的變更已經寫在本機快取，指紋也還是舊的；下次開啟這個行程時會被認出來並補送
    if (session.pushTimer) clearTimeout(session.pushTimer)
    if (session.applyTimer) clearTimeout(session.applyTimer)
    session.unsubs.forEach(u => u())
    session = null
    syncState.status = 'idle'
    syncState.firstLoad = false
    syncState.tripId = null
    syncState.members = []
    syncState.ownerId = ''
    syncState.heldExpenses = 0
}

async function startTripSync(tripId: string) {
    stopTripSync()
    // 這台沒有內容，就沒有「上次」可比（從回收桶還原、被移除又加回來）：一律以雲端為準
    if (localStorage.getItem(getTripStorageKey(tripId)) === null) dropSyncRecord(tripId)
    const { db } = await getFirebase()
    const { doc, collection, onSnapshot } = await import('firebase/firestore')

    session = {
        tripId, unsubs: [], remote: {}, synced: loadSynced(tripId) || {},
        pending: new Set(['trip', ...SUBCOLLECTIONS]), ready: false, pushTimer: null, applyTimer: null,
        inflight: loadInflight(tripId), orders: loadOrders(tripId), deniedMain: null,
        bases: loadBases(tripId), waiting: new Set(), guarding: null,
        docBases: loadDocBases(tripId), unsent: new Set(), sending: null, saving: null
    }
    loadClashes(tripId)
    const s = session
    const hadSynced = loadSynced(tripId) !== null
    syncState.tripId = tripId
    syncState.status = 'loading'
    syncState.firstLoad = !hadSynced
    syncState.lost = false
    syncState.error = ''

    const onError = (e: any) => {
        if (session !== s) return
        console.error('雲端同步錯誤', e)
        if (e?.code === 'permission-denied') {
            syncState.lost = true
            syncState.error = '沒有這個行程的權限，可能已被移出或行程已刪除'
        } else {
            syncState.error = e?.message || String(e)
        }
        syncState.status = 'error'
        syncState.firstLoad = false
    }

    const markLoaded = (key: string) => {
        if (!s.pending.delete(key) || s.pending.size > 0) return
        s.ready = true
        // 這台裝置第一次同步這個行程：沒有「上次確認的版本」可比，以雲端為準
        applyRemote(!hadSynced)
        syncState.firstLoad = false
    }

    s.unsubs.push(onSnapshot(doc(db, 'trips', tripId), { includeMetadataChanges: true }, snap => {
        if (session !== s) return
        // 離線而且這台沒有快取：不知道雲端長怎樣，等連上再說，不能當成行程不見了
        if (!snap.exists() && snap.metadata.fromCache) return
        if (snap.exists()) s.remote[TRIP_DOC] = snap.data() as DocumentData
        else delete s.remote[TRIP_DOC]
        syncState.members = membersOf(s.remote[TRIP_DOC])
        syncState.ownerId = s.remote[TRIP_DOC]?.ownerId || ''
        updateActivePerms(s.tripId, s.remote[TRIP_DOC])
        if (!snap.exists() && !snap.metadata.fromCache) {
            syncState.lost = true
            syncState.status = 'error'
            syncState.error = '這個行程已經不在雲端上'
        }
        updateStatusFromMetadata(snap.metadata.hasPendingWrites, snap.metadata.fromCache)
        if (!snap.metadata.hasPendingWrites && !snap.metadata.fromCache) confirmInflight(s, rel => rel === TRIP_DOC)
        markLoaded('trip')
        scheduleApply()
    }, onError))

    for (const name of SUBCOLLECTIONS) {
        s.unsubs.push(onSnapshot(collection(db, 'trips', tripId, name), { includeMetadataChanges: true }, snap => {
            if (session !== s) return
            const mine = (rel: string) => rel.startsWith(`${name}/`)
            // 同一個道理：快取是空的，但上次同步時雲端有東西，就先不要當成全被刪掉
            if (snap.metadata.fromCache && !snap.size && s.pending.has(name) && Object.keys(s.synced).some(mine)) return
            const changes = snap.docChanges()
            const first = s.pending.has(name)
            changes.forEach(ch => {
                const rel = `${name}/${ch.doc.id}`
                if (ch.type === 'removed') delete s.remote[rel]
                else s.remote[rel] = ch.doc.data()
            })
            if (!snap.metadata.hasPendingWrites && !snap.metadata.fromCache) confirmInflight(s, mine)
            if (!first && !changes.length) return
            markLoaded(name)
            scheduleApply()
        }, onError))
    }
}

/** 主文件一變（例如擁有者改了我的權限），清單上的權限也跟著更新 */
function updateActivePerms(tripId: string, data: DocumentData | undefined) {
    if (!data || !currentUser) return
    const meta = useTripListStore().trips.find(t => t.id === tripId)
    if (!meta) return
    const p = permsOf(data, currentUser.uid)
    meta.role = p.role
    meta.canEdit = p.canEdit
    meta.canExpense = p.canExpense
    meta.memberCount = (data.memberIds || []).length || 1
    meta.archivedAt = archivedAtOf(data)
}

const archivedAtOf = (data: DocumentData | undefined): string | undefined =>
    typeof data?.archivedAt === 'string' && data.archivedAt ? data.archivedAt : undefined

/** 雲端都回覆了，不用再記；沒寫進去的（還停在送出前的樣子）指紋改回雲端的，本機那份就會被認成還沒上傳 */
function confirmInflight(s: NonNullable<typeof session>, match: (rel: string) => boolean) {
    const done = Object.keys(s.inflight).filter(match)
    if (!done.length) return
    for (const rel of done) {
        if (notLanded(s, rel)) setSynced(s, rel, s.remote[rel] && hashDoc(s.remote[rel]))
        delete s.inflight[rel]
    }
    saveInflight(s)
    saveSynced(s.tripId, s.synced)
    if (syncState.status === 'syncing' || syncState.status === 'offline') updateStatusFromMetadata(false, false)
    // 剛新增就又改的：新增的那次存好了，接著存修改
    if (s.waiting.size) schedulePush()
}

function notLanded(s: NonNullable<typeof session>, rel: string): boolean {
    const f = s.inflight[rel], now = hashDoc(s.remote[rel])
    return !!f && now !== f.sent && f.prev.includes(now)
}

function setSynced(s: NonNullable<typeof session>, rel: string, hash: string | undefined) {
    if (hash) s.synced[rel] = hash
    else delete s.synced[rel]
}

const mainKey = (s: NonNullable<typeof session>) => JSON.stringify(s.remote[TRIP_DOC] ?? null)

function updateStatusFromMetadata(hasPendingWrites: boolean, fromCache: boolean) {
    if (syncState.status === 'error') return
    if (hasPendingWrites || session?.pushTimer || session?.waiting.size || session?.unsent.size || Object.keys(session?.inflight || {}).length) {
        syncState.status = isOnline() ? 'syncing' : 'offline'
    } else if (fromCache && !isOnline()) {
        syncState.status = 'offline'
    } else {
        syncState.status = 'synced'
        syncState.lastSyncedAt = new Date().toISOString()
    }
}

// ------------------------------------------------------------------
// 收到雲端變更
// ------------------------------------------------------------------

function scheduleApply() {
    if (!session?.ready) return
    if (session.applyTimer) clearTimeout(session.applyTimer)
    session.applyTimer = setTimeout(() => applyRemote(), 30)
}

/** 我改過、旅伴也改過同一筆帳：逐格合起來。known 會改成雲端現在的指紋 */
function mergeExpenses(s: NonNullable<typeof session>, local: CloudDocs, known: Record<string, string>): CloudDocs {
    const out = { ...local }
    for (const rel of Object.keys(known).filter(isExpense)) {
        const theirs = s.remote[rel], mine = local[rel]
        if (hashDoc(mine) === known[rel] || hashDoc(theirs) === known[rel]) continue
        if (!theirs) {
            if (mine) notifyRevived(mine.title)
            continue
        }
        if (mine) {
            const base = hashDoc(s.bases[rel]) === known[rel] ? s.bases[rel] : undefined
            const { doc, clash } = mergeExpense(base, mine, contentOf(theirs)!)
            out[rel] = doc
            if (clash) addClash(s.tripId, mine.id, theirs.title, clash)
        } else {
            out[rel] = contentOf(theirs)!
            notifyNotDeleted(theirs.title)
        }
        known[rel] = hashDoc(theirs)
    }
    return out
}
const notifyRevived = (title: string) => useNotificationStore().add(`旅伴刪掉了「${title}」，但你剛改過，先幫你留著。不要的話再刪一次`, 'warning', 8000)
const notifyNotDeleted = (title: string) => useNotificationStore().add(`「${title}」旅伴剛改過，所以先沒刪。看過還是要刪，再刪一次`, 'warning', 8000)

/** 記帳以外的文件，我改過、旅伴也改過：合起來。known 會改成雲端現在的指紋 */
function mergeDocs(s: NonNullable<typeof session>, local: CloudDocs, known: Record<string, string>): CloudDocs {
    const out = { ...local }, clashes: TripClash[] = [], places: string[] = [], who = new Set<string>()
    const settle = (rel: string) => { if (s.remote[rel]) known[rel] = hashDoc(s.remote[rel]); else delete known[rel] }
    // 自己剛存好的，不是別人改的
    for (const rel of s.sending?.rels || []) {
        const sent = s.sending!.docs[rel]
        if (hashDoc(s.remote[rel]) !== hashDoc(sent) || known[rel] === hashDoc(sent)) continue
        settle(rel)
        if (sent) s.docBases[rel] = docBaseOf(sent)
        else delete s.docBases[rel]
    }
    const rels = [...new Set([...Object.keys(local), ...Object.keys(s.remote), ...Object.keys(known)])].filter(rel => !isExpense(rel))
    const mineChanged = (rel: string) => hashDoc(local[rel]) !== (known[rel] || '')
    const both = rels.filter(rel => {
        if (!mineChanged(rel) || hashDoc(s.remote[rel]) === (known[rel] || '')) return false
        if (hashDoc(local[rel]) !== hashDoc(s.remote[rel])) return true
        settle(rel) // 改成一樣的
        return false
    })
    if (!both.length) return out
    const base = (rel: string) => known[rel] && s.docBases[rel]?.h === known[rel] ? s.docBases[rel].d : undefined
    const mark = (rel: string) => {
        const by = s.remote[rel]?.updatedBy
        who.add(by === currentUser?.uid ? '你的另一台裝置' : syncState.members.find(m => m.uid === by)?.name || '旅伴')
        places.push(whereOf(rel, s.remote[rel]))
    }

    const isPlan = (rel: string) => rel === TRIP_DOC || rel.startsWith('days/')
    if (both.some(isPlan)) {
        const plan = rels.filter(isPlan), pickDocs = (from: (rel: string) => CloudDoc | undefined) => Object.fromEntries(plan.flatMap(rel => { const d = from(rel); return d ? [[rel, d]] : [] })) as CloudDocs
        const merged = mergePlan(pickDocs(base), pickDocs(rel => local[rel]), pickDocs(rel => contentOf(s.remote[rel])))
        clashes.push(...merged.clashes)
        both.filter(rel => isPlan(rel) && s.remote[rel]).forEach(mark)
        for (const rel of plan) { delete out[rel]; settle(rel) }
        Object.assign(out, merged.docs)
    }
    for (const rel of both.filter(rel => !isPlan(rel))) {
        const mine = local[rel], theirs = s.remote[rel], title = String((theirs || mine).name || (theirs || mine)._key || '')
        if (mine && theirs) {
            const merged = mergeOne(rel, base(rel), mine, contentOf(theirs)!)
            out[rel] = merged.doc
            clashes.push(...merged.clashes)
            mark(rel)
        } else if (theirs) {
            out[rel] = contentOf(theirs)!
            notifyNotDeleted(title)
        } else notifyRevived(title)
        settle(rel)
    }
    if (who.size) tellMerged(who.size === 1 ? [...who][0] : '旅伴', places, clashes, s.remote)
    return out
}

function applyRemote(remoteWins = false) {
    const s = session
    if (!s || !s.ready) return
    s.applyTimer = null
    const store = useTripStore()
    if (store.id !== s.tripId || !s.remote[TRIP_DOC]) return

    // 主文件變了（例如結算、取消結算）：可以再試
    if (s.deniedMain !== null && s.deniedMain !== mainKey(s)) s.deniedMain = null

    const local = localDocs()
    const known = { ...s.synced }
    for (const rel of Object.keys(s.inflight)) {
        if (!notLanded(s, rel)) continue
        if (s.remote[rel]) known[rel] = hashDoc(s.remote[rel])
        else delete known[rel]
    }
    // 舊版沒存排序值：雲端已經沒有、上次同步時還有的，就是別人刪掉的
    for (const rel of Object.keys(local)) {
        if (known[rel] && !s.remote[rel] && s.orders[rel] === undefined && !rel.startsWith('days/')) known[rel] = hashDoc(local[rel])
    }
    // 不能改行程、已經封存的，等一下 pushNow 會還原或先留著，這裡不用合
    const canMerge = !!currentUser && permsOf(s.remote[TRIP_DOC], currentUser.uid).canEdit && !archivedAtOf(s.remote[TRIP_DOC])
    const mergeAll = () => mergeExpenses(s, canMerge ? mergeDocs(s, local, known) : local, known)
    const { docs, dirty } = remoteWins ? { docs: s.remote, dirty: false } : reconcile(s.remote, mergeAll(), known)
    s.synced = hashAll(s.remote)
    saveSynced(s.tripId, s.synced)
    saveOrders(s, docs)
    s.bases = expensesOf(s.remote)
    saveBases(s)
    s.docBases = Object.fromEntries(Object.entries(s.remote).filter(([rel]) => !isExpense(rel)).map(([rel, d]) => {
        const old = s.docBases[rel]
        return [rel, old?.h === s.synced[rel] ? old : docBaseOf(d)]
    }))
    saveDocBases(s)

    const merged = mergeTrip(docs)
    if (merged && hashAllEqual(docs, local) === false) {
        store.applySnapshot(merged)
    }
    // 結算鎖定跟著雲端主文件
    const lock = s.remote[TRIP_DOC]?.settlement
    const nextLock = lock && Array.isArray(lock.transfers) ? lock : null
    if (JSON.stringify(nextLock) !== JSON.stringify(store.settlement)) {
        store.settlement = nextLock
        store.persistLocal()
    }
    // 舊資料（旅伴記名字）由擁有者轉成 ID 格式：擁有者一定有權限改行程與記帳，轉完照一般流程上傳
    // 封存時主文件不能改，等解除封存再轉
    if (currentUser && s.remote[TRIP_DOC] && !archivedAtOf(s.remote[TRIP_DOC]) && permsOf(s.remote[TRIP_DOC], currentUser.uid).role === 'owner') {
        const migrated = [store.migrateTravelerIds(), store.dropTutorialGuide()].some(Boolean)
        void linkMembersById(s.tripId, s.remote[TRIP_DOC])
        void nameOwner(s.tripId)
        void retireExposedInvites(s.tripId, s.remote[TRIP_DOC])
        if (migrated) return
    }
    if (dirty && s.deniedMain === null) schedulePush()
}

/**
 * 擁有者把成員舊的旅伴連結（traveler 記名字）換成 travelerId，之後改名就不會對不上。
 * 只在行程已經是 ID 格式、而且還有舊連結時寫一次。
 */
const linkingMembers = new Set<string>()
async function linkMembersById(tripId: string, data: DocumentData) {
    const store = useTripStore()
    if (store.id !== tripId || !Object.keys(store.travelerNames).length) return
    const update: Record<string, unknown> = {}
    const { deleteField } = await import('firebase/firestore')
    for (const [uid, m] of Object.entries((data.members || {}) as Record<string, any>)) {
        if (typeof m?.traveler !== 'string') continue
        const id = m.travelerId || resolveTravelerId(m.traveler, store.travelers, store.travelerNames)
        if (store.travelers.includes(id)) update[`members.${uid}.travelerId`] = id
        update[`members.${uid}.traveler`] = deleteField()
    }
    if (!Object.keys(update).length || linkingMembers.has(tripId)) return
    linkingMembers.add(tripId)
    try {
        const { db } = await getFirebase()
        const { doc, updateDoc } = await import('firebase/firestore')
        await updateDoc(doc(db, 'trips', tripId), update)
    } catch (e) {
        console.warn('更新成員的旅伴連結失敗', e)
    } finally {
        linkingMembers.delete(tripId)
    }
}

/**
 * 擁有者在名單上還叫「我」的話，旅伴會看到「我 → 小華 ¥800」，以為是自己。
 * 有旅伴加入、或要邀請人（inviting）時，換成擁有者的帳號名字並連起來。記帳都記 ID，不用動。
 */
const namingOwner = new Set<string>()
export async function nameOwner(tripId: string, inviting = false) {
    const store = useTripStore(), data = session?.tripId === tripId ? session.remote[TRIP_DOC] : undefined
    const name = (currentUser?.name || '').trim().slice(0, 40), uid = currentUser?.uid
    if (!data || !uid || data.ownerId !== uid || !name || store.id !== tripId || namingOwner.has(tripId)) return
    const members = membersOf(data)
    const list = travelerList(data.travelers || [], data.travelerNames)
    const id = ownerSelfId(list, members)
    // 舊格式（名字當 ID）等轉好再說；已經有同名的旅伴就讓他自己選
    if (!id || !data.travelerNames?.[id] || (members.length < 2 && !inviting) || list.some(t => t.name === name)) return
    namingOwner.add(tripId)
    try {
        const { db } = await getFirebase()
        const { doc, updateDoc } = await import('firebase/firestore')
        await updateDoc(doc(db, 'trips', tripId), { [`travelerNames.${id}`]: name, [`members.${uid}.travelerId`]: id })
        useNotificationStore().add(`旅伴名單上的「我」換成「${name}」了，旅伴才知道是你。要改到「設定 → 行程資訊」`, 'info', 6000)
    } catch (e) {
        console.warn('旅伴名單上的「我」沒有換成名字，下次打開再試', e)
    } finally {
        namingOwner.delete(tripId)
    }
}

/**
 * 以前加入時用的邀請碼記在主文件（members[uid].inviteCode），旅伴都讀得到。
 * 擁有者打開行程時：把那些邀請作廢，再把主文件上的邀請碼清掉。
 */
const retiringInvites = new Set<string>()
async function retireExposedInvites(tripId: string, data: DocumentData) {
    const exposed = Object.entries((data.members || {}) as Record<string, any>).filter(([, m]) => typeof m?.inviteCode === 'string')
    if (!exposed.length || retiringInvites.has(tripId)) return
    retiringInvites.add(tripId)
    try {
        const { db } = await getFirebase()
        const { doc, getDoc, deleteDoc, updateDoc, deleteField } = await import('firebase/firestore')
        let retired = 0
        for (const code of new Set(exposed.map(([, m]) => m.inviteCode as string))) {
            const ref = doc(db, 'invites', code)
            if (!code || !(await getDoc(ref)).exists()) continue
            await deleteDoc(ref)
            retired++
        }
        await updateDoc(doc(db, 'trips', tripId), Object.fromEntries(exposed.map(([uid]) => [`members.${uid}.inviteCode`, deleteField()])))
        if (retired) useNotificationStore().add('為了安全，用過的舊邀請連結已作廢；要再邀請旅伴，請到「成員與邀請」重新產生', 'info')
    } catch (e) {
        console.warn('作廢舊邀請失敗，下次打開再試', e)
    } finally {
        retiringInvites.delete(tripId)
    }
}

function hashAllEqual(a: CloudDocs, b: CloudDocs): boolean {
    const ka = Object.keys(a), kb = Object.keys(b)
    if (ka.length !== kb.length) return false
    return ka.every(k => hashDoc(a[k]) === hashDoc(b[k]))
}

// ------------------------------------------------------------------
// 送出本機變更
// ------------------------------------------------------------------

saveHooks.afterSave = (tripId: string) => {
    if (session && session.tripId === tripId) schedulePush()
}

function schedulePush() {
    const s = session
    if (!s) return
    if (s.pushTimer) clearTimeout(s.pushTimer)
    syncState.status = isOnline() ? 'syncing' : 'offline'
    s.pushTimer = setTimeout(() => { void pushNow() }, PUSH_DELAY_MS)
}

/** 行程內容（主文件或某天）上傳成功後通知（旅途提醒用來請伺服器替旅伴重排） */
const uploadListeners = new Set<(tripId: string) => void>()
export function onTripUploaded(fn: (tripId: string) => void): () => void {
    uploadListeners.add(fn)
    return () => uploadListeners.delete(fn)
}

async function pushNow() {
    const s = session
    if (!s) return
    s.pushTimer = null
    if (!s.ready || !currentUser) return
    const store = useTripStore()
    if (store.id !== s.tripId) return

    let local = localDocs()
    let { set, del } = diffDocs(s.synced, local)
    // 封存了：不送出也不還原，還沒上傳的修改留在這台裝置，解除封存後（主文件一變）會自動補送
    if (archivedAtOf(s.remote[TRIP_DOC])) {
        if (set.length || del.length) notifyHeldByArchive(s.tripId)
        s.waiting.clear()
        s.unsent.clear()
        updateStatusFromMetadata(false, false)
        return
    }
    // 沒有權限的部分不送出，並把本機改回雲端版本（例如只能記帳的成員改到行程）
    const perms = permsOf(s.remote[TRIP_DOC], currentUser.uid)
    // 結算鎖定期間記帳不能改（別人剛按結算、這台還有沒送出的記帳時會走到這裡）
    const locked = !!store.settlement
    const allowed = (rel: string) => isExpense(rel) ? perms.canExpense && !locked : perms.canEdit
    // 沒算進結算的記帳不能丟掉：留在這台，取消結算後（主文件一變）自動補送
    const held = [...set, ...del].filter(rel => locked && perms.canExpense && isExpense(rel))
    syncState.heldExpenses = held.length
    if (held.length) notifyHeldByLock(s.tripId, held.length)
    else lockNotices.delete(s.tripId)
    const forbidden = [...set, ...del].filter(rel => !allowed(rel) && !held.includes(rel))
    if (forbidden.length) {
        revertToRemote(s, local, forbidden)
        notifyNoPermission(perms)
        local = localDocs()
        ;({ set, del } = diffDocs(s.synced, local))
    }
    set = set.filter(allowed)
    del = del.filter(allowed)
    // 雲端已經有的記帳：先比對旅伴有沒有改過再存，不直接蓋掉
    const guarded = [...set, ...del].filter(rel => isExpense(rel) && rel in s.synced)
    s.waiting = new Set(guarded)
    const plain = [...set, ...del].filter(rel => !isExpense(rel))
    s.unsent = new Set(plain)
    const saving = Promise.all([guarded.length ? pushGuarded(s, guarded, local) : null, plain.length ? pushDocs(s, plain, local) : null])
    set = set.filter(rel => isExpense(rel) && !guarded.includes(rel))
    del = del.filter(rel => isExpense(rel) && !guarded.includes(rel))
    if (!set.length && !del.length) {
        await saving
        updateStatusFromMetadata(false, false)
        return
    }

    const { db } = await getFirebase()
    const now = new Date().toISOString()
    const ops: Op[] = []
    const before = { ...s.synced }
    for (const rel of set) {
        const prevMeta = metaOf(s.remote[rel])
        const data: DocumentData = { ...local[rel], ...prevMeta, updatedAt: now, updatedBy: currentUser.uid }
        if (!prevMeta.createdBy) data.createdBy = currentUser.uid
        ops.push({ path: fullPath(s.tripId, rel), data })
        s.synced[rel] = hashDoc(local[rel])
    }
    for (const rel of del) {
        ops.push({ path: fullPath(s.tripId, rel) })
        delete s.synced[rel]
    }
    for (const rel of set.filter(isExpense)) s.bases[rel] = contentOf(local[rel])!
    saveBases(s)
    for (const rel of [...set, ...del]) {
        const old = s.inflight[rel], base = before[rel] ?? ''
        s.inflight[rel] = { sent: hashDoc(local[rel]), prev: [...new Set([...(old?.prev || []), ...(old ? [old.sent] : []), base])] }
    }
    saveInflight(s)
    saveSynced(s.tripId, s.synced)
    saveOrders(s, local)

    try {
        await commitOps(db, ops)
        if (session === s) s.deniedMain = null
        if (session === s) updateStatusFromMetadata(false, false)
    } catch (e: any) {
        console.error('上傳失敗', e)
        if (session !== s) return
        // 沒寫進去：指紋退回去，讓這些修改留在本機，不要被雲端版本蓋掉
        for (const rel of [...set, ...del]) {
            setSynced(s, rel, before[rel])
            delete s.inflight[rel]
        }
        saveInflight(s)
        saveSynced(s.tripId, s.synced)
        s.deniedMain = mainKey(s)
        // 離線時改的，連上網路才發現已經封存或結算
        if (e?.code === 'permission-denied' && (archivedAtOf(s.remote[TRIP_DOC]) || (s.remote[TRIP_DOC]?.settlement && [...set, ...del].some(isExpense)))) {
            schedulePush()
        } else {
            syncState.status = 'error'
            syncState.error = e?.code === 'permission-denied' ? '你沒有修改這部分的權限' : (e?.message || String(e))
        }
    }
    await saving
}

/**
 * 行程、清單、攻略、票券：雲端還是上次看到的樣子才寫入，一批一起成功。
 * 別人先改過就不寫，拿最新的回來合好（mergeDocs）再送一次。沒網路就先留在這台。
 */
async function pushDocs(s: NonNullable<typeof session>, rels: string[], local: CloudDocs) {
    // 上一次還沒存完：好了會再叫（下面的 finally）。升級前排隊的寫入也等它好
    if (!isOnline() || s.saving || rels.some(rel => s.inflight[rel])) return
    const run = async () => {
        const { db } = await getFirebase()
        const { doc, runTransaction } = await import('firebase/firestore')
        const uid = currentUser?.uid || '', was = { ...s.synced }
        for (let i = 0; i < rels.length; i += BATCH_LIMIT) {
            const part = rels.slice(i, i + BATCH_LIMIT)
            s.sending = { docs: local, rels: part }
            const stale = await runTransaction(db, async tx => {
                const snaps = await Promise.all(part.map(rel => tx.get(doc(db, fullPath(s.tripId, rel)))))
                const now = part.map((rel, n) => ({ rel, theirs: snaps[n].exists() ? snaps[n].data() as CloudDoc : undefined }))
                const moved = now.filter(x => hashDoc(x.theirs) !== (was[x.rel] || '') && hashDoc(x.theirs) !== hashDoc(local[x.rel]))
                if (moved.length) return moved
                const stamp = { updatedAt: new Date().toISOString(), updatedBy: uid }
                for (const { rel, theirs } of now) {
                    const ref = doc(db, fullPath(s.tripId, rel)), mine = local[rel]
                    if (!mine) { if (theirs) tx.delete(ref) }
                    // 主文件只更新內容欄位，成員名單交給成員管理（避免蓋掉別人剛加入或改過的權限）
                    else if (rel === TRIP_DOC) tx.update(ref, { ...mine, ...stamp })
                    else tx.set(ref, { ...mine, ...metaOf(theirs), ...stamp })
                }
                return null
            })
            if (session !== s) return
            if (stale) {
                for (const { rel, theirs } of stale) {
                    if (theirs) s.remote[rel] = theirs
                    else delete s.remote[rel]
                }
                // 主文件被刪掉就不用合了，監聽那邊會處理
                if (s.remote[TRIP_DOC]) scheduleApply()
                return
            }
            for (const rel of part) {
                const mine = local[rel]
                setSynced(s, rel, mine && hashDoc(mine))
                if (mine) {
                    s.docBases[rel] = docBaseOf(mine)
                    s.remote[rel] = { ...metaOf(s.remote[rel]), ...mine }
                } else {
                    delete s.docBases[rel]
                    delete s.remote[rel]
                }
                s.unsent.delete(rel)
            }
            saveSynced(s.tripId, s.synced)
            saveDocBases(s)
            saveOrders(s, { ...s.remote, ...local })
        }
        s.deniedMain = null
        if (rels.some(rel => rel === TRIP_DOC || rel.startsWith('days/'))) uploadListeners.forEach(fn => fn(s.tripId))
    }
    s.saving = run()
    try {
        await s.saving
        if (session === s) updateStatusFromMetadata(false, false)
    } catch (e: any) {
        console.error('上傳失敗', e)
        if (session !== s) return
        if (e?.code === 'permission-denied') {
            s.deniedMain = mainKey(s)
            // 連上網路才發現已經封存：留在本機
            if (archivedAtOf(s.remote[TRIP_DOC])) schedulePush()
            else {
                syncState.status = 'error'
                syncState.error = '你沒有修改這部分的權限'
            }
        } else if (!s.pushTimer) {
            syncState.status = isOnline() ? 'syncing' : 'offline'
            s.pushTimer = setTimeout(() => { void pushNow() }, RETRY_MS)
        }
    } finally {
        s.saving = null
        s.sending = null
        // 存的時候又改了
        if (session === s && !s.pushTimer && !s.applyTimer && s.deniedMain === null) {
            const { set, del } = diffDocs(s.synced, localDocs())
            if ([...set, ...del].some(rel => !isExpense(rel))) schedulePush()
        }
    }
}

/** 修改或刪除雲端已經有的記帳。沒網路就先留在這台，連上再比對 */
async function pushGuarded(s: NonNullable<typeof session>, rels: string[], local: CloudDocs) {
    // 上一次還沒存完，或剛新增的那次還沒存好：等它好了再來（confirmInflight、下面的 finally 會再叫）
    if (!isOnline() || s.guarding || rels.some(rel => s.inflight[rel])) return
    const run = async () => {
        const { db } = await getFirebase()
        const { doc, runTransaction } = await import('firebase/firestore')
        const uid = currentUser?.uid || ''
        for (const rel of rels) {
            const ref = doc(db, fullPath(s.tripId, rel)), mine = local[rel], was = s.synced[rel]
            const base = hashDoc(s.bases[rel]) === was ? s.bases[rel] : undefined
            const got = await runTransaction(db, async tx => {
                const snap = await tx.get(ref), theirs = snap.exists() ? snap.data() as CloudDoc : undefined
                const changed = hashDoc(theirs) !== was
                if (!mine) {
                    if (theirs && !changed) tx.delete(ref)
                    return { now: changed ? theirs : undefined, clash: null, theirs, changed }
                }
                const { doc: merged, clash } = theirs && changed ? mergeExpense(base, mine, contentOf(theirs)!) : { doc: mine, clash: null }
                if (theirs && hashDoc(merged) === hashDoc(theirs)) return { now: theirs, clash, theirs, changed }
                const now = { ...merged, ...metaOf(theirs), updatedAt: new Date().toISOString(), updatedBy: uid } as CloudDoc
                if (!now.createdBy) now.createdBy = uid
                tx.set(ref, now)
                return { now, clash, theirs, changed }
            })
            if (session !== s) return
            if (mine && !got.theirs) notifyRevived(mine.title)
            if (!mine && got.now) notifyNotDeleted(got.now.title)
            if (mine && got.clash) addClash(s.tripId, mine.id, got.theirs!.title, got.clash)
            // 當成「送出的那份」已經同步，再用雲端結果套一次；這段時間又改的也合得起來
            setSynced(s, rel, mine && hashDoc(mine))
            if (mine) s.bases[rel] = contentOf(mine)!
            else delete s.bases[rel]
            if (got.now) s.remote[rel] = got.now
            else delete s.remote[rel]
            s.waiting.delete(rel)
            saveSynced(s.tripId, s.synced)
            saveBases(s)
            scheduleApply()
        }
        s.deniedMain = null
    }
    s.guarding = run()
    try {
        await s.guarding
        if (session === s) updateStatusFromMetadata(false, false)
    } catch (e: any) {
        console.error('記帳上傳失敗', e)
        if (session !== s) return
        if (e?.code === 'permission-denied') {
            s.deniedMain = mainKey(s)
            if (archivedAtOf(s.remote[TRIP_DOC]) || s.remote[TRIP_DOC]?.settlement) schedulePush()
            else {
                syncState.status = 'error'
                syncState.error = '你沒有修改這部分的權限'
            }
        } else if (!s.pushTimer) {
            // 訊號不好：留著，晚點再試
            syncState.status = isOnline() ? 'syncing' : 'offline'
            s.pushTimer = setTimeout(() => { void pushNow() }, RETRY_MS)
        }
    } finally {
        s.guarding = null
        // 存的時候又改了別筆
        if (session === s && !s.pushTimer && s.deniedMain === null && [...s.waiting].some(rel => !rels.includes(rel))) schedulePush()
    }
}

type Op = { path: string; data?: DocumentData; update?: boolean }

/** 把指定的文件改回雲端版本（其餘保留本機） */
function revertToRemote(s: NonNullable<typeof session>, local: CloudDocs, rels: string[]) {
    const docs: CloudDocs = { ...local }
    for (const rel of rels) {
        if (s.remote[rel]) docs[rel] = s.remote[rel]
        else delete docs[rel]
    }
    const merged = mergeTrip(docs)
    if (merged) useTripStore().applySnapshot(merged)
}

const heldNotices = new Set<string>()
/** 每次打開 App，同一趟只提醒一次 */
function notifyHeldByArchive(tripId: string) {
    if (heldNotices.has(tripId)) return
    heldNotices.add(tripId)
    useNotificationStore().add('這趟已經封存，這台裝置有修改還沒上傳，先幫你留著；解除封存後會自動上傳', 'warning', 6000)
}

/** 馬上送出還沒上傳的修改（封存前用），送不出去就丟出錯誤 */
export async function flushPending(tripId: string) {
    const s = session
    if (s?.tripId !== tripId) return
    if (s.guarding) await s.guarding.catch(() => {})
    if (s.saving) await s.saving.catch(() => {})
    if (!s.pushTimer && !s.applyTimer && !s.waiting.size && !s.unsent.size) return
    // 旅伴剛好也改了，要合好再送一次
    for (let i = 0; i < 3 && (!i || s.unsent.size); i++) {
        if (s.pushTimer) clearTimeout(s.pushTimer)
        await pushNow()
        if (session !== s) return
        // 跟旅伴的修改合過的，馬上套到畫面，後面才會用對的金額算
        if (s.applyTimer) {
            clearTimeout(s.applyTimer)
            applyRemote()
        }
    }
    if (s.unsent.size) throw new Error('還有修改沒上傳，連上網路再試一次')
    if (s.waiting.size) throw new Error('還有記帳沒上傳，連上網路再試一次')
    if (syncState.status === 'error') throw new Error(syncState.error || '還有修改沒上傳')
}

/** 同一趟、同樣筆數只提醒一次 */
const lockNotices = new Map<string, number>()
function notifyHeldByLock(tripId: string, n: number) {
    if (lockNotices.get(tripId) === n) return
    lockNotices.set(tripId, n)
    useNotificationStore().add(`已經結算了，這台裝置有 ${n} 筆記帳的修改沒算進去，先幫你留著；取消結算後會自動上傳`, 'warning', 8000)
}

let lastPermNotice = 0
function notifyNoPermission(perms: { canEdit: boolean; canExpense: boolean }) {
    if (Date.now() - lastPermNotice < 3000) return
    lastPermNotice = Date.now()
    const msg = perms.canExpense ? '你在這個行程只能記帳，行程內容的修改已還原' : '你在這個行程沒有修改權限，修改已還原'
    useNotificationStore().add(msg, 'warning')
}

async function commitOps(db: Firestore, ops: Op[]) {
    const { doc, writeBatch } = await import('firebase/firestore')
    for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db)
        for (const op of ops.slice(i, i + BATCH_LIMIT)) {
            if (op.data && op.update) batch.update(doc(db, op.path), op.data)
            else if (op.data) batch.set(doc(db, op.path), op.data)
            else batch.delete(doc(db, op.path))
        }
        // 離線時這個 Promise 會等到連上網路才完成，但寫入已經進了本機佇列，畫面不用等
        await batch.commit()
    }
}

// ------------------------------------------------------------------
// 行程清單、上傳、刪除
// ------------------------------------------------------------------

/** 雲端行程清單的讀取狀態（給「設定 → 帳號」顯示） */
export const cloudListState = reactive({
    loaded: false,
    count: 0,
    error: '' as string
})

let listUnsub: (() => void) | null = null

export function permsOf(data: DocumentData | undefined, uid: string): { role: 'owner' | 'member'; canEdit: boolean; canExpense: boolean } {
    if (!data || data.ownerId === uid) return { role: 'owner', canEdit: true, canExpense: true }
    const m = data.members?.[uid] || {}
    return { role: 'member', canEdit: m.canEdit === true, canExpense: m.canExpense === true }
}

function toMeta(id: string, data: DocumentData, uid: string): TripMeta {
    const { role, canEdit, canExpense } = permsOf(data, uid)
    return {
        id,
        title: data.title || '未命名行程',
        ownerId: data.ownerId,
        collaborators: (data.memberIds || []).filter((u: string) => u !== data.ownerId),
        createdAt: data.createdAt || data.updatedAt || new Date().toISOString(),
        updatedAt: data.updatedAt || new Date().toISOString(),
        cloud: true,
        role,
        canEdit,
        canExpense,
        memberCount: (data.memberIds || []).length || 1,
        archivedAt: archivedAtOf(data)
    }
}

function describeListError(e: any): string {
    const code = String(e?.code || '')
    if (code.includes('permission-denied')) return '雲端拒絕讀取行程清單：請確認 Firestore 規則已發布（內容同 repo 的 firestore.rules）'
    if (code.includes('failed-precondition')) return '雲端需要建立索引才能讀取行程清單：' + (e?.message || '')
    if (code.includes('unavailable')) return '目前連不上雲端，先顯示這台裝置上的資料'
    return '讀取雲端行程失敗：' + (e?.message || String(e))
}

/** 把雲端讀到的行程分開：在回收桶的（只有擁有者還讀得到）不進行程清單 */
function mergeCloudList(docs: { id: string; data: () => DocumentData }[], uid: string) {
    const all = docs.map(d => ({ id: d.id, data: d.data() }))
    const trips = all.filter(d => !d.data.trashed).map(d => toMeta(d.id, d.data, uid))
    const list = useTripListStore()
    const removed = list.mergeCloudTrips(trips)
    removed.forEach(dropSyncRecord)
    list.setCloudTrash(all.filter(d => d.data.trashed && d.data.ownerId === uid).map(d => {
        const { at, memberIds, archivedAt } = d.data.trashed
        return { ...toMeta(d.id, { ...d.data, memberIds: memberIds || d.data.memberIds, archivedAt }, uid), trashedAt: String(at || '') }
    }))
    return { trips, removed }
}

/** 讀取一次雲端上「我參加的行程」，併進行程清單 */
export async function refreshCloudTrips(): Promise<TripMeta[]> {
    if (!currentUser) return []
    const uid = currentUser.uid
    const { db } = await getFirebase()
    const { collection, query, where, getDocs } = await import('firebase/firestore')
    try {
        const snap = await getDocs(query(collection(db, 'trips'), where('memberIds', 'array-contains', uid)))
        const { trips: list } = mergeCloudList(snap.docs, uid)
        cloudListState.loaded = true
        cloudListState.count = list.length
        cloudListState.error = ''
        return list
    } catch (e) {
        cloudListState.error = describeListError(e)
        throw e
    }
}

/**
 * 持續監聽「我參加的行程」：別台裝置新增、改名或刪除行程時，清單即時更新。
 * 回傳第一次讀到的清單（讀取失敗時丟出錯誤）。
 */
export async function watchCloudTrips(): Promise<TripMeta[]> {
    stopWatchingCloudTrips()
    if (!currentUser) return []
    const uid = currentUser.uid
    const { db } = await getFirebase()
    const { collection, query, where, onSnapshot } = await import('firebase/firestore')
    return new Promise<TripMeta[]>((resolve, reject) => {
        let first = true
        listUnsub = onSnapshot(query(collection(db, 'trips'), where('memberIds', 'array-contains', uid)), snap => {
            if (currentUser?.uid !== uid) return
            const list = snap.docs.filter(d => !d.data().trashed)
            // 離線時第一次可能只拿到快取：快取是空的就先不要把清單上的雲端行程清掉
            if (!(snap.metadata?.fromCache && list.length === 0 && !first)) {
                const { removed } = mergeCloudList(snap.docs, uid)
                const store = useTripStore()
                const active = useTripListStore().activeTripId
                if (removed.length && store.id !== active) store.loadData(active)
            }
            cloudListState.loaded = true
            cloudListState.count = list.length
            cloudListState.error = ''
            // 回收桶裡放超過 30 天的，確定是雲端最新的清單才清
            if (!snap.metadata?.fromCache) void import('./trash').then(m => m.sweepTrash())
            if (first) { first = false; resolve(list.map(d => toMeta(d.id, d.data(), uid))) }
        }, e => {
            console.error('讀取雲端行程清單失敗', e)
            cloudListState.error = describeListError(e)
            if (first) { first = false; reject(e) }
        })
    })
}

export function stopWatchingCloudTrips() {
    if (listUnsub) listUnsub()
    listUnsub = null
}

/** 這台裝置上還沒上傳、值得上傳的本機行程（範例行程不算，每台裝置都有一份；離線版先問要不要加入原本那趟） */
export function localOnlyTrips(): TripMeta[] {
    const list = useTripListStore()
    return list.trips.filter(t => !t.cloud && !t.offline && !list.isExample(t.id))
}

/**
 * 把一個本機行程上傳成雲端行程。
 * 上傳前在本機留一份備份（easy_trip_backup_v1:{舊 id}），上傳後行程換成新的雲端 id。
 */
/** 讀出某個行程目前的完整內容。作用中的行程以 store 為準（可能有還沒寫進 localStorage 的變更） */
export function readTripSnapshot(tripId: string): TripSnapshot {
    const store = useTripStore()
    if (store.id === tripId) {
        store.persistLocal()
        return JSON.parse(JSON.stringify(store.toSnapshot()))
    }
    const raw = localStorage.getItem(getTripStorageKey(tripId))
    if (!raw) throw new Error('這個行程沒有資料')
    const data = normalizeSavedTrip(JSON.parse(raw))
    return {
        title: data.title, startDate: data.startDate, settings: stripAiSettings(data.settings), travelers: data.travelers,
        days: data.days, backups: data.backups, expenses: data.expenses, passes: data.passes,
        attractionGuides: data.attractionGuides, checklists: data.checklists, currencies: data.currencies || store.currencies
    }
}

/** 清單變回一份（我的和大家的合起來）。範例上傳、改回只在這台裝置時用；之後有人加入會再分 */
export function oneList(s: TripSnapshot, my: MyLists | null = null): TripSnapshot {
    const { sharedPrep: _p, ...settings } = s.settings
    if (my) settings.preTripTasks = [...new Set([...(settings.preTripTasks || []), ...my.handled])]
    return { ...s, settings, checklists: flattenLists(my ? joinLists(s.checklists, my).lists : s.checklists) }
}

export async function uploadLocalTrip(localId: string): Promise<string> {
    if (!currentUser) throw new Error('請先登入')
    const user = currentUser
    const list = useTripListStore()
    const store = useTripStore()
    const meta = list.trips.find(t => t.id === localId)
    if (!meta || meta.cloud) throw new Error('找不到這個本機行程')

    const snapshot = oneList(readTripSnapshot(localId))
    const raw = localStorage.getItem(getTripStorageKey(localId))
    if (raw) localStorage.setItem(BACKUP_KEY_PREFIX + localId, raw)

    const { db } = await getFirebase()
    const { doc, collection } = await import('firebase/firestore')
    const newId = doc(collection(db, 'trips')).id
    list.uploadingIds.push(newId)
    try {
        return await uploadAs(newId)
    } finally {
        list.uploadingIds = list.uploadingIds.filter(id => id !== newId)
    }

    async function uploadAs(newId: string): Promise<string> {
        const now = new Date().toISOString()
        const docs = splitTrip(snapshot)
        const ops: Op[] = []
        // 主文件先寫（規則要先有成員名單，子文件才能寫）
        ops.push({
            path: fullPath(newId, TRIP_DOC),
            data: {
                ...docs[TRIP_DOC],
                ownerId: user.uid,
                memberIds: [user.uid],
                members: { [user.uid]: { role: 'owner', name: user.name, photoURL: user.photoURL, joinedAt: now } },
                schemaVersion: 1,
                createdAt: now,
                updatedAt: now,
                updatedBy: user.uid
            }
        })
        await commitOps(db, ops)
        // 本機已封存的行程：先當一般行程上傳，內容都寫完再封存（封存後就不能寫子文件）
        const children = Object.keys(docs).filter(p => p !== TRIP_DOC).map(rel => ({
            path: fullPath(newId, rel),
            data: { ...docs[rel], updatedAt: now, updatedBy: user.uid, ...(rel.startsWith('expenses/') ? { createdBy: user.uid } : {}) }
        }))
        if (children.length) await commitOps(db, children)
        if (meta!.archivedAt) await commitOps(db, [{ path: fullPath(newId, TRIP_DOC), data: { archivedAt: meta!.archivedAt, archivedBy: user.uid }, update: true }])

        // 本機：資料搬到新 key、清單換成雲端行程、記下已同步的版本
        const payload = { ...snapshot, id: newId, ownerId: user.uid, collaborators: [] }
        localStorage.setItem(getTripStorageKey(newId), JSON.stringify(payload))
        localStorage.removeItem(getTripStorageKey(localId))
        saveSynced(newId, hashAll(docs))
        list.replaceWithCloudTrip(localId, {
            ...meta!, offline: undefined, id: newId, ownerId: user.uid, collaborators: [], cloud: true, role: 'owner', updatedAt: now
        })
        moveActual(localId, newId, '', user.uid)
        await moveShots(localId, newId, user.uid).catch(e => console.warn('[arrive] 抵達的照片沒有跟著搬過去', e))
        moveRefunds(localId, newId, '', user.uid)
        await moveTickets(localId, newId, user.uid).catch(e => console.warn('[tickets] 票券沒有跟著搬過去', e))
        moveFacts(localId, newId, '', user.uid)
        void moveTripPages(localId, newId).catch(e => console.warn('[booklet] 口袋書的頁沒有跟著搬過去', e))
        await moveJournal(localId, journalId(newId, user.uid)).catch(e => console.warn('[journal] 手札沒有跟著搬過去', e))
        void backupJournals(user.uid, [newId]).catch(e => console.warn('[journal] 手札還沒備份', e))
        if (store.id === localId) {
            store.id = newId
            store.ownerId = user.uid
            store.putLists(JSON.parse(JSON.stringify(snapshot.checklists)), null)
            await syncActiveTrip()
        }
        return newId
    }
}

/** 刪除雲端行程（只有擁有者可以）。先刪子文件再刪主文件 */
export async function deleteCloudTrip(tripId: string) {
    const { db } = await getFirebase()
    const { collection, getDocs, doc, getDoc, updateDoc, deleteField } = await import('firebase/firestore')
    if (session?.tripId === tripId) stopTripSync()
    // 封存、結算鎖定時規則不讓人動子文件，先解開才刪得掉
    const main = (await getDoc(doc(db, 'trips', tripId))).data()
    if (main?.archivedAt || main?.settlement) {
        await updateDoc(doc(db, 'trips', tripId), { archivedAt: deleteField(), archivedBy: deleteField(), settlement: deleteField() })
    }
    const ops: Array<{ path: string }> = []
    // 想去池的投票與留言、回顧的 AI 文字不屬於行程內容，但刪除行程時一起刪
    for (const name of [...SUBCOLLECTIONS, 'votes', 'comments', 'recap']) {
        const snap = await getDocs(collection(db, 'trips', tripId, name))
        snap.docs.forEach(d => ops.push({ path: `trips/${tripId}/${name}/${d.id}` }))
    }
    // 加入時用的邀請碼、分享給旅伴的頁面、約好的集合（規則還沒更新時讀不到，不影響刪除行程）
    for (const name of ['joins', 'pages', 'pageCode', 'pageData', 'meet']) {
        try {
            const snap = await getDocs(collection(db, 'trips', tripId, name))
            snap.docs.forEach(d => ops.push({ path: `trips/${tripId}/${name}/${d.id}` }))
        } catch (e) {
            console.warn(`讀取 ${name} 失敗`, e)
        }
    }
    // 祕密行動：每天底下還有任務、信、投票
    try {
        const { secretPaths } = await import('./secret')
        const snap = await getDocs(collection(db, 'trips', tripId, 'secret'))
        snap.docs.forEach(d => [...secretPaths(tripId, d.id, d.data()), `trips/${tripId}/secret/${d.id}`].forEach(path => ops.push({ path })))
    } catch (e) {
        console.warn('讀取 secret 失敗', e)
    }
    // 一分鐘日記：先刪 Storage 上的照片，再刪日記文件
    const diarySnap = await getDocs(collection(db, 'trips', tripId, 'diary'))
    if (diarySnap.docs.length) {
        const { deleteDiaryPhotosOf } = await import('./diary')
        await deleteDiaryPhotosOf(tripId, diarySnap.docs.map(d => d.data())).catch(e => console.warn('刪除日記照片失敗', e))
        diarySnap.docs.forEach(d => ops.push({ path: `trips/${tripId}/diary/${d.id}` }))
    }
    ops.push({ path: `trips/${tripId}` })
    await commitOps(db, ops)
    dropSyncRecord(tripId)
    // 這個行程的邀請連結一起刪掉（刪不掉也不影響行程刪除）
    if (currentUser) {
        try {
            const { query, where } = await import('firebase/firestore')
            const inv = await getDocs(query(collection(db, 'invites'), where('createdBy', '==', currentUser.uid), where('tripId', '==', tripId)))
            if (inv.docs.length) await commitOps(db, inv.docs.map(d => ({ path: `invites/${d.id}` })))
        } catch (e) {
            console.warn('刪除邀請連結失敗', e)
        }
    }
}

/**
 * 永久刪除行程，救不回來（使用者按刪除是先進回收桶，見 services/trash.ts）：
 * 雲端行程會從雲端刪除（所有裝置都會消失），本機行程只刪這台裝置。
 * 刪的是目前開啟的行程時，切到清單上的下一個。
 */
export async function deleteTrip(tripId: string) {
    const list = useTripListStore()
    const store = useTripStore()
    const trashed = list.trash.find(t => t.id === tripId)
    const meta = trashed || list.trips.find(t => t.id === tripId)
    if (!meta) return
    if (meta.cloud) await deleteCloudTrip(tripId)
    if (trashed) {
        list.takeTrash(tripId)
        list.dropData(tripId)
    } else list.deleteTrip(tripId)
    void deleteJournal(journalId(tripId, (meta.cloud && currentUser?.uid) || '')).catch(e => console.warn('[journal] 手札沒有刪掉', e))
    if (meta.cloud) void deleteJournalCloud(tripId, currentUser?.uid || '').catch(e => console.warn('[journal] 雲端的手札沒有刪掉', e))
    void deleteActual(tripId, meta.cloud ? currentUser?.uid : '').catch(e => console.warn('[actual] 實際紀錄沒有刪掉', e))
    void dropTripShots(tripId).catch(e => console.warn('[arrive] 抵達的照片沒有刪掉', e))
    void deleteRefunds(tripId, meta.cloud ? currentUser?.uid : '').catch(e => console.warn('[refunds] 退稅進度沒有刪掉', e))
    void deleteMyLists(tripId, meta.cloud ? currentUser?.uid : '').catch(e => console.warn('[lists] 我的清單沒有刪掉', e))
    void import('./secret').then(m => m.deleteSecretHere(tripId))
    void import('./solo').then(m => m.deleteSoloHere(tripId))
    void dropTripPages(tripId).catch(e => console.warn('[booklet] 口袋書的頁沒有刪掉', e))
    void deleteTickets(tripId, currentUser?.uid).catch(e => console.warn('[tickets] 票券沒有刪掉', e))
    if (store.id !== list.activeTripId) store.loadData(list.activeTripId)
}

/**
 * 取消同步：把雲端行程改回「只在這台裝置」（只有擁有者可以）。
 * 先在本機用新 id 留一份完整內容，再從雲端刪除；其他裝置上的這個行程會一起移除。
 * 回傳本機行程的新 id。
 */
export async function unsyncTrip(cloudId: string): Promise<string> {
    const list = useTripListStore()
    const store = useTripStore()
    const meta = list.trips.find(t => t.id === cloudId)
    if (!meta || !meta.cloud) throw new Error('找不到這個雲端行程')
    if (meta.role && meta.role !== 'owner') throw new Error('只有行程擁有者可以取消同步')

    // 手札可能是在別台裝置做的：先拿回來，拿不到就把雲端那本留著
    const uid = currentUser?.uid || ''
    const gotJournal = await pullJournal(journalId(cloudId, uid)).then(() => true, e => { console.warn('[journal] 雲端的手札拿不回來', e); return false })

    const snapshot = oneList(readTripSnapshot(cloudId), readMyLists(cloudId))
    const localId = crypto.randomUUID()
    const now = new Date().toISOString()
    localStorage.setItem(getTripStorageKey(localId), JSON.stringify({ ...snapshot, id: localId, ownerId: 'local', collaborators: [] }))
    const wasActive = store.id === cloudId
    if (wasActive) stopTripSync()
    list.replaceWithCloudTrip(cloudId, {
        ...meta, id: localId, ownerId: 'local', collaborators: [], cloud: false, role: undefined, updatedAt: now
    })
    moveActual(cloudId, localId, currentUser?.uid || '', '')
    void moveShots(cloudId, localId, '').catch(e => console.warn('[arrive] 抵達的照片沒有跟著搬過去', e))
    moveRefunds(cloudId, localId, currentUser?.uid || '', '')
    await moveTickets(cloudId, localId, uid).catch(e => console.warn('[tickets] 票券沒有跟著搬過去', e))
    moveFacts(cloudId, localId, currentUser?.uid || '', '')
    void moveTripPages(cloudId, localId).catch(e => console.warn('[booklet] 口袋書的頁沒有跟著搬過去', e))
    await moveJournal(journalId(cloudId, currentUser?.uid || ''), localId).catch(e => console.warn('[journal] 手札沒有跟著搬過去', e))
    localStorage.removeItem(getTripStorageKey(cloudId))
    if (wasActive) {
        store.id = localId
        store.ownerId = 'local'
        store.putLists(JSON.parse(JSON.stringify(snapshot.checklists)), null)
        store.persistLocal()
    }
    // 刪除期間雲端清單監聽可能還看得到它，先跳過，免得又被加回清單
    list.uploadingIds.push(cloudId)
    try {
        await deleteCloudTrip(cloudId)
        if (gotJournal) void deleteJournalCloud(cloudId, uid).catch(e => console.warn('[journal] 雲端的手札沒有刪掉', e))
        void deleteActual(cloudId, currentUser?.uid).catch(e => console.warn('[actual] 實際紀錄沒有刪掉', e))
        void deleteRefunds(cloudId, currentUser?.uid).catch(e => console.warn('[refunds] 退稅進度沒有刪掉', e))
        void deleteMyLists(cloudId, currentUser?.uid).catch(e => console.warn('[lists] 我的清單沒有刪掉', e))
    } finally {
        list.uploadingIds = list.uploadingIds.filter(id => id !== cloudId)
    }
    return localId
}

/**
 * 刪除帳號前用：刪掉這個帳號「擁有」的所有雲端行程（含子文件），回傳刪掉的數量。
 * 只讀伺服器上的最新清單，不靠這台裝置的清單，避免漏掉別台裝置建立的行程。
 */
export async function deleteAllOwnedCloudTrips(): Promise<number> {
    if (!currentUser) return 0
    const uid = currentUser.uid
    stopWatchingCloudTrips()
    stopTripSync()
    const { db } = await getFirebase()
    const { collection, query, where, getDocs } = await import('firebase/firestore')
    const snap = await getDocs(query(collection(db, 'trips'), where('memberIds', 'array-contains', uid)))
    const owned = snap.docs.filter(d => d.data().ownerId === uid).map(d => d.id)
    for (const id of owned) {
        await deleteCloudTrip(id)
        await deleteJournal(journalId(id, uid)).catch(e => console.warn('[journal] 手札沒有刪掉', e))
    }
    return owned.length
}

/** 登出時清掉同步指紋（雲端行程快取由 tripList.removeCloudTrips 清） */
export function clearSyncRecords() {
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if ([SYNCED_KEY_PREFIX, INFLIGHT_KEY_PREFIX, ORDERS_KEY_PREFIX, BASES_KEY_PREFIX, DRAFTS_KEY_PREFIX, CLASH_KEY_PREFIX].some(p => k?.startsWith(p))) localStorage.removeItem(k!)
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('online', () => { if (session) schedulePush() })
    window.addEventListener('offline', () => { if (session) syncState.status = 'offline' })
}
