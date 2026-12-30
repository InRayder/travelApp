import { defineStore } from 'pinia'
import { LANDMARK_KEY_PREFIX } from '../utils/landmarkShapes'
import type { TrashedTrip, TripMeta } from './types'
import { hashString } from './tripCore/cloudDocs'
import { EXAMPLE_TRIP, LEGACY_EXAMPLE_FINGERPRINTS } from '../data/exampleTrip'

const eventFingerprint = (days: any[] | undefined) =>
    JSON.stringify((days || []).map(d => (d.events || []).map((e: any) => [e.title, e.time, e.cost])))

function looksLikeUntouchedExample(raw: string): boolean {
    try {
        const data = JSON.parse(raw)
        const expenses = (data.expenses || []).length
        if (data.title === EXAMPLE_TRIP.title
            && eventFingerprint(data.days) === eventFingerprint(EXAMPLE_TRIP.days)
            && expenses === (EXAMPLE_TRIP.expenses || []).length) return true
        // 舊版範例（改版前存在裝置上、沒動過的）也算範例
        const hash = hashString(eventFingerprint(data.days))
        return LEGACY_EXAMPLE_FINGERPRINTS.some(f => f.title === data.title && f.eventsHash === hash && f.expenses === expenses)
    } catch {
        return false
    }
}

export type { TripMeta } from './types'

/**
 * 多行程資料模型（本機階段，Firebase Auth 尚未接上）
 * ------------------------------------------------
 * 在接上 Firebase 之前，這個 store 先在「本機 localStorage」層級把單一全域行程
 * 升級為「可擁有多筆行程、可切換」的資料結構，讓後續要接上 Firestore 時
 * （trips/{tripId}）只需要把讀寫來源從 localStorage 換成雲端，資料形狀不需再大改。
 *
 * - LEGACY_TRIP_ID：既有使用者原本只有一筆行程，存在 `easy_trip_data_v7`（無後綴）。
 *   為了不打斷既有使用者的資料，第一次升級時會把這筆資料原地保留，並在索引中
 *   用固定 ID `local-default` 代表它，而不是搬移到新的 key。
 * - 新建立的行程一律使用 `easy_trip_data_v7:{tripId}` 作為 localStorage key。
 * - ownerId/collaborators 目前只有 'local' 這個佔位身份；等 Firebase Auth 上線後，
 *   會有專門的資料遷移流程把 'local' 換成真正登入的 uid（見 docs 中的 data-migration 項目）。
 */

export const LEGACY_TRIP_ID = 'local-default'

const TRIP_DATA_KEY_PREFIX = 'easy_trip_data_v7'
const INDEX_STORAGE_KEY = 'easy_trip_index_v1'
/** 回收桶裡的本機行程（只有清單，內容留在原本的 key）；雲端的從雲端清單來，不存在這裡 */
const TRASH_STORAGE_KEY = 'easy_trip_trash_v1'
const EXAMPLE_MARK_PREFIX = 'easy_trip_example_v1:'

/** 取得某個行程資料應該存放的 localStorage key */
export function getTripStorageKey(tripId: string): string {
    return tripId === LEGACY_TRIP_ID ? TRIP_DATA_KEY_PREFIX : `${TRIP_DATA_KEY_PREFIX}:${tripId}`
}

interface TripListState {
    trips: TripMeta[]
    /** 回收桶：本機的和自己擁有的雲端行程。搬進搬出走 services/trash.ts */
    trash: TrashedTrip[]
    /** 正在上傳中的雲端 id：上傳完成前，雲端清單的即時監聽不要先把它加進來（避免一瞬間出現兩筆） */
    uploadingIds: string[]
    activeTripId: string
    isLoaded: boolean
}

export const useTripListStore = defineStore('tripList', {
    state: (): TripListState => ({
        trips: [],
        trash: [],
        uploadingIds: [],
        activeTripId: LEGACY_TRIP_ID,
        isLoaded: false
    }),
    getters: {
        activeTrip(state): TripMeta | undefined {
            return state.trips.find(t => t.id === state.activeTripId)
        }
    },
    actions: {
        /** 讀取本機的行程索引；若索引不存在（舊版使用者第一次升級），自動建立一筆代表既有資料的項目 */
        loadIndex() {
            const raw = localStorage.getItem(INDEX_STORAGE_KEY)
            if (raw) {
                try {
                    const parsed = JSON.parse(raw)
                    const seen = new Set<string>()
                    // 修正舊版上傳時可能留下的重複項目
                    this.trips = (parsed.trips || []).filter((t: TripMeta) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
                    this.activeTripId = parsed.activeTripId || LEGACY_TRIP_ID
                } catch (e) {
                    console.error('Trip index load failed', e)
                    this.trips = []
                }
            }

            // 確保至少有一筆行程（涵蓋全新使用者與舊版升級兩種情境）。
            // 舊版的 local-default 上傳到雲端後會換成雲端 id，那時就不再補回來。
            if (this.trips.length === 0) {
                const now = new Date().toISOString()
                this.trips.unshift({
                    id: LEGACY_TRIP_ID,
                    title: '我的行程',
                    ownerId: 'local',
                    collaborators: [],
                    createdAt: now,
                    updatedAt: now
                })
            }
            if (!this.activeTripId || !this.trips.some(t => t.id === this.activeTripId)) {
                this.activeTripId = this.trips[0]?.id || LEGACY_TRIP_ID
            }

            try {
                const trash = JSON.parse(localStorage.getItem(TRASH_STORAGE_KEY) || '[]')
                this.trash = Array.isArray(trash) ? trash.filter(t => t?.id && t.trashedAt && !this.trips.some(x => x.id === t.id)) : []
            } catch {
                this.trash = []
            }

            // 有這個記號之前就在的範例：還沒改過的補上
            this.trips.forEach(t => { if (!t.example && !t.cloud && this.isPristineExample(t.id)) t.example = true })

            this.isLoaded = true
            this.saveIndex()
        },
        saveTrash() {
            localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(this.trash.filter(t => !t.cloud)))
        },
        /** 放一趟進回收桶（新的在前） */
        putTrash(item: TrashedTrip) {
            this.trash = [item, ...this.trash.filter(t => t.id !== item.id)]
            this.saveTrash()
        },
        /** 從回收桶拿掉（不動行程資料） */
        takeTrash(id: string) {
            this.trash = this.trash.filter(t => t.id !== id)
            this.saveTrash()
        },
        /** 雲端清單更新時，換掉回收桶裡雲端的那些 */
        setCloudTrash(list: TrashedTrip[]) {
            this.trash = [...list, ...this.trash.filter(t => !t.cloud)].sort((a, b) => b.trashedAt.localeCompare(a.trashedAt))
        },
        saveIndex() {
            localStorage.setItem(INDEX_STORAGE_KEY, JSON.stringify({
                trips: this.trips,
                activeTripId: this.activeTripId
            }))
        },
        /** 每次行程資料儲存時呼叫，讓索引上的標題/更新時間保持同步（供行程列表顯示用） */
        touchTrip(id: string, title: string) {
            const meta = this.trips.find(t => t.id === id)
            const now = new Date().toISOString()
            if (meta) {
                meta.title = title
                meta.updatedAt = now
            } else {
                // 理論上不會發生（createTrip 已先建立 meta），保底補上一筆避免資料遺失
                this.trips.push({
                    id,
                    title,
                    ownerId: 'local',
                    collaborators: [],
                    createdAt: now,
                    updatedAt: now
                })
            }
            this.saveIndex()
        },
        /** 建立一筆新的空白行程，回傳新行程的 id，呼叫端需自行接著呼叫 tripStore.loadData(id) 載入 */
        createTrip(title: string): string {
            const id = crypto.randomUUID()
            const now = new Date().toISOString()
            this.trips.push({
                id,
                title: title || '未命名行程',
                ownerId: 'local',
                collaborators: [],
                createdAt: now,
                updatedAt: now
            })
            this.activeTripId = id
            this.saveIndex()
            return id
        },
        renameTrip(id: string, title: string) {
            const meta = this.trips.find(t => t.id === id)
            if (meta) {
                meta.title = title
                meta.updatedAt = new Date().toISOString()
                this.saveIndex()
            }
        },
        /** 記下封存時間；null 是解除封存。雲端行程要先寫好雲端（services/archive.ts）才呼叫 */
        setArchived(id: string, at: string | null) {
            const meta = this.trips.find(t => t.id === id)
            if (!meta) return
            meta.archivedAt = at || undefined
            this.saveIndex()
        },
        /** 記下這是哪個邀請的離線版；null 是當成自己的一趟 */
        setOffline(id: string, from: TripMeta['offline'] | null) {
            const meta = this.trips.find(t => t.id === id)
            if (!meta) return
            meta.offline = from || undefined
            this.saveIndex()
        },
        /** 刪除一筆行程（含其 localStorage 資料；keepData 只從清單拿掉，給回收桶用）。若刪除的是當前作用中的行程，會切到清單中的第一筆 */
        deleteTrip(id: string, keepData = false) {
            const meta = this.trips.find(t => t.id === id)
            // 本機行程至少保留一筆；雲端行程（已從雲端刪除）可以刪到清單空掉，會自動補一筆空白本機行程
            if (!meta || (this.trips.length <= 1 && !meta.cloud)) return

            this.trips = this.trips.filter(t => t.id !== id)
            if (!keepData) this.dropData(id)

            if (this.activeTripId === id) {
                this.activeTripId = this.trips[0]?.id || LEGACY_TRIP_ID
            }
            this.ensureActive()
            this.saveIndex()
        },
        /** 清掉一趟存在這台裝置的內容 */
        dropData(id: string) {
            localStorage.removeItem(getTripStorageKey(id))
            localStorage.removeItem(EXAMPLE_MARK_PREFIX + id)
            localStorage.removeItem(LANDMARK_KEY_PREFIX + id)
        },
        /** 記下「這份行程是剛載入的範例」。範例標示一直留著，內容的指紋用來看有沒有改過 */
        markExample(id: string) {
            const meta = this.trips.find(t => t.id === id)
            if (meta) { meta.example = true; this.saveIndex() }
            const raw = localStorage.getItem(getTripStorageKey(id))
            if (raw) localStorage.setItem(EXAMPLE_MARK_PREFIX + id, hashString(raw))
        },
        /** 沒改過的範例行程（每台裝置都有一份，不需要上傳） */
        isPristineExample(id: string): boolean {
            const mark = localStorage.getItem(EXAMPLE_MARK_PREFIX + id)
            const raw = localStorage.getItem(getTripStorageKey(id))
            if (!raw) return false
            if (mark) return hashString(raw) === mark
            // 舊版建立的範例沒有標記：內容（標題、每天的行程點）跟範例一模一樣也算
            return looksLikeUntouchedExample(raw)
        },
        /** 範例行程，改過也算：不列入護照、圖鑑、下一趟，也不提醒上傳。上傳到雲端就是真的要用，照一般行程算 */
        isExample(id: string): boolean {
            const meta = this.trips.find(t => t.id === id)
            return (!!meta?.example && !meta.cloud) || this.isPristineExample(id)
        },
        /** 整趟換成別的內容（匯入備份）：已經不是範例了 */
        unmarkExample(id: string) {
            const meta = this.trips.find(t => t.id === id)
            if (meta?.example) { delete meta.example; this.saveIndex() }
        },
        /** 本機行程上傳到雲端後換成雲端 id（保留在清單中的位置） */
        replaceWithCloudTrip(oldId: string, meta: TripMeta) {
            // 上傳過程中，雲端行程清單的即時監聽可能已經先把這個新 id 加進清單：先拿掉，避免同一個行程出現兩次
            this.trips = this.trips.filter(t => t.id !== meta.id || t.id === oldId)
            const idx = this.trips.findIndex(t => t.id === oldId)
            if (idx === -1) this.trips.push(meta)
            else this.trips.splice(idx, 1, meta)
            if (this.activeTripId === oldId) this.activeTripId = meta.id
            this.saveIndex()
        },
        /** 登入後把雲端上「我參加的行程」併進清單：新增沒有的、更新標題與角色、移除已經沒權限的 */
        mergeCloudTrips(list: TripMeta[]) {
            const ids = new Set(list.map(t => t.id))
            const removed = this.trips.filter(t => t.cloud && !ids.has(t.id)).map(t => t.id)
            this.trips = this.trips.filter(t => !t.cloud || ids.has(t.id))
            // 保險：清單裡同一個 id 只留第一筆
            const seen = new Set<string>()
            this.trips = this.trips.filter(t => (seen.has(t.id) ? false : (seen.add(t.id), true)))
            for (const remote of list) {
                if (this.uploadingIds.includes(remote.id)) continue
                const existing = this.trips.find(t => t.id === remote.id)
                if (existing) Object.assign(existing, remote)
                else this.trips.push(remote)
            }
            removed.forEach(id => { localStorage.removeItem(getTripStorageKey(id)); localStorage.removeItem(LANDMARK_KEY_PREFIX + id) })
            this.ensureActive()
            this.saveIndex()
            return removed
        },
        /** 登出：清掉這台裝置上的雲端行程快取（雲端資料不受影響），只留本機行程 */
        removeCloudTrips() {
            this.trips.filter(t => t.cloud).forEach(t => { localStorage.removeItem(getTripStorageKey(t.id)); localStorage.removeItem(LANDMARK_KEY_PREFIX + t.id) })
            this.trips = this.trips.filter(t => !t.cloud)
            this.trash = this.trash.filter(t => !t.cloud)
            this.ensureActive()
            this.saveIndex()
        },
        /** 清單空了就補一筆本機行程，作用中的行程不在清單裡就切到第一筆 */
        ensureActive() {
            if (this.trips.length === 0) {
                const now = new Date().toISOString()
                this.trips.push({ id: crypto.randomUUID(), title: '我的行程', ownerId: 'local', collaborators: [], createdAt: now, updatedAt: now })
            }
            if (!this.trips.some(t => t.id === this.activeTripId)) {
                this.activeTripId = this.trips[0].id
            }
        },
        setActiveTrip(id: string) {
            if (this.trips.some(t => t.id === id)) {
                this.activeTripId = id
                this.saveIndex()
            }
        }
    }
})
