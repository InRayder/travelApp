/**
 * 結算鎖定：
 * - 平常結算區只是預覽。按「結算」把當下的轉帳清單存起來，記帳就鎖住（不能新增、修改、刪除）。
 * - 鎖定後才能逐筆標記「已轉帳」；要改帳先「取消結算」。
 * - 有記帳權限的人都能結算、取消結算、標記已轉帳。
 * - 行程封存後不能結算、取消結算，但還是可以標記已轉帳。
 * 雲端行程直接寫主文件的 settlement 欄位（不跟著行程內容同步）；本機行程存在 store。
 */
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import type { SettlementLock, SettlementTransferLock } from '../stores/types'
import { roundMoney } from '../utils/settlementUtil'
import { flushPending, getCloudUser, syncState } from './cloudSync'
import { getFirebase } from './firebase'
import { notifyCompanions } from './pushReminders'

function cloudTripId(): string {
    const list = useTripListStore()
    const store = useTripStore()
    const meta = list.trips.find(t => t.id === store.id)
    return meta?.cloud && getCloudUser() ? store.id : ''
}

async function writeCloud(tripId: string, update: Record<string, unknown>) {
    const { db } = await getFirebase()
    const { doc, updateDoc } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), update)
}

/** 還不能結算的原因（訊息直接給使用者看） */
export class NotReady extends Error {}

/** 結算會鎖住大家的記帳：要連上網路、內容是最新的才能按，不然會漏算旅伴剛記的 */
function assertReady(tripId: string) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NotReady('要連上網路才能結算或取消結算')
    if (syncState.tripId !== tripId || syncState.status === 'loading') throw new NotReady('還在更新旅伴的記帳，等一下再按一次')
}

function canSettle(): boolean {
    const store = useTripStore()
    return store.canEditExpenses
}

export async function lockSettlement(transfers: SettlementTransferLock[], currency: string): Promise<boolean> {
    if (!canSettle()) return false
    const store = useTripStore()
    const lock: SettlementLock = {
        lockedAt: new Date().toISOString(),
        currency,
        transfers: transfers.map(t => ({ from: t.from, to: t.to, amount: roundMoney(t.amount, currency) })),
        paid: {}
    }
    const user = getCloudUser()
    if (user) lock.lockedBy = user.uid
    const tripId = cloudTripId()
    if (!tripId) { store.setLocalSettlement(lock); return true }
    assertReady(tripId)
    // 自己剛記的先送出去，不然鎖住後就上傳不了
    const seen = JSON.stringify(store.expenses)
    try {
        await flushPending(tripId)
    } catch (e: any) {
        throw new NotReady(e?.message || '還有記帳沒上傳，等一下再按一次')
    }
    // 送出時跟旅伴的修改合過：剛才看到的轉帳金額已經不對了
    if (JSON.stringify(store.expenses) !== seen) throw new NotReady('旅伴剛改了記帳，金額已經更新，看過再按一次')
    const prev = store.settlement
    store.settlement = lock
    try {
        await writeCloud(tripId, { settlement: lock })
        notifyCompanions(tripId, 'settle')
        return true
    } catch (e) {
        store.settlement = prev
        throw e
    }
}

export async function unlockSettlement(): Promise<boolean> {
    if (!canSettle()) return false
    const store = useTripStore()
    const tripId = cloudTripId()
    if (!tripId) { store.setLocalSettlement(null); return true }
    assertReady(tripId)
    const prev = store.settlement
    store.settlement = null
    try {
        const { deleteField } = await import('firebase/firestore')
        await writeCloud(tripId, { settlement: deleteField() })
        return true
    } catch (e) {
        store.settlement = prev
        throw e
    }
}

export async function setTransferPaid(index: number, paid: boolean): Promise<boolean> {
    const store = useTripStore()
    const lock = store.settlement
    if (!store.hasExpenseRole || !lock || !lock.transfers[index]) return false
    const key = String(index)
    const mark = { at: new Date().toISOString(), ...(getCloudUser() ? { by: getCloudUser()!.uid } : {}) }
    const nextPaid = { ...(lock.paid || {}) }
    if (paid) nextPaid[key] = mark
    else delete nextPaid[key]
    const next: SettlementLock = { ...lock, paid: nextPaid }
    const tripId = cloudTripId()
    if (!tripId) { store.setLocalSettlement(next); return true }
    store.settlement = next
    try {
        const { deleteField } = await import('firebase/firestore')
        await writeCloud(tripId, { [`settlement.paid.${key}`]: paid ? mark : deleteField() })
        return true
    } catch (e) {
        store.settlement = lock
        throw e
    }
}
