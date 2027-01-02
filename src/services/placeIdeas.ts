/** 旅伴從投票連結提的地方：能編輯的人打開 App 就收進攻略。代號固定，兩個人同時收也只會有一份 */
import { watch } from 'vue'
import { useTripStore } from '../stores/trip'
import { syncState } from './cloudSync'
import { ideaPool } from './ideaPool'
import { tookPlace } from './voteLink'

const SETTLE_MS = 10_000

export function startPlaceIdeas(tell: (name: string, by: string) => void) {
    const store = useTripStore(), busy = new Set<string>()
    // 攻略先同步好再收，不然分不出是不是已經有了
    watch(() => [ideaPool.adds, syncState.status, syncState.firstLoad, store.id] as const, () => {
        if (!ideaPool.cloud || store.id !== ideaPool.tripId || syncState.tripId !== store.id || syncState.status !== 'synced' || syncState.firstLoad || !store.canEditTrip) return
        for (const a of ideaPool.adds) {
            if (busy.has(a.id)) continue
            busy.add(a.id)
            const have = Object.entries(store.attractionGuides).some(([key, g]) => g.id === a.id || key === a.name)
            if (!have) {
                store.updateGuide(a.name, {
                    id: a.id, color: 'from-[#7FA99B] to-[#3F6472]', icon: 'fa-solid fa-location-dot', desc: '', tags: [], highlights: [], tips: '', original_url: '', thumbnail_url: '',
                    media_type: 'web', location: { name: a.name }, user_notes: '', status: 'want_to_go', by: a.by,
                })
                tell(a.name, a.by)
            }
            // 等攻略真的存上雲端才把原本那份收掉；還沒存好就留著，下次打開再收
            const trip = store.id
            setTimeout(() => {
                if (store.id === trip && syncState.tripId === trip && syncState.status === 'synced') tookPlace(a.id).catch(e => console.warn('[vote] 提的地點還沒收掉', e))
                else busy.delete(a.id)
            }, SETTLE_MS)
        }
    }, { immediate: true })
}
