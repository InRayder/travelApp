/**
 * 回收桶：刪掉的行程先留 30 天，可以還原。
 * - 本機行程：只從清單拿掉，內容和手札、票券都留在原本的位置。
 * - 雲端行程：主文件記 trashed（什麼時候刪的、原本有哪些成員、原本有沒有封存），
 *   成員名單只留擁有者，旅伴就看不到；同時封存，邀請連結和各種寫入都會停。
 *   還原時把成員和封存狀態放回去。
 * - 超過 30 天的，擁有者打開 App 時永久刪除。
 */
import { useTripStore } from '../stores/trip'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import type { TrashedTrip } from '../stores/types'
import { deleteTrip, dropSyncRecord, flushPending, getCloudUser, oneList, readTripSnapshot } from './cloudSync'
import { getFirebase } from './firebase'
import { readMyLists } from './myLists'

export const TRASH_DAYS = 30
const DAY = 86400_000

/** 還剩幾天會永久刪除（最少 0）；時間讀不出來的當作剛丟的 */
export function trashDaysLeft(item: Pick<TrashedTrip, 'trashedAt'>, now = Date.now()): number {
    const at = Date.parse(item.trashedAt)
    if (!Number.isFinite(at)) return TRASH_DAYS
    return Math.min(TRASH_DAYS, Math.max(0, Math.ceil((at + TRASH_DAYS * DAY - now) / DAY)))
}

function requireOnline() {
    const user = getCloudUser()
    if (!user) throw new Error('請先登入')
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('要連上網路才能改')
    return user
}

/** 丟進回收桶。刪的是目前開啟的行程時，切到清單上的下一個 */
export async function trashTrip(tripId: string) {
    const list = useTripListStore()
    const store = useTripStore()
    const meta = list.trips.find(t => t.id === tripId)
    if (!meta) return
    const at = new Date().toISOString()
    // 先記下原本的樣子：下面寫雲端時，即時監聽會把清單上的人數、封存狀態改掉
    const item = { ...meta, trashedAt: at }
    if (meta.cloud) {
        const user = requireOnline()
        if (meta.role && meta.role !== 'owner') throw new Error('只有行程擁有者可以刪除')
        // 自己剛改的先送出去，不然封存後就送不了
        await flushPending(tripId)
        const { db } = await getFirebase()
        const { doc, runTransaction, updateDoc, deleteField } = await import('firebase/firestore')
        const ref = doc(db, 'trips', tripId)
        const wasArchived = await runTransaction(db, async tx => {
            const data = (await tx.get(ref)).data()
            if (!data) throw new Error('這趟已經不在雲端了')
            const archivedAt = data.archivedAt || null
            // 原本就封存的：規則不讓封存中的行程改別的欄位，先解除，下面再封存
            tx.update(ref, {
                trashed: { at, memberIds: data.memberIds, archivedAt }, memberIds: [user.uid],
                ...(archivedAt ? { archivedAt: deleteField(), archivedBy: deleteField() } : { archivedAt: at, archivedBy: user.uid })
            })
            return !!archivedAt
        })
        if (wasArchived) await updateDoc(ref, { archivedAt: at, archivedBy: user.uid }).catch(e => console.warn('[trash] 沒有封存', e))
    } else {
        if (list.trips.length <= 1) return
        if (store.id === tripId) store.persistLocal()
    }
    // 雲端的清掉這台的快取，還原時再下載；本機的內容留著
    list.deleteTrip(tripId, !meta.cloud)
    if (meta.cloud) dropSyncRecord(tripId)
    list.putTrash(item)
    if (store.id !== list.activeTripId) store.loadData(list.activeTripId)
}

/** 從回收桶還原 */
export async function restoreTrip(tripId: string) {
    const list = useTripListStore()
    const item = list.trash.find(t => t.id === tripId)
    if (!item) return
    if (item.cloud) {
        const user = requireOnline()
        const { db } = await getFirebase()
        const { doc, runTransaction, updateDoc, deleteField } = await import('firebase/firestore')
        const ref = doc(db, 'trips', tripId)
        const archivedAt = await runTransaction(db, async tx => {
            const data = (await tx.get(ref)).data()
            if (!data) throw new Error('這趟已經永久刪除了')
            // 別台裝置已經還原了
            if (!data.trashed) return null
            const members = (data.trashed.memberIds || []).filter((id: string) => id !== user.uid && data.members?.[id])
            tx.update(ref, { trashed: deleteField(), memberIds: [user.uid, ...members], archivedAt: deleteField(), archivedBy: deleteField() })
            return data.trashed.archivedAt || null
        })
        if (archivedAt) await updateDoc(ref, { archivedAt, archivedBy: user.uid }).catch(e => console.warn('[trash] 沒有放回封存', e))
    }
    const { trashedAt: _, ...meta } = item
    list.takeTrash(tripId)
    if (!list.trips.some(t => t.id === tripId)) list.trips.push(meta)
    list.saveIndex()
}

/** 永久刪除回收桶裡的一趟，救不回來 */
export async function purgeTrip(tripId: string) {
    const item = useTripListStore().trash.find(t => t.id === tripId)
    if (!item) return
    if (item.cloud) requireOnline()
    await deleteTrip(tripId)
}

const sweeping = new Set<string>()
/** 清掉放超過 30 天的；刪不掉的下次再試 */
export async function sweepTrash(now = Date.now()) {
    for (const t of useTripListStore().trash.filter(t => trashDaysLeft(t, now) === 0)) {
        if (sweeping.has(t.id)) continue
        sweeping.add(t.id)
        try {
            await purgeTrip(t.id)
        } catch (e) {
            console.warn('[trash] 過期的行程沒有刪掉', e)
        } finally {
            sweeping.delete(t.id)
        }
    }
}

/** 清空行程前，把現在的內容另外留一份在回收桶；還原後是一趟新的本機行程 */
export function keepCopyInTrash(tripId: string) {
    const list = useTripListStore()
    const meta = list.trips.find(t => t.id === tripId)
    const content = oneList(readTripSnapshot(tripId), meta?.cloud ? readMyLists(tripId) : null)
    const id = crypto.randomUUID()
    const at = new Date().toISOString()
    // 存不下就丟錯，不要清空
    localStorage.setItem(getTripStorageKey(id), JSON.stringify({ ...content, id, ownerId: 'local', collaborators: [] }))
    list.putTrash({ id, title: `${content.title || '未命名行程'}（清空前）`, ownerId: 'local', collaborators: [], createdAt: at, updatedAt: at, trashedAt: at })
}
