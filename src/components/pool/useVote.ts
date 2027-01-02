import { setPick, type Pick } from '../../services/ideaPool'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'

/** 投票，沒存到會說一聲。存到了回傳 true */
export function useVote() {
    const notify = useNotificationStore(), store = useTripStore()
    async function guard(run: () => Promise<unknown>): Promise<boolean> {
        if (!store.guardArchived()) return false
        try {
            await run()
            return true
        } catch (e: any) {
            console.error(e)
            notify.add(String(e?.code || '').includes('permission') ? '投票被拒絕：請確認 firestore.rules 已更新' : '投票沒有存到，請稍後再試', 'error')
            return false
        }
    }
    return { guard, vote: (poolId: string, p: Pick | null) => guard(() => setPick(poolId, p)) }
}
