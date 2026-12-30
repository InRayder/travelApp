/** 一個人看得到的行程（LINE 阿琵、每天自動換的桌布共用） */
import { tripFromDocs } from './pushCore.js'
import { validStart } from './lineCore.js'

export async function loadTrip(db, id, main) {
    const days = await db.collection(`trips/${id}/days`).get()
    return { id, main, ...tripFromDocs(main, days.docs.map(d => d.data())) }
}

/** 這個人看得到、有填日期的行程（丟進回收桶的不算），出發日新的在前；只讀可能用到的幾趟 */
export async function myTrips(db, uid, now, coming, ok = () => true) {
    const snap = await db.collection('trips').where('memberIds', 'array-contains', uid).get()
    const trips = snap.docs.map(d => ({ id: d.id, main: d.data() })).filter(t => !t.main.trashed && validStart(t.main.startDate) && ok(t.main))
        .sort((a, b) => b.main.startDate.localeCompare(a.main.startDate))
    const today = new Date(now + 86400_000).toISOString().slice(0, 10)
    const started = trips.filter(t => t.main.startDate <= today).slice(0, 3)
    return Promise.all([...trips.filter(t => t.main.startDate > today).slice(-coming), ...started].map(t => loadTrip(db, t.id, t.main)))
}
