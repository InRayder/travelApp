/**
 * 實際旅程的存取：每一站去了沒、幾點到。
 * 幾點在哪裡是很私人的資料，所以只有本人看得到，旅伴看不到：
 * - 一定先存在這台裝置（localStorage），旅途中沒網路也能按
 * - 雲端行程登入後再同步到自己帳號底下 users/{uid}/actual/{tripId}（見 firestore.rules）
 *   規則還沒更新、或寫不上去時，紀錄照樣留在這台裝置
 */
import { reactive, watch } from 'vue'
import { getFirebase } from './firebase'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { buildExampleActual } from '../data/exampleActual'
import { mergeStops, type ActualStop, type ActualStops } from '../utils/actual'

const KEY = 'easy_trip_actual_v1:'
const LOCAL = 'me'
const keyOf = (uid: string, tripId: string) => `${KEY}${uid}:${tripId}`

export const actual = reactive({
    tripId: '',
    /** 登入的帳號；本機行程是空字串 */
    uid: '',
    stops: {} as ActualStops,
    /** 雲端寫不進去（例如規則還沒更新），只存在這台裝置 */
    localOnly: false,
})

function read(uid: string, tripId: string): ActualStops | null {
    try {
        const raw = JSON.parse(localStorage.getItem(keyOf(uid, tripId)) || 'null')
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null
    } catch { return null }
}
function save() {
    try {
        localStorage.setItem(keyOf(actual.uid || LOCAL, actual.tripId), JSON.stringify(actual.stops))
        return true
    } catch (e) {
        console.warn('[actual] 這台裝置存不下', e)
        return false
    }
}

let unsub: (() => void) | null = null
/** 上次送出的內容：同樣的內容不重送，免得被拒絕時一直重試 */
let sent = ''

async function push() {
    const { tripId, uid } = actual, stops = JSON.parse(JSON.stringify(actual.stops)) as ActualStops, body = JSON.stringify(stops)
    if (!uid || body === sent) return
    sent = body
    try {
        const { db } = await getFirebase()
        const { doc, setDoc } = await import('firebase/firestore')
        await setDoc(doc(db, 'users', uid, 'actual', tripId), { v: 1, stops, updatedAt: new Date().toISOString() })
        if (actual.tripId === tripId) actual.localOnly = false
    } catch (e) {
        console.warn('[actual] 沒有同步到雲端，先存在這台裝置', e)
        if (actual.tripId === tripId) actual.localOnly = true
    }
}

async function watchCloud(uid: string, tripId: string) {
    const { db } = await getFirebase()
    const { doc, onSnapshot } = await import('firebase/firestore')
    if (actual.tripId !== tripId || actual.uid !== uid) return
    unsub = onSnapshot(doc(db, 'users', uid, 'actual', tripId), snap => {
        const cloud = (snap.data()?.stops || {}) as ActualStops
        const merged = mergeStops(cloud, actual.stops)
        actual.stops = merged
        save()
        // 這台裝置有比較新的（離線時按的、剛上傳的行程）就補送上去
        const behind = Object.entries(merged).some(([id, r]) => cloud[id]?.at !== r.at)
        if (behind && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) void push()
    }, e => { console.warn('[actual] 讀取失敗，先用這台裝置的紀錄', e); actual.localOnly = true })
}

/** App.vue 呼叫一次：換行程、登入或登出時重新接上 */
export function startActual() {
    const list = useTripListStore(), auth = useAuthStore()
    watch(() => [list.activeTripId, list.activeTrip?.cloud ? auth.user?.uid || '' : ''] as const, ([tripId, uid]) => {
        unsub?.()
        unsub = null
        sent = ''
        let stops = read(uid || LOCAL, tripId)
        if (!stops && !uid && list.isPristineExample(tripId)) {
            const trip = useTripStore()
            if (trip.id === tripId) stops = buildExampleActual(trip.days, trip.startDate)
        }
        Object.assign(actual, { tripId, uid, stops: stops || {}, localOnly: false })
        if (uid) watchCloud(uid, tripId).catch(e => { console.warn('[actual]', e); actual.localOnly = true })
    }, { immediate: true })
}

/** 記一站（null 是取消）。沒有存起來時回傳 false */
export function setStop(id: string, stop: Omit<ActualStop, 'at'> | null): boolean {
    const before = actual.stops[id]
    if (!stop && !before) return true
    const at = new Date().toISOString()
    actual.stops = { ...actual.stops, [id]: stop ? { ...stop, at } : { s: 'none', by: before.by, d: before.d, t: before.t, at } }
    const ok = save()
    void push()
    return ok
}

/** 本機行程上傳、或雲端行程改回本機後 id 會換，紀錄要跟著走。uid 空字串是本機 */
export function moveActual(from: string, to: string, fromUid: string, toUid: string) {
    const stops = read(fromUid || LOCAL, from)
    if (!stops) return
    localStorage.setItem(keyOf(toUid || LOCAL, to), JSON.stringify(stops))
    localStorage.removeItem(keyOf(fromUid || LOCAL, from))
}

/** 刪掉這一趟的紀錄（這台裝置和自己的雲端） */
export async function deleteActual(tripId: string, uid = '') {
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith(KEY) && k.endsWith(`:${tripId}`)) localStorage.removeItem(k)
    }
    if (!uid) return
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid, 'actual', tripId))
}

/** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的紀錄 */
export async function deleteMyActual(uid: string) {
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith(`${KEY}${uid}:`)) localStorage.removeItem(k)
    }
    const { db } = await getFirebase()
    const { collection, getDocs, deleteDoc } = await import('firebase/firestore')
    const snap = await getDocs(collection(db, 'users', uid, 'actual'))
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
}

export const skippedOf = (stops: ActualStops) => new Set(Object.entries(stops).filter(([, r]) => r.s === 'skipped').map(([id]) => id))

/** 沒開著的行程的紀錄（整理旅行護照和圖鑑用）；讀不到就用這台裝置的 */
export async function stopsOfTrip(tripId: string, uid: string): Promise<ActualStops> {
    let stops = read(uid || LOCAL, tripId)
    if (uid) {
        try {
            const { db } = await getFirebase()
            const { doc, getDoc } = await import('firebase/firestore')
            stops = mergeStops((await getDoc(doc(db, 'users', uid, 'actual', tripId))).data()?.stops || {}, stops || {})
        } catch (e) { console.warn('[actual] 讀取失敗', e) }
    }
    return stops || {}
}
/** 沒開著的行程有哪些站沒去；讀不到就當作都去了 */
export const skippedOfTrip = async (tripId: string, uid: string) => skippedOf(await stopsOfTrip(tripId, uid))
