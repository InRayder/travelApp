/**
 * 退稅進度的存取：每張收據海關確認了沒、收到多少。
 * 只有自己看得到。一定先存在這台裝置；雲端行程登入後同步到 users/{uid}/refunds/{tripId}。
 * 不放在記帳裡，因為結算後記帳會鎖住，但退款常常回國好幾週才收到。
 */
import { reactive, watch } from 'vue'
import { getFirebase } from './firebase'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { mergeMarks, type RefundMark, type RefundMarks } from '../utils/taxRefund'

const KEY = 'easy_trip_refunds_v1:'
const LOCAL = 'me'
const keyOf = (uid: string, tripId: string) => `${KEY}${uid || LOCAL}:${tripId}`

export const refunds = reactive({ tripId: '', uid: '', marks: {} as RefundMarks })

function read(uid: string, tripId: string): RefundMarks {
    try {
        const raw = JSON.parse(localStorage.getItem(keyOf(uid, tripId)) || 'null')
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
    } catch { return {} }
}
function save(): boolean {
    try {
        localStorage.setItem(keyOf(refunds.uid, refunds.tripId), JSON.stringify(refunds.marks))
        return true
    } catch (e) {
        console.warn('[refunds] 這台裝置存不下', e)
        return false
    }
}

let unsub: (() => void) | null = null
/** 上次送出的內容：同樣的內容不重送，免得被拒絕時一直重試 */
let sent = ''

async function push() {
    const { tripId, uid } = refunds, body = JSON.stringify(refunds.marks)
    if (!uid || body === sent) return
    sent = body
    try {
        const { db } = await getFirebase()
        const { doc, setDoc } = await import('firebase/firestore')
        await setDoc(doc(db, 'users', uid, 'refunds', tripId), { v: 1, marks: JSON.parse(body), updatedAt: new Date().toISOString() })
    } catch (e) { console.warn('[refunds] 沒有同步到雲端，先存在這台裝置', e) }
}

async function watchCloud(uid: string, tripId: string) {
    const { db } = await getFirebase()
    const { doc, onSnapshot } = await import('firebase/firestore')
    if (refunds.tripId !== tripId || refunds.uid !== uid) return
    unsub = onSnapshot(doc(db, 'users', uid, 'refunds', tripId), snap => {
        const cloud = (snap.data()?.marks || {}) as RefundMarks
        refunds.marks = mergeMarks(cloud, refunds.marks)
        save()
        const behind = Object.entries(refunds.marks).some(([id, m]) => cloud[id]?.at !== m.at)
        if (behind && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) void push()
    }, e => console.warn('[refunds] 讀取失敗，先用這台裝置的紀錄', e))
}

/** App.vue 呼叫一次：換行程、登入或登出時重新接上 */
export function startRefunds() {
    const list = useTripListStore(), auth = useAuthStore()
    watch(() => [list.activeTripId, list.activeTrip?.cloud ? auth.user?.uid || '' : ''] as const, ([tripId, uid]) => {
        unsub?.()
        unsub = null
        sent = ''
        Object.assign(refunds, { tripId, uid, marks: read(uid, tripId) })
        if (uid) watchCloud(uid, tripId).catch(e => console.warn('[refunds]', e))
    }, { immediate: true })
}

/** 改幾張收據的進度；沒存起來時回傳 false */
export function setMarks(ids: string[], change: Partial<Omit<RefundMark, 'at'>>): boolean {
    const at = new Date().toISOString(), next = { ...refunds.marks }
    for (const id of ids) {
        const m: Record<string, unknown> = { ...next[id], ...change, at }
        for (const k of Object.keys(m)) if (m[k] === undefined || m[k] === false) delete m[k]
        next[id] = m as unknown as RefundMark
    }
    refunds.marks = next
    const ok = save()
    void push()
    return ok
}

/** 本機行程上傳、或雲端行程改回本機後 id 會換，進度要跟著走。uid 空字串是本機 */
export function moveRefunds(from: string, to: string, fromUid: string, toUid: string) {
    const raw = localStorage.getItem(keyOf(fromUid, from))
    if (!raw) return
    localStorage.setItem(keyOf(toUid, to), raw)
    localStorage.removeItem(keyOf(fromUid, from))
}

const dropLocal = (match: (key: string) => boolean) => {
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith(KEY) && match(k)) localStorage.removeItem(k)
    }
}

/** 刪掉這一趟的進度（這台裝置和自己的雲端） */
export async function deleteRefunds(tripId: string, uid = '') {
    dropLocal(k => k.endsWith(`:${tripId}`))
    if (!uid) return
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid, 'refunds', tripId))
}

/** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的進度 */
export async function deleteMyRefunds(uid: string) {
    dropLocal(k => k.startsWith(`${KEY}${uid}:`))
    const { db } = await getFirebase()
    const { collection, getDocs, deleteDoc } = await import('firebase/firestore')
    const snap = await getDocs(collection(db, 'users', uid, 'refunds'))
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
}
