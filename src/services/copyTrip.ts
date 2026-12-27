/** 複製行程：讀這台裝置上的那一趟，建立新的一趟並打開。原本那趟不會動 */
import { markRaw, reactive } from 'vue'
import { normalizeSavedTrip } from '../stores/tripCore/migrations'
import { useTripStore } from '../stores/trip'
import { getTripStorageKey, useTripListStore } from '../stores/tripList'
import type { TripMeta } from '../stores/types'
import { copyTrip, type CopySource } from '../utils/copyTrip'
import { guessDestination } from '../utils/guessDestination'

/** 複製視窗（App.vue 只放一個） */
export const copyDialog = reactive({ open: false, tripId: '', /** 朋友用連結給的，不是自己清單裡的 */ from: null as null | { src: CopySource; by: string } })
export const openCopy = (tripId = '') => { Object.assign(copyDialog, { open: true, tripId, from: null }) }
export const openCopyFrom = (src: CopySource, by: string) => { Object.assign(copyDialog, { open: true, tripId: '', from: { src: markRaw(src), by } }) }

/** 沒在這台裝置打開過的雲端行程讀不到，回傳 null */
export function readTrip(id: string): CopySource | null {
    try {
        const raw = JSON.parse(localStorage.getItem(getTripStorageKey(id)) || 'null')
        if (!raw?.days?.length) return null
        // normalizeSavedTrip 會幫沒有備案欄位的舊資料補範例，這裡只要真的有的
        const backups = raw.backups?.length || raw.days.some((d: { backups?: unknown[] }) => d.backups?.length)
        const t = normalizeSavedTrip(raw)
        return {
            title: t.title, startDate: t.startDate, days: t.days, backups: backups ? t.backups : [], passes: t.passes, guides: t.attractionGuides, checklists: raw.checklists || [],
            currency: t.settings.currency, currencies: t.currencies, destination: t.settings.destination || guessDestination({ title: t.title, days: t.days, currency: t.settings.currency }),
        }
    } catch (e) {
        console.warn('[copyTrip] 讀不到行程', id, e)
        return null
    }
}
export const canCopy = (t: TripMeta) => !!readTrip(t.id)

export function createCopy(src: CopySource, o: { title: string; startDate: string; guides: boolean; lists: boolean }): string {
    const copy = copyTrip(src, o), id = useTripListStore().createTrip(o.title), store = useTripStore()
    store.initBlankTrip(id, o.title)
    store.applyCopiedTrip(copy)
    return id
}
