import { setPick, tallyOf, type Pick } from '../../services/ideaPool'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'

/** 按一下投票，再按一次取消。存到了回傳 true */
export function useVote() {
    const notify = useNotificationStore(), store = useTripStore()
    return async (poolId: string, p: Pick): Promise<boolean> => {
        if (!store.guardArchived()) return false
        try {
            await setPick(poolId, tallyOf(poolId).mine === p ? null : p)
            return true
        } catch (e: any) {
            console.error(e)
            notify.add(String(e?.code || '').includes('permission') ? '投票被拒絕：請確認 firestore.rules 已更新' : '投票沒有存到，請稍後再試', 'error')
            return false
        }
    }
}
