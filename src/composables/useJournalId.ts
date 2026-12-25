import { computed } from 'vue'
import { journalId } from '../services/journal'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'

/** 目前這趟、目前這個人的手札代號；還不知道是誰的（登入狀態還在讀）是空字串 */
export function useJournalId() {
    const store = useTripStore(), list = useTripListStore(), auth = useAuthStore()
    return computed(() => {
        const meta = list.trips.find(t => t.id === store.id), uid = auth.user?.uid || ''
        if (!meta || (meta.cloud && !uid)) return ''
        return journalId(store.id, meta.cloud ? uid : '')
    })
}
