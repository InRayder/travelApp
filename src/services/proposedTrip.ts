/** 把 Claude 排好、使用者看過的整趟變成一趟新行程 */
import { withWait } from '../composables/useWait'
import { buildTemplate, CATEGORY_IDS, CATEGORY_ORDER, detectCtx } from '../data/checklistTemplates'
import { destinationOf } from '../data/destinations'
import { useAuthStore } from '../stores/auth'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { applyChanges, emptyTrip, type NewTrip, type ProposalChange } from '../utils/tripProposal'
import { uploadLocalTrip } from './cloudSync'

/** 回傳有沒有照使用者選的同步到雲端 */
export async function createProposedTrip(t: NewTrip, changes: ProposalChange[], sync: boolean): Promise<{ synced: boolean }> {
    const store = useTripStore(), title = t.title.trim() || '新的行程', id = useTripListStore().createTrip(title)
    store.initBlankTrip(id, title)
    store.applyPlannedTrip({ startDate: t.startDate, days: emptyTrip(t).days.map(() => []), guides: {}, destination: destinationOf(t.country, t.city), travelerCount: t.people })
    store.replaceParts(applyChanges(store, changes))
    // 基本的行前清單；Claude 已經列的不會重複
    const items = buildTemplate(detectCtx({ dest: store.settings.destination?.id || 'custom', startDate: t.startDate, days: store.days, people: store.travelers.length }))
    store.addChecklistTemplate(CATEGORY_ORDER.map(name => ({ id: CATEGORY_IDS[name], name, items: items.filter(i => i.category === name).map(i => i.text) })))
    if (!sync || !useAuthStore().isSignedIn) return { synced: false }
    try {
        await withWait('正在建立行程', () => uploadLocalTrip(id), '同步到雲端，好了就能用')
        return { synced: true }
    } catch (e) {
        console.error(e)
        return { synced: false }
    }
}
