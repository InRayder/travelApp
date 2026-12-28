/**
 * 封存結束的行程：
 * - 封存後大家只能看。行程、記帳、攻略、投票、留言、清單都不能改，也不能邀請新成員。
 * - 屬於自己的照樣能用：回顧、手札、印章、日記、補記到了、退稅進度、標記已轉帳。
 * - 只有擁有者能封存和解除，不會自動封存。
 * 雲端行程寫在主文件的 archivedAt（不跟著行程內容同步）；本機行程記在行程清單。
 */
import { reactive } from 'vue'
import { useTripStore } from '../stores/trip'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import type { SettlementTransferLock, TripMeta } from '../stores/types'
import { calculateSettlement, expensesInCurrency } from '../utils/settlementUtil'
import { flushPending, getCloudUser } from './cloudSync'
import { getFirebase } from './firebase'

/** 封存視窗（App.vue 只放一個），tripId 有值就是打開 */
export const archiveDialog = reactive({ tripId: '' })
export const openArchive = (tripId: string) => { archiveDialog.tripId = tripId }

/** 本機行程，或自己是擁有者的雲端行程 */
export const canArchive = (meta: Pick<TripMeta, 'cloud' | 'role'> | undefined) => !!meta && (!meta.cloud || meta.role === 'owner')

export interface ArchiveCheck {
    /** 還沒按「結算」、照目前記帳要轉的筆數 */
    unsettled: number
    /** 已經結算、還沒標記已轉帳的 */
    unpaid: SettlementTransferLock[]
    nameOf: (id: string) => string
    symbol: string
}

/** 封存前要先提醒的事。沒打開的行程讀這台裝置上存的那份 */
export function checkBeforeArchive(tripId: string): ArchiveCheck {
    const store = useTripStore()
    let trip: any = store
    if (store.id !== tripId) {
        try { trip = JSON.parse(localStorage.getItem(getTripStorageKey(tripId)) || '{}') } catch { trip = {} }
    }
    const names = trip.travelerNames || {}
    const currency = trip.settlement?.currency || trip.settings?.currency || 'JPY'
    const currencies = trip.currencies || store.currencies
    const out: ArchiveCheck = { unsettled: 0, unpaid: [], nameOf: id => names[id] ?? id, symbol: currencies[currency]?.symbol || '' }
    if (trip.settlement) {
        out.unpaid = (trip.settlement.transfers || []).filter((_: unknown, i: number) => !trip.settlement.paid?.[String(i)])
    } else {
        out.unsettled = calculateSettlement(expensesInCurrency(trip.expenses || [], currency, currencies), trip.travelers || [], currency).transfers.length
    }
    return out
}

export async function setTripArchived(tripId: string, archived: boolean) {
    const list = useTripListStore()
    const meta = list.trips.find(t => t.id === tripId)
    if (!canArchive(meta)) throw new Error('只有行程擁有者可以封存')
    const at = archived ? new Date().toISOString() : null
    if (meta!.cloud) {
        const user = getCloudUser()
        if (!user) throw new Error('請先登入')
        if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('要連上網路才能改')
        // 自己剛改的先送出去，不然封存後就送不了
        if (archived) await flushPending(tripId)
        const { db } = await getFirebase()
        const { doc, updateDoc, deleteField } = await import('firebase/firestore')
        await updateDoc(doc(db, 'trips', tripId), at ? { archivedAt: at, archivedBy: user.uid } : { archivedAt: deleteField(), archivedBy: deleteField() })
    }
    list.setArchived(tripId, at)
}

// ---- 結束一週後提醒一次 ----
export const REMIND_AFTER_DAYS = 7
const LATER_KEY = 'easy_trip_archive_later_v1'
const readLater = (): string[] => {
    try { const v = JSON.parse(localStorage.getItem(LATER_KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
/** 按過「先不用」的行程，不再提醒 */
export const archiveLater = reactive({ ids: readLater() })
export function skipArchiveReminder(tripId: string) {
    if (archiveLater.ids.includes(tripId)) return
    archiveLater.ids = [...archiveLater.ids, tripId].slice(-100)
    localStorage.setItem(LATER_KEY, JSON.stringify(archiveLater.ids))
}
