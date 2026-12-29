/**
 * 「我的」清單的存取：雲端行程有其他人加入後，每個人自己的一份（怎麼分見 utils/listSplit.ts）。
 * 先存在這台裝置，登入後同步到 users/{uid}/lists/{tripId}，只有自己看得到。兩台裝置都改過的照項目合。
 * 還不知道雲端有沒有（沒網路、規則還沒更新）時先不分，免得蓋掉別台裝置分好的。
 */
import { ref, watch } from 'vue'
import { scopeVisible } from '../composables/useScope'
import { stableStringify } from '../stores/tripCore/cloudDocs'
import { saveHooks } from '../stores/tripCore/saveHooks'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { cleanMyLists, isSharedText, SHARED_PREP, type MyLists } from '../utils/listSplit'
import { PRE_TRIP } from '../utils/preTrip'
import { mergeOne } from '../utils/tripMerge'
import { syncState } from './cloudSync'
import { getFirebase } from './firebase'

const KEY = 'easy_trip_lists_v1:'
const keyOf = (uid: string, tripId: string) => `${KEY}${uid}:${tripId}`
/** base：上次跟雲端一樣時的內容，合併用 */
interface Saved { doc: MyLists; base: MyLists | null }

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const same = (a: unknown, b: unknown) => stableStringify(a) === stableStringify(b)

function read(uid: string, tripId: string): Saved | null {
    try {
        const raw = JSON.parse(localStorage.getItem(keyOf(uid, tripId)) || 'null'), doc = cleanMyLists(raw?.doc)
        return doc ? { doc, base: cleanMyLists(raw.base) } : null
    } catch { return null }
}
function write(uid: string, tripId: string, s: Saved) {
    try { localStorage.setItem(keyOf(uid, tripId), JSON.stringify(s)) } catch (e) { console.warn('[lists] 這台裝置存不下', e) }
}

const at = { uid: '', tripId: '' }
/** 雲端確定沒有我的清單：可以從行程的清單分出來 */
const none = ref(false)
let unsub: (() => void) | null = null
/** 送出去、還沒看到回音的內容，照順序。回音不能當成別台改的，不然剛搬走、剛刪的又跑回來 */
let sending: string[] = []

export const readMyLists = (tripId: string): MyLists | null => {
    const uid = useAuthStore().user?.uid
    return uid ? read(uid, tripId)?.doc ?? null : null
}

saveHooks.readMine = readMyLists
saveHooks.saveMine = (tripId, doc) => {
    const uid = useAuthStore().user?.uid
    if (!uid) return
    const old = read(uid, tripId), next = plain(doc)
    if (old && same(old.doc, next)) return
    write(uid, tripId, { doc: next, base: old?.base ?? null })
    if (at.uid === uid && at.tripId === tripId) void push()
}

async function push() {
    const { uid, tripId } = at, saved = uid ? read(uid, tripId) : null
    // 還沒看過雲端那份就不送，等看到再合
    if (!saved || (!saved.base && !none.value)) return
    const body = stableStringify(saved.doc)
    if (body === (sending.length ? sending[sending.length - 1] : stableStringify(saved.base))) return
    sending.push(body)
    try {
        const { db } = await getFirebase()
        const { doc, setDoc } = await import('firebase/firestore')
        const { lists, handled, seeds } = saved.doc
        await setDoc(doc(db, 'users', uid, 'lists', tripId), { v: 1, lists: plain(lists), handled, seeds, updatedAt: new Date().toISOString() })
    } catch (e) {
        sending = sending.filter(b => b !== body)
        console.warn('[lists] 我的清單沒有同步到雲端，先存在這台裝置', e)
    }
}

/** 收到雲端那份：這台沒改過就用它，改過就合起來再送 */
function receive(uid: string, tripId: string, cloud: MyLists) {
    const local = read(uid, tripId), echo = sending.indexOf(stableStringify(cloud))
    if (echo >= 0) sending.splice(0, echo + 1)
    const doc = local && echo >= 0 ? local.doc : !local || same(local.doc, local.base) || same(local.doc, cloud) ? cloud
        : cleanMyLists(mergeOne('lists', local.base ?? undefined, local.doc, cloud).doc) || cloud
    write(uid, tripId, { doc, base: cloud })
    const store = useTripStore()
    if (store.id === tripId && !same(doc, store.myListsDoc())) store.setMyLists(plain(doc))
    if (!same(doc, cloud)) void push()
}

async function watchCloud(uid: string, tripId: string) {
    const { db } = await getFirebase()
    const { doc, onSnapshot } = await import('firebase/firestore')
    if (at.uid !== uid || at.tripId !== tripId) return
    unsub = onSnapshot(doc(db, 'users', uid, 'lists', tripId), { includeMetadataChanges: true }, snap => {
        // 自己剛送的、離線的快取都等伺服器確認
        if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return
        const cloud = snap.exists() ? cleanMyLists(snap.data()) : null
        none.value = !cloud
        if (cloud) receive(uid, tripId, cloud)
        else void push()
    }, e => console.warn('[lists] 讀不到我的清單，先不分', e))
}

/** App.vue 呼叫一次 */
export function startMyLists() {
    const list = useTripListStore(), auth = useAuthStore(), store = useTripStore()
    watch(() => [list.activeTrip?.cloud ? list.activeTripId : '', auth.user?.uid || ''] as const, ([tripId, uid]) => {
        unsub?.()
        unsub = null
        sending = []
        none.value = false
        Object.assign(at, { uid: tripId ? uid : '', tripId })
        if (!tripId || !uid) return
        // 打開 App 時行程比登入先讀好：補上我的
        const mine = read(uid, tripId)?.doc
        if (mine && store.id === tripId && !store.myLists) store.setMyLists(mine)
        watchCloud(uid, tripId).catch(e => console.warn('[lists]', e))
    }, { immediate: true })
    // 只能看的旅伴建不了「共同準備」，等能編輯的人先分好，不然訂房那些會看不到
    const ready = () => store.canEditTrip || store.checklists.some(c => c.id === SHARED_PREP)
        || !store.checklists.some(c => c.id === PRE_TRIP && c.items.some(i => isSharedText(i.text)))
    // 有其他人加入、行程也讀好了：分成兩份
    watch(() => none.value && ready() && scopeVisible.value && !store.myLists && !store.isArchived && syncState.status === 'synced' && syncState.tripId === store.id && store.id === at.tripId,
        ok => { if (ok) store.splitMyLists(list.activeTrip?.role === 'owner') }, { immediate: true })
}

const dropLocal = (match: (key: string) => boolean) => {
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith(KEY) && match(k)) localStorage.removeItem(k)
    }
}
/** 刪掉或退出這一趟 */
export async function deleteMyLists(tripId: string, uid = '') {
    dropLocal(k => k.endsWith(`:${tripId}`))
    if (!uid) return
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid, 'lists', tripId))
}
/** 刪除帳號 */
export async function forgetMyLists(uid: string) {
    dropLocal(k => k.startsWith(`${KEY}${uid}:`))
    const { db } = await getFirebase()
    const { collection, getDocs, deleteDoc } = await import('firebase/firestore')
    const snap = await getDocs(collection(db, 'users', uid, 'lists'))
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
}
