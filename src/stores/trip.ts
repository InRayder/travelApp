import { bindLeg, forEachLeg, setLegFare } from '../utils/passLegs'
import { defineStore } from 'pinia'
import { validateDaySchedule } from '../utils/TimeAdjustmentUtil'
import { useTripListStore, getTripStorageKey, LEGACY_TRIP_ID } from './tripList'
import { DEFAULT_AI_MODEL } from '../services/aiModels'
import {
    createDefaultCategories,
    createDefaultChecklists,
    createDefaultCurrencies,
    createDefaultSettings
} from './tripCore/defaults'
import { formatDayDateStr, recalculateDayStrings, sortEventsByTime } from './tripCore/dates'
import type { TripCopy } from '../utils/copyTrip'
import { normalizeSavedTrip, parseImportJson, sanitizeImportedTrip } from './tripCore/migrations'
import { seedDisplay } from '../services/displayPrefs'
import { loadDeviceAiSettings, resolveAiSettings, saveDeviceAiSettings, stripAiSettings } from './tripCore/deviceAi'
import { isSharedList, isSharedText, joinLists, SHARED_PREP, SHARED_PREP_NAME, splitLists, type MyLists } from '../utils/listSplit'
import { saveHooks } from './tripCore/saveHooks'
import { useNotificationStore } from './notification'
import { taskOf } from '../data/countdownTasks'
import { PRE_TRIP, type PreTrip } from '../utils/preTrip'
import { budgetStatus, crossedBudget } from '../utils/budget'
import { withRates } from '../utils/rates'
import { mergeExpense } from '../utils/expenseMerge'
import { mergeStop } from '../utils/tripMerge'
import { addClash } from '../services/expenseClash'
import { migrateTravelers, newTravelerId, resolveTravelerId, travelerList, usesTraveler, type TravelerRef } from '../utils/travelers'
import { DESTINATION_PRESETS, findPreset, resolveDestination, type ResolvedDestination } from '../data/destinations'
import { guessDestination } from '../utils/guessDestination'
import { cleanLastTrain } from '../utils/lastTrain'
import type { TripSnapshot } from './tripCore/cloudDocs'
import type { TripParts } from '../utils/tripProposal'
import type { ChecklistCategory,
    Guide,
    TransportPass,
    Event,
    Day,
    DayHighlight,
    LastTrain,
    Expense,
    Currency,
    Settings,
    Destination,
    TripState,
    SettlementLock
} from './types'

let lastReadOnlyNotice = 0
function notifyReadOnly(msg: string) {
    if (Date.now() - lastReadOnlyNotice < 2000) return
    lastReadOnlyNotice = Date.now()
    useNotificationStore().add(msg, 'warning')
}

// Re-export types for external use
export type {
    Guide,
    TransportPass,
    TransportSchedule,
    Transport,
    Event,
    Day,
    Expense,
    Currency,
    Settings,
    Category,
    ChecklistItem,
    ChecklistCategory,
    TripState,
    TripMeta
} from './types'
export { useTripListStore, getTripStorageKey, LEGACY_TRIP_ID } from './tripList'

// Import data from dedicated files
import { DEFAULT_GUIDES } from '../data/defaultGuides'
import { EXAMPLE_TRIP } from '../data/exampleTrip'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))


export const useTripStore = defineStore('trip', {
    state: (): TripState => ({
        id: LEGACY_TRIP_ID,
        ownerId: 'local',
        collaborators: [],
        title: '東京五天四夜之旅',
        startDate: new Date().toISOString().slice(0, 10),
        settings: {
            currency: 'JPY',
            timeFormat: '24h',
            voiceURI: '',
            // AI 設定存在裝置上（見 tripCore/deviceAi.ts），一開始就讀進來，避免載入行程前的存檔把金鑰蓋掉
            aiSettings: loadDeviceAiSettings() || { apiKey: '', model: DEFAULT_AI_MODEL, customPrompt: '' }
        },
        travelers: ['我'],
        /** 旅伴 ID → 顯示名稱；空的表示舊資料（travelers 直接是名字） */
        travelerNames: {} as Record<string, string>,
        /** 結算鎖定（雲端行程由 cloudSync 從主文件帶入，不跟著內容同步上傳） */
        settlement: null as SettlementLock | null,
        days: [],
        checklists: [],
        myLists: null,
        hiddenLists: [],
        backups: [],
        expenses: [],
        passes: [],
        attractionGuides: {},
        currencies: EXAMPLE_TRIP.currencies || {},
        isOnboardingOpen: false,
        /** 是重看，不是第一次打開 */
        onboardingReplay: false,
        tour: '',
        isSettingsOpen: false,
        isAiAssistantOpen: false,
        // 空字串：手機版先顯示設定清單；有值：直接打開那一項
        settingsTab: '',
        settingsAt: '',
        transportConflictIds: [] as string[],
        eventConflictIds: [] as string[],
        categories: createDefaultCategories(),
        installPromptEvent: null as any // Store the beforeinstallprompt event
    }),
    getters: {
        /** 設定的目的地；沒設定就從行程內容猜，猜不到是 undefined */
        tripDestination(): Destination | undefined {
            return this.settings.destination || guessDestination({ title: this.title, days: this.days, currency: this.settings.currency })
        },
        /** 目前行程的目的地（沒設定也猜不到時視為日本） */
        destination(): ResolvedDestination {
            return resolveDestination(this.tripDestination)
        },
        /** 清單分成「我的」和「大家的」了嗎 */
        listsSplit(): boolean {
            return !!this.myLists || this.checklists.some(c => c.mine)
        },
        currentCurrency(): Currency {
            return this.currencies[this.settings.currency] || this.currencies['JPY']
        },
        /** 目前這個行程封存了沒：封存後大家只能看 */
        isArchived(): boolean {
            return !!useTripListStore().trips.find(t => t.id === this.id)?.archivedAt
        },
        /** 我在這個行程有沒有編輯權限，不管封存（本機行程、自己的雲端行程一律有）。封存後還能用的功能才看這個 */
        hasEditRole(): boolean {
            const meta = useTripListStore().trips.find(t => t.id === this.id)
            return !meta?.cloud || meta.role === 'owner' || meta.canEdit === true
        },
        /** 我在這個行程有沒有記帳權限，不管封存 */
        hasExpenseRole(): boolean {
            const meta = useTripListStore().trips.find(t => t.id === this.id)
            return !meta?.cloud || meta.role === 'owner' || meta.canExpense === true
        },
        /** 現在能不能改行程內容 */
        canEditTrip(): boolean {
            return !this.isArchived && this.hasEditRole
        },
        /** 現在能不能記帳 */
        canEditExpenses(): boolean {
            return !this.isArchived && this.hasExpenseRole
        },
        /** 旅伴清單（ID＋名稱）；舊資料的 ID 就是名字 */
        travelerList(): TravelerRef[] {
            return travelerList(this.travelers, this.travelerNames)
        },
        /** 旅伴 ID → 顯示名稱（舊資料或找不到時顯示原值） */
        nameOf(): (id: string) => string {
            const names = this.travelerNames
            const ids = this.travelers
            return (id: string) => names[resolveTravelerId(id, ids, names)] ?? id
        }
    },
    actions: {
        /** 封存的行程提示並回傳 false */
        guardArchived(): boolean {
            if (!this.isArchived) return true
            notifyReadOnly('這趟已經封存，只能看。要改的話請先解除封存')
            return false
        },
        /** 沒有編輯行程權限時提示並回傳 false */
        guardEdit(): boolean {
            if (!this.guardArchived()) return false
            if (this.canEditTrip) return true
            notifyReadOnly(this.canEditExpenses ? '你在這個行程只能記帳，不能修改行程內容' : '你在這個行程只能檢視，不能修改')
            return false
        },
        /** 沒有記帳權限時提示並回傳 false */
        guardExpense(): boolean {
            if (!this.guardArchived()) return false
            if (!this.canEditExpenses) {
                notifyReadOnly('你在這個行程沒有記帳權限')
                return false
            }
            if (this.settlement) {
                useNotificationStore().add('已經結算，記帳鎖住了；要修改請先到記帳頁「取消結算」', 'warning', 3500)
                return false
            }
            return true
        },
        /** 本機行程的結算鎖定（雲端行程改由 services/settlement 寫到主文件） */
        setLocalSettlement(lock: SettlementLock | null) {
            if (!this.hasExpenseRole) return
            this.settlement = lock
            this.persistLocal()
        },
        /** 我的清單自己都能改，大家的要有編輯權限 */
        guardList(mine?: boolean): boolean {
            return mine ? this.guardArchived() : this.guardEdit()
        },
        /** 找清單，不能改的回傳 undefined */
        openList(categoryId: string): ChecklistCategory | undefined {
            const category = this.checklists.find(c => c.id === categoryId)
            return category && this.guardList(category.mine) ? category : undefined
        },
        addChecklistItem(categoryId: string, text: string) {
            const category = this.openList(categoryId)
            if (!category) return
            category.items.push({ id: crypto.randomUUID(), text, checked: false })
            this.saveData()
        },
        toggleChecklistItem(categoryId: string, itemId: string) {
            const item = this.openList(categoryId)?.items.find(i => i.id === itemId)
            if (!item) return
            item.checked = !item.checked
            this.saveData()
        },
        /** 存整理好的「行前準備」或「共同準備」（utils/preTrip.ts），沒有這個分類就放在最前面 */
        setPreTrip(next: PreTrip, id = PRE_TRIP) {
            const mine = this.listsSplit && id === PRE_TRIP
            if (mine ? this.isArchived : !this.canEditTrip) return
            const category = this.checklists.find(c => c.id === id)
            if (category) category.items = next.items
            else if (next.items.length) {
                const made: ChecklistCategory = id === PRE_TRIP ? { id, name: '行前準備', items: next.items, ...(mine ? { mine } : {}) } : { id, name: SHARED_PREP_NAME, items: next.items, shared: true }
                if (id === PRE_TRIP) this.checklists.unshift(made)
                else this.checklists.splice(this.checklists.filter(c => c.mine).length, 0, made)
            }
            if (mine && this.myLists) this.myLists.handled = next.handled
            else this.settings.preTripTasks = next.handled
            this.saveData()
        },
        /** 行前準備的這一項出發前幾天放到今天頁（null 只留在清單） */
        setChecklistToday(itemId: string, today: number | null) {
            const category = this.checklists.find(c => (c.id === PRE_TRIP || c.id === SHARED_PREP) && c.items.some(i => i.id === itemId))
            const item = category && this.guardList(category.mine) && category.items.find(i => i.id === itemId)
            if (!item) return
            if (today === null) delete item.today
            else item.today = today
            this.saveData()
        },
        /** 智慧範本：一次加入多項，分類用名字找（沒有就新增），同名項目不重複。分成兩份時，全團辦一次的放大家的 */
        addChecklistTemplate(groups: { id?: string; name: string; items: string[] }[]): number {
            const split = this.listsSplit, key = (t: string) => t.replace(/\s/g, '')
            if (!this.guardList(split)) return 0
            const all = groups.flatMap(g => {
                if (!split || !this.canEditTrip) return [{ ...g, mine: split }]
                if (isSharedList(g)) return [{ ...g, mine: false }]
                const shared = g.id === PRE_TRIP ? g.items.filter(isSharedText) : []
                return [{ ...g, items: g.items.filter(t => !shared.includes(t)), mine: true }, { id: SHARED_PREP, name: SHARED_PREP_NAME, items: shared, mine: false }]
            })
            let added = 0
            for (const g of all) {
                if (!g.items.length) continue
                let category = this.checklists.find(c => !!c.mine === g.mine && ((g.id && c.id === g.id) || c.name === g.name))
                if (!category) {
                    category = { id: g.id || crypto.randomUUID(), name: g.name, items: [], ...(g.mine ? { mine: true as const } : split ? { shared: true as const } : {}) }
                    if (g.id === PRE_TRIP) this.checklists.unshift(category)
                    else this.checklists.push(category)
                    category = this.checklists.find(c => c.id === category!.id)!
                }
                for (const text of g.items) {
                    const task = g.id === PRE_TRIP || g.id === SHARED_PREP ? taskOf(text) : undefined
                    if (category.items.some(i => key(i.text) === key(text) || (task && taskOf(i.text) === task))) continue
                    category.items.push({ id: crypto.randomUUID(), text, checked: false })
                    added++
                }
            }
            if (added) this.saveData()
            return added
        },
        /** 指定誰帶（null 取消） */
        setChecklistOwner(categoryId: string, itemId: string, owner: string | null) {
            const item = this.openList(categoryId)?.items.find(i => i.id === itemId)
            if (!item) return
            if (owner) item.owner = owner
            else delete item.owner
            this.saveData()
        },
        deleteChecklistItem(categoryId: string, itemId: string) {
            const category = this.openList(categoryId)
            if (!category) return
            category.items = category.items.filter(i => i.id !== itemId)
            this.saveData()
        },
        /** 搬到另一份：我的 ↔ 大家的。放進同名的分類，行前準備對共同準備。回傳搬到哪個分類 */
        moveChecklistItem(categoryId: string, itemId: string): string {
            const from = this.checklists.find(c => c.id === categoryId), item = from?.items.find(i => i.id === itemId)
            if (!from || !item || !this.listsSplit || !this.guardEdit()) return ''
            const mine = !from.mine
            const [id, name] = from.id === PRE_TRIP ? [SHARED_PREP, SHARED_PREP_NAME] : from.id === SHARED_PREP ? [PRE_TRIP, '行前準備'] : ['', from.name]
            let to = this.checklists.find(c => !!c.mine === mine && (c.id === id || c.name === name))
            if (!to) {
                const made: ChecklistCategory = { id: id || crypto.randomUUID(), name, items: [], ...(mine ? { mine: true as const } : { shared: true as const }) }
                this.checklists.push(made)
                to = this.checklists[this.checklists.length - 1]
            }
            const moved = { ...item }
            if (mine) delete moved.owner
            if (to.items.some(i => i.id === moved.id)) moved.id = crypto.randomUUID()
            from.items = from.items.filter(i => i.id !== itemId)
            to.items.push(moved)
            this.saveData()
            return to.id
        },
        addChecklistCategory(name: string, mine = false) {
            if (!this.guardList(mine)) return
            this.checklists.push({ id: crypto.randomUUID(), name, items: [], ...(mine ? { mine: true as const } : this.listsSplit ? { shared: true as const } : {}) })
            this.saveData()
        },
        /** 加到「購物清單」分類（沒有就建一個；分成兩份時放我的），回傳加了幾項 */
        addShoppingItems(items: Array<{ text: string; link?: string }>, categoryName = '購物清單'): number {
            let category = this.checklists.find(c => c.name === categoryName)
            if (!this.guardList(category ? category.mine : this.listsSplit)) return 0
            if (!category) {
                this.checklists.push({ id: crypto.randomUUID(), name: categoryName, items: [], ...(this.listsSplit ? { mine: true as const } : {}) })
                category = this.checklists[this.checklists.length - 1]
            }
            const have = new Set(category.items.map(i => i.text.trim()))
            let added = 0
            for (const it of items) {
                const text = it.text.trim()
                if (!text || have.has(text)) continue
                have.add(text)
                category.items.push({ id: crypto.randomUUID(), text, checked: false, ...(it.link ? { link: it.link } : {}) })
                added++
            }
            this.saveData()
            return added
        },
        deleteChecklistCategory(id: string) {
            if (!this.openList(id)) return
            this.checklists = this.checklists.filter(c => c.id !== id)
            this.saveData()
        },
        /** 行程裡存的清單：不含我的，已經拿成我的那幾個原樣放回去 */
        rawLists(): ChecklistCategory[] {
            return this.myLists ? [...this.checklists.filter(c => !c.mine), ...this.hiddenLists] : this.checklists
        },
        /** 我的那一份；沒分是 null */
        myListsDoc(): MyLists | null {
            return this.myLists && { lists: this.checklists.filter(c => c.mine), handled: this.myLists.handled, seeds: this.myLists.seeds }
        },
        /** 行程裡的清單和我的合起來放進畫面 */
        putLists(raw: ChecklistCategory[], my: MyLists | null) {
            this.myLists = my && { handled: my.handled, seeds: my.seeds }
            const { lists, hidden } = my ? joinLists(raw, my) : { lists: raw, hidden: [] }
            this.checklists = lists
            this.hiddenLists = hidden
        },
        setMyLists(my: MyLists) {
            this.putLists(this.rawLists(), my)
        },
        /** 有其他人加入後，把一份清單分成兩份。keepTicks：打過的勾留給我（只有擁有者） */
        splitMyLists(keepTicks: boolean) {
            const raw = clone(this.rawLists()), { my, prep } = splitLists(raw, this.settings.preTripTasks || [], keepTicks)
            if (prep.length && !this.settings.sharedPrep && this.canEditTrip && !raw.some(c => c.id === SHARED_PREP)) {
                raw.push({ id: SHARED_PREP, name: SHARED_PREP_NAME, items: prep, shared: true })
                this.settings.sharedPrep = true
            }
            this.putLists(raw, my)
            this.saveData()
        },
        /** 新多出來的分類歸哪一份 */
        sortNewLists(lists: ChecklistCategory[]): ChecklistCategory[] {
            if (!this.listsSplit) return lists
            const had = new Set(this.checklists.map(c => c.id))
            return lists.map(c => had.has(c.id) || c.mine ? c : { ...c, ...(isSharedList(c) ? { shared: true as const } : { mine: true as const }) })
        },
        // Onboarding Actions
        checkOnboarding() {
            const seen = localStorage.getItem('has_seen_onboarding_v1')
            if (!seen) {
                this.onboardingReplay = false
                this.isOnboardingOpen = true
            } else if (localStorage.getItem('app_tour_v1') === 'pending') {
                // 影片看到一半就關掉，或登入時整頁重新載入：接著問要不要走一圈
                this.tour = 'ask'
            }
        },

        /** 開始播就算看過：中途關掉或跳去登入再回來，不會又從頭播 */
        markOnboardingSeen() {
            if (!localStorage.getItem('has_seen_onboarding_v1')) localStorage.setItem('app_tour_v1', 'pending')
            localStorage.setItem('has_seen_onboarding_v1', 'true')
        },

        completeOnboarding() {
            this.isOnboardingOpen = false
            this.markOnboardingSeen()
        },

        /** 從設定、使用說明重看 */
        openOnboarding() {
            this.onboardingReplay = true
            this.isOnboardingOpen = true
        },

        /** 第一次進 App（剛看完或跳過開場影片）才問，重看影片不會 */
        askTour() {
            if (localStorage.getItem('app_tour_v1') === 'pending') this.tour = 'ask'
        },
        /** 從使用說明、設定重看 */
        startTour() {
            this.tour = 'on'
        },
        endTour() {
            this.tour = ''
            localStorage.setItem('app_tour_v1', 'done')
        },

        loadData(tripId?: string) {
            const id = tripId || this.id || LEGACY_TRIP_ID
            this.id = id

            let saved = localStorage.getItem(getTripStorageKey(id))
            if (!saved && id === LEGACY_TRIP_ID) {
                // Migration: Check for old key (only applies to the original single-trip data)
                saved = localStorage.getItem('kyushu_trip_data_v7')
            }

            if (!saved) {
                // 雲端行程在這台裝置還沒有快取：先顯示空白，等雲端資料下載後由同步程式填入
                if (useTripListStore().trips.find(t => t.id === id)?.cloud) {
                    const meta = useTripListStore().trips.find(t => t.id === id)!
                    this.putLists([], saveHooks.readMine?.(id) ?? null)
                    this.applySnapshot({
                        title: meta.title, startDate: this.startDate, settings: stripAiSettings(createDefaultSettings()),
                        travelers: [], days: [], backups: [], expenses: [], passes: [], attractionGuides: {},
                        checklists: [], currencies: createDefaultCurrencies()
                    }, { persist: false })
                    return
                }
                this.loadExampleData()
                return
            }

            try {
                const data = normalizeSavedTrip(JSON.parse(saved))
                // 逐欄直接指定（不用物件版 $patch，避免巢狀物件與前一個行程的資料合併）
                this.ownerId = data.ownerId
                this.collaborators = data.collaborators
                this.title = data.title
                this.startDate = data.startDate
                this.settings = { ...data.settings, aiSettings: resolveAiSettings(data.settings.aiSettings) }
                if (!useTripListStore().isPristineExample(id)) seedDisplay(data.settings)
                this.travelers = data.travelers
                this.travelerNames = data.travelerNames || {}
                this.settlement = data.settlement || null
                this.days = data.days
                this.backups = data.backups
                this.expenses = data.expenses
                this.passes = data.passes
                this.attractionGuides = data.attractionGuides
                this.putLists(data.checklists, useTripListStore().trips.find(t => t.id === id)?.cloud ? saveHooks.readMine?.(id) ?? null : null)
                // 沒存幣別時沿用目前的值
                if (data.currencies) this.currencies = data.currencies
                // 本機行程：舊資料（旅伴記名字）直接轉成 ID。雲端行程由擁有者打開時轉（見 cloudSync）
                const list = useTripListStore()
                if (!list.trips.find(t => t.id === id)?.cloud) {
                    const pristine = list.isPristineExample(id)
                    const changed = [this.migrateTravelerIds(), this.dropTutorialGuide()].some(Boolean)
                    if (changed && pristine) list.markExample(id)
                }
            } catch (e) {
                console.error("Data load failed", e)
                this.loadExampleData()
            }
        },
        /** 目前行程的內容（不含 AI 設定），用於本機存檔與雲端同步 */
        toSnapshot(): TripSnapshot {
            return {
                title: this.title,
                startDate: this.startDate,
                settings: stripAiSettings(this.settings),
                travelers: this.travelers,
                travelerNames: this.travelerNames,
                days: this.days,
                backups: this.backups,
                expenses: this.expenses,
                passes: this.passes,
                attractionGuides: this.attractionGuides,
                checklists: this.rawLists(),
                currencies: this.currencies
            }
        },
        /**
         * 套用一份行程內容（雲端同步收到別台裝置的變更時使用）。
         * 只寫本機快取，不會再觸發上傳。
         */
        applySnapshot(snap: TripSnapshot, opts: { persist?: boolean } = {}) {
            const data = JSON.parse(JSON.stringify(snap)) as TripSnapshot
            this.title = data.title
            this.startDate = data.startDate
            this.settings = { ...(data.settings as Settings), aiSettings: this.settings.aiSettings }
            this.travelers = data.travelers
            this.travelerNames = data.travelerNames || {}
            this.days = data.days
            this.days.forEach(day => sortEventsByTime(day.events || (day.events = [])))
            this.backups = data.backups
            this.expenses = data.expenses
            this.passes = data.passes
            this.attractionGuides = data.attractionGuides
            this.putLists(data.checklists, this.myListsDoc())
            if (data.currencies && Object.keys(data.currencies).length) this.currencies = data.currencies
            if (opts.persist !== false) this.persistLocal()
        },
        saveData() {
            this.persistLocal()
            const my = this.myListsDoc()
            if (my) saveHooks.saveMine?.(this.id || LEGACY_TRIP_ID, my)
            saveHooks.afterSave?.(this.id || LEGACY_TRIP_ID)
        },
        /** 只寫本機 localStorage 與行程索引 */
        persistLocal() {
            const data = {
                id: this.id,
                ownerId: this.ownerId,
                collaborators: this.collaborators,
                days: this.days,
                backups: this.backups,
                expenses: this.expenses,
                travelers: this.travelers,
                travelerNames: this.travelerNames,
                settlement: this.settlement,
                passes: this.passes,
                attractionGuides: this.attractionGuides,
                // AI 設定（含金鑰）只存在裝置上，不寫進行程資料（行程會被匯出、同步、分享）
                settings: stripAiSettings(this.settings),
                title: this.title,
                startDate: this.startDate,
                currencies: this.currencies,
                checklists: this.rawLists()
            }
            saveDeviceAiSettings(this.settings.aiSettings)
            const id = this.id || LEGACY_TRIP_ID
            localStorage.setItem(getTripStorageKey(id), JSON.stringify(data))
            // 讓行程索引（列表用）的標題/更新時間跟著同步，供切換行程的 UI 顯示
            useTripListStore().touchTrip(id, this.title)
        },
        /** 建立一筆全新的空白行程資料（不同於 loadExampleData 的範例資料），供「新增行程」流程使用 */
        initBlankTrip(id: string, title: string) {
            const currentApiKey = this.settings.aiSettings?.apiKey || ''
            const currentModel = this.settings.aiSettings?.model || DEFAULT_AI_MODEL

            this.id = id
            this.ownerId = 'local'
            this.collaborators = []
            this.title = title || '未命名行程'
            this.startDate = new Date().toISOString().split('T')[0]
            this.days = []
            this.backups = []
            this.expenses = []
            this.settlement = null
            this.setFreshTravelers()
            this.passes = []
            this.attractionGuides = {}
            this.putLists([], null)
            this.settings = createDefaultSettings(currentApiKey, currentModel)
            this.currencies = createDefaultCurrencies()
            this.saveData()
        },
        /**
         * AI 開新行程精靈：把採用的內容寫進剛建立的空白行程。
         * days 長度就是天數，沒採用的那天傳空陣列（留一天空白自己排）。
         */
        applyPlannedTrip(plan: { startDate: string; destination?: Destination; days: Event[][]; guides: Record<string, Guide>; travelerCount?: number }) {
            this.startDate = plan.startDate
            if (plan.destination) this.setDestination(plan.destination)
            this.days = plan.days.map((events, i) => ({ dateStr: formatDayDateStr(plan.startDate, i), events: clone(events) }))
            this.days.forEach(day => sortEventsByTime(day.events))
            this.attractionGuides = { ...this.attractionGuides, ...clone(plan.guides) }
            const extra = Math.min(Math.max((plan.travelerCount || 1) - this.travelers.length, 0), 9)
            for (let i = 0; i < extra; i++) {
                const id = newTravelerId()
                this.travelers.push(id)
                this.travelerNames[id] = `旅伴${this.travelers.length}`
            }
            this.saveData()
        },
        /** 複製行程：寫進剛建立的空白行程（utils/copyTrip.ts 已經挑過、和原本那趟分開） */
        applyCopiedTrip(copy: TripCopy) {
            if (copy.destination) this.setDestination(copy.destination)
            this.settings.currency = copy.currency
            if (copy.currencies) this.currencies = copy.currencies
            this.startDate = copy.startDate
            this.days = copy.days.map((events, i) => ({ dateStr: formatDayDateStr(copy.startDate, i), events }))
            this.backups = copy.backups
            this.passes = copy.passes
            this.attractionGuides = copy.guides
            this.checklists = copy.checklists
            this.saveData()
        },
        /**
         * 在空白的天用 AI 生成行程：把採用的天補進目前的行程。
         * 已經有行程的天一律不動（排的時候是空的、補進來前被別人加了東西也跳過）；
         * 行程還沒有任何一天時，依 startDate 建立天數。攻略卡只加新的，同名的不覆蓋。
         */
        fillPlannedDays(plan: { startDate?: string; destination?: Destination; days: (Event[] | null)[]; guides: Record<string, Guide>; dayCount?: number }): { filled: number; skipped: number } {
            if (!this.guardEdit()) return { filled: 0, skipped: 0 }
            if (!this.days.length && plan.startDate) this.startDate = plan.startDate
            if (plan.destination && !this.settings.destination) this.setDestination(plan.destination)
            const addDay = () => this.days.push({ dateStr: formatDayDateStr(this.startDate, this.days.length), events: [] })
            while (this.days.length < (plan.dayCount || 0)) addDay()
            let filled = 0, skipped = 0
            plan.days.forEach((events, i) => {
                if (!events?.length) return
                while (this.days.length <= i) addDay()
                const day = this.days[i]
                if (day.events?.length) { skipped++; return }
                day.events = clone(events)
                sortEventsByTime(day.events)
                filled++
            })
            const fresh = Object.fromEntries(Object.entries(plan.guides).filter(([k]) => !this.attractionGuides[k]))
            this.attractionGuides = { ...this.attractionGuides, ...clone(fresh) }
            this.saveData()
            return { filled, skipped }
        },
        loadExampleData() {
            const sourceData = EXAMPLE_TRIP

            this.ownerId = 'local'
            this.collaborators = []
            this.days = clone(sourceData.days || [])
            this.backups = clone(sourceData.backups || [])
            this.expenses = clone(sourceData.expenses || [])
            this.settlement = null
            this.travelers = clone(sourceData.travelers || ['我'])
            this.travelerNames = {}
            this.passes = clone(sourceData.passes || [])
            this.attractionGuides = clone(sourceData.attractionGuides || DEFAULT_GUIDES)
            this.settings = { ...createDefaultSettings(), ...sourceData.settings }
            if (!this.settings.currency) this.settings.currency = 'JPY'
            this.settings.aiSettings = resolveAiSettings(this.settings.aiSettings)

            this.title = sourceData.title || 'Easy Trip'
            this.startDate = sourceData.startDate || '2025-09-10'
            this.currencies = createDefaultCurrencies()
            this.putLists(sourceData.checklists ? clone(sourceData.checklists) : createDefaultChecklists(), null)

            // Initialize default data with default currency and IDs
            this.days.forEach(day => {
                day.events.forEach(event => {
                    if (!event.currency) event.currency = 'JPY'
                    if (!event.id) event.id = crypto.randomUUID()
                })
            })
            this.backups.forEach(backup => {
                if (!backup.id) backup.id = crypto.randomUUID()
            })

            this.migrateTravelerIds(false)
            this.saveData()
            useTripListStore().markExample(this.id || LEGACY_TRIP_ID)
        },
        clearData() {
            // Preserve API Key
            const currentApiKey = this.settings.aiSettings?.apiKey || ''

            this.days = []
            this.backups = []
            this.expenses = []
            this.settlement = null
            this.setFreshTravelers()
            this.passes = []
            this.attractionGuides = {}
            this.settings = createDefaultSettings(currentApiKey)
            this.title = '我的行程'
            this.startDate = new Date().toISOString().split('T')[0]
            this.currencies = createDefaultCurrencies()
            this.saveData()
        },
        updateSettings(newSettings: Partial<Settings>) {
            if (Object.keys(newSettings).some(k => k !== 'aiSettings') && !this.guardEdit()) return
            this.settings = { ...this.settings, ...newSettings }
            this.saveData()
        },
        updateTripInfo(title: string, startDate: string) {
            if (!this.guardEdit()) return
            this.title = title
            this.startDate = startDate

            recalculateDayStrings(this.days, startDate)
            this.saveData()
        },
        /** 「今天」頁的回顧：記下這天最喜歡的一站（null 清掉） */
        setDayHighlight(dayIndex: number, highlight: DayHighlight | null) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (!day) return
            if (highlight && highlight.title.trim()) day.highlight = { title: highlight.title.trim(), ...(highlight.note?.trim() ? { note: highlight.note.trim() } : {}) }
            else delete day.highlight
            this.saveData()
        },
        /** 這天回住宿的末班車（null 清掉） */
        setDayLastTrain(dayIndex: number, lastTrain: LastTrain | null) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (!day) return
            const clean = cleanLastTrain(lastTrain)
            if (clean) day.lastTrain = clean
            else delete day.lastTrain
            this.saveData()
        },
        addDay() {
            if (!this.guardEdit()) return
            const newDay: Day = {
                dateStr: formatDayDateStr(this.startDate, this.days.length),
                events: []
            }

            this.days.push(newDay)
            this.saveData()
        },
        /**
         * 刪除指定天數，該天的行程會移至備案
         * @param dayIndex 要刪除的天數索引
         */
        removeDay(dayIndex: number) {
            if (!this.guardEdit()) return
            if (dayIndex < 0 || dayIndex >= this.days.length) return
            if (this.days.length <= 1) return // 至少保留一天

            const dayToRemove = this.days[dayIndex]

            // 將該天的行程移至備案
            if (dayToRemove.events && dayToRemove.events.length > 0) {
                this.backups.push(...dayToRemove.events)
            }

            // 刪除該天
            this.days.splice(dayIndex, 1)

            // 重新計算日期字串
            this.recalculateDayStrings()

            this.saveData()
        },
        /**
         * 重新計算所有天數的日期字串
         */
        recalculateDayStrings() {
            recalculateDayStrings(this.days, this.startDate)
        },
        /** 新行程：一位叫「我」的旅伴 */
        setFreshTravelers() {
            const id = newTravelerId()
            this.travelers = [id]
            this.travelerNames = { [id]: '我' }
        },
        /**
         * 舊資料（旅伴記名字）轉成 ID 格式，記帳與代填收款帳號一起換成 ID。
         * 已經是 ID 格式時只把殘留的名字（例如舊版 App 寫進來的）對應回 ID。回傳有沒有改。
         */
        migrateTravelerIds(save = true): boolean {
            const r = migrateTravelers({
                travelers: this.travelers, travelerNames: this.travelerNames,
                expenses: this.expenses, paymentAccounts: this.settings.paymentAccounts
            })
            if (r.changed) {
                this.travelers = r.travelers
                this.travelerNames = r.travelerNames || {}
                this.expenses = r.expenses
                if (r.paymentAccounts) this.settings.paymentAccounts = r.paymentAccounts
            }
            // 清單「誰帶」記的是旅伴 ID；範例或舊資料寫名字的也換成 ID
            let owners = false
            this.checklists.forEach(c => c.items.forEach(i => {
                if (!i.owner) return
                const id = resolveTravelerId(i.owner, this.travelers, this.travelerNames)
                if (id !== i.owner) { i.owner = id; owners = true }
            }))
            if (!r.changed && !owners) return false
            if (save) this.saveData()
            return true
        },
        /** 以前範例附的「AI 智能匯入教學」不是真的地點，現在看使用說明就好：存在行程裡的也拿掉。回傳有沒有拿掉 */
        dropTutorialGuide(): boolean {
            const key = 'AI 智能匯入教學', g = this.attractionGuides[key]
            if (!g || (g.id !== 'guide_ai_tutorial' && g.location?.name !== 'Easy Trip AI')) return false
            delete this.attractionGuides[key]
            this.saveData()
            return true
        },
        /** 新增旅伴，回傳新的 ID；名字重複或空白時回傳空字串 */
        addTraveler(name: string): string {
            if (!this.guardEdit()) return ''
            const clean = name.trim()
            if (!clean || this.travelerList.some(t => t.name === clean)) return ''
            this.migrateTravelerIds(false)
            const id = newTravelerId(this.travelers)
            this.travelers = [...this.travelers, id]
            this.travelerNames = { ...this.travelerNames, [id]: clean }
            this.saveData()
            return id
        },
        /** 改旅伴名稱：只改顯示名稱，記帳與綁定都記 ID 不受影響 */
        renameTraveler(id: string, newName: string, opts: { skipGuard?: boolean } = {}): boolean {
            if (!opts.skipGuard && !this.guardEdit()) return false
            const next = newName.trim()
            if (!next || !this.travelers.includes(id) || this.nameOf(id) === next) return false
            if (this.travelerList.some(t => t.id !== id && t.name === next)) {
                useNotificationStore().add(`已經有叫「${next}」的旅伴了`, 'error', 3000)
                return false
            }
            this.travelerNames = { ...this.travelerNames, [id]: next }
            this.saveData()
            return true
        },
        removeTraveler(id: string) {
            if (!this.guardEdit()) return
            if (this.travelers.length <= 1) return
            // 刪掉後帳還在，結算會變成要轉給一個沒有名字的人
            const used = this.expenses.filter(e => usesTraveler(e, id)).length
            if (used || this.settlement?.transfers.some(t => t.from === id || t.to === id)) {
                useNotificationStore().add(`${this.nameOf(id)}還有 ${used} 筆記帳，先到記帳頁把付款人和分攤改掉，才能刪除`, 'warning', 6000)
                return
            }
            this.travelers = this.travelers.filter(t => t !== id)
            const { [id]: _removed, ...rest } = this.travelerNames
            this.travelerNames = rest
            this.saveData()
        },
        addPass(pass: Omit<TransportPass, 'id'>) {
            if (!this.guardEdit()) return
            const newPass: TransportPass = {
                id: crypto.randomUUID(),
                ...pass
            }
            this.passes.push(newPass)
            this.saveData()
            return newPass.id
        },
        updatePass(id: string, patch: Partial<Omit<TransportPass, 'id'>>) {
            if (!this.guardEdit()) return
            const pass = this.passes.find(p => p.id === id)
            if (!pass) return
            const priced = (pass.price || 0) > 0
            Object.assign(pass, patch)
            // 補上或拿掉票價時，已綁定的交通段跟著改成「票券包含」或「自己付」
            if (priced !== (pass.price || 0) > 0) {
                forEachLeg(this.days, (e, t) => { if (t.passId === id) bindLeg(e, t, id, this.passes) })
            }
            this.saveData()
        },
        removePass(id: string) {
            if (!this.guardEdit()) return
            this.passes = this.passes.filter(p => p.id !== id)
            // 解除綁定，票價還原成單買
            forEachLeg(this.days, (e, t) => { if (t.passId === id) bindLeg(e, t, undefined, this.passes) })
            this.saveData()
        },
        /** 這張票券改成剛好綁定這些交通段（其他原本綁它的會解除） */
        bindPassLegs(passId: string, keys: string[]) {
            if (!this.guardEdit()) return
            const on = new Set(keys)
            forEachLeg(this.days, (e, t, key) => {
                if (on.has(key)) bindLeg(e, t, passId, this.passes)
                else if (t.passId === passId) bindLeg(e, t, undefined, this.passes)
            })
            this.saveData()
        },
        /** 補上交通段的單買票價 */
        setLegFares(fares: { key: string; fare: number; ai?: boolean }[]) {
            if (!this.guardEdit()) return
            const map = new Map(fares.map(f => [f.key, f]))
            forEachLeg(this.days, (e, t, key) => {
                const f = map.get(key)
                if (f) setLegFare(e, t, f.fare, !!f.ai)
            })
            this.saveData()
        },
        addEvent(dayIndex: number, event: Event) {
            if (!this.guardEdit()) return
            this.days[dayIndex].events.push(event)
            sortEventsByTime(this.days[dayIndex].events)
            this.validateConflicts(dayIndex)
            this.saveData()
        },
        adjustEventTime(dayIndex: number, eventId: string, newTime: string) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (day) {
                const event = day.events.find(e => e.id === eventId)
                if (event) {
                    event.time = newTime
                    sortEventsByTime(day.events)
                    this.validateConflicts(dayIndex)
                    this.saveData()
                }
            }
        },
        validateConflicts(dayIndex: number) {
            const events = this.days[dayIndex].events
            const { transportConflicts, eventConflicts } = validateDaySchedule(events)
            this.transportConflictIds = transportConflicts
            this.eventConflictIds = eventConflicts
        },
        /** @param base 打開編輯視窗時的樣子：旅伴在這段時間改過的欄位才不會被蓋掉 */
        updateEvent(dayIndex: number, eventId: string, updatedEvent: Partial<Event>, base?: Event | null) {
            if (!this.guardEdit()) return
            if (base && !this.days[dayIndex]?.events.some(e => e.id === eventId)) {
                // 旅伴把這站搬到別天，或拿掉了
                dayIndex = this.days.findIndex(d => d.events.some(e => e.id === eventId))
                if (dayIndex < 0) return void useNotificationStore().add('這站剛被旅伴拿掉了，你的修改沒有存', 'warning', 6000)
            }
            const day = this.days[dayIndex]
            if (day) {
                const eventIndex = day.events.findIndex(e => e.id === eventId)
                if (eventIndex !== -1) {
                    const now = day.events[eventIndex]
                    const merged: Event = base ? mergeStop(base, { ...base, ...updatedEvent }, now) : { ...now, ...updatedEvent }
                    // 明確設成 undefined 的欄位（例如預訂改回「不用訂」）要真的拿掉
                    if (!base) for (const [k, v] of Object.entries(updatedEvent)) if (v === undefined) delete (merged as unknown as Record<string, unknown>)[k]
                    // 換了地點，給司機看的當地地址是舊地方的
                    const old = day.events[eventIndex]
                    const moved = merged.location !== old.location || merged.lat !== old.lat || merged.lng !== old.lng
                    if (moved && JSON.stringify(merged.local) === JSON.stringify(old.local)) delete merged.local
                    day.events[eventIndex] = merged
                    sortEventsByTime(day.events)
                    this.validateConflicts(dayIndex)
                    this.saveData()
                }
            }
        },
        /** 設定目的地；預設清單的國家會順便把幣別加進來並設成預設幣別 */
        setDestination(dest: Destination) {
            if (!this.guardEdit()) return
            const preset = findPreset(dest.id)
            const destination: Destination = preset
                ? { id: preset.id, country: preset.country, city: (dest.city || '').trim(), language: preset.language, languageName: preset.languageName }
                : { id: 'custom', country: dest.country.trim(), city: (dest.city || '').trim(), language: dest.language || 'en-US', languageName: dest.languageName || '英語' }
            const settings: Settings = { ...this.settings, destination }
            if (preset) {
                if (!this.currencies[preset.currency]) this.currencies[preset.currency] = { ...preset.currencyInfo }
                settings.currency = preset.currency
            }
            this.settings = settings
            this.saveData()
        },
        updateCurrencyRate(code: string, rate: number) {
            if (!this.guardEdit()) return
            if (this.settlement) {
                useNotificationStore().add('已經結算，匯率不能再改；要改請先「取消結算」', 'warning', 3500)
                return
            }
            if (this.currencies[code]) {
                const { at: _at, ...rest } = this.currencies[code]
                this.currencies[code] = { ...rest, rate, manual: true }
                this.saveData()
            }
        },
        /** 換上查到的匯率（services/rates）；自己填過的由呼叫的人先擋 */
        applyRates(date: string, rates: Record<string, number>) {
            if (!this.canEditTrip) return
            const next = withRates(this.currencies, date, rates)
            if (!next) return
            this.currencies = next
            this.saveData()
        },
        /** 自動找到的封面圖：一次寫入多篇（只補還沒有圖的） */
        setGuideImages(images: Record<string, { url: string; credit: string; page: string }>) {
            if (!this.canEditTrip) return
            let changed = false
            for (const [key, img] of Object.entries(images)) {
                const g = this.attractionGuides[key]
                if (!g || g.thumbnail_url) continue
                g.thumbnail_url = img.url
                g.thumbnail_credit = img.credit
                g.thumbnail_page = img.page
                changed = true
            }
            if (changed) this.saveData()
        },
        updateGuide(newTitle: string, data: Guide, oldTitle?: string) {
            if (!this.guardEdit()) return
            if (newTitle && data) {
                // 1. If renaming, delete old key
                if (oldTitle && oldTitle !== newTitle && this.attractionGuides[oldTitle]) {
                    delete this.attractionGuides[oldTitle]
                }

                // 2. Update Store with new title
                this.attractionGuides[newTitle] = JSON.parse(JSON.stringify(data))
                this.saveData()
            }
        },
        setSettingsOpen(isOpen: boolean, tab: string = '', at: string = '') {
            this.isSettingsOpen = isOpen
            if (isOpen) {
                this.settingsTab = tab
                this.settingsAt = at
            }
        },
        setInstallPrompt(event: any) {
            this.installPromptEvent = event
        },
        clearInstallPrompt() {
            this.installPromptEvent = null
        },

        // ============================================
        // Backup CRUD Actions (封裝備案操作)
        // ============================================
        addBackup(backup: Event) {
            if (!this.guardEdit()) return
            const newBackup = { ...backup }
            if (!newBackup.id) newBackup.id = crypto.randomUUID()
            this.backups.push(newBackup)
            this.saveData()
        },
        removeBackup(index: number) {
            if (!this.guardEdit()) return
            if (index >= 0 && index < this.backups.length) {
                this.backups.splice(index, 1)
                this.saveData()
            }
        },
        updateBackup(index: number, data: Event, base?: Event | null) {
            if (!this.guardEdit()) return
            if (base?.id) index = this.backups.findIndex(b => b.id === base.id)
            if (index >= 0 && index < this.backups.length) {
                this.backups[index] = base ? mergeStop(base, { ...data }, this.backups[index]) : { ...data }
                this.saveData()
            } else if (base) useNotificationStore().add('這個備案剛被旅伴拿掉了，你的修改沒有存', 'warning', 6000)
        },
        promoteBackupToEvent(backupIndex: number, dayIndex: number, eventData: Event) {
            if (!this.guardEdit()) return
            if (backupIndex >= 0 && backupIndex < this.backups.length) {
                // Ensure day exists
                while (this.days.length <= dayIndex) {
                    this.addDay()
                }
                // Add event to day
                const newEvent = { ...eventData }
                if (!newEvent.id) newEvent.id = crypto.randomUUID()
                this.days[dayIndex].events.push(newEvent)
                sortEventsByTime(this.days[dayIndex].events)
                // Remove from backups
                this.backups.splice(backupIndex, 1)
                this.validateConflicts(dayIndex)
                this.saveData()
            }
        },

        // ============================================
        // Event CRUD Actions (封裝事件操作)
        // ============================================
        insertEvent(dayIndex: number, eventData: Event, insertIndex?: number) {
            if (!this.guardEdit()) return
            // Ensure day exists
            while (this.days.length <= dayIndex) {
                this.addDay()
            }
            const newEvent = { ...eventData }
            if (!newEvent.id) newEvent.id = crypto.randomUUID()

            if (insertIndex !== undefined && insertIndex >= 0) {
                this.days[dayIndex].events.splice(insertIndex, 0, newEvent)
            } else {
                this.days[dayIndex].events.push(newEvent)
            }
            sortEventsByTime(this.days[dayIndex].events)
            this.validateConflicts(dayIndex)
            this.saveData()
        },
        removeEvent(dayIndex: number, eventId: string) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (day) {
                const index = day.events.findIndex(e => e.id === eventId)
                if (index !== -1) {
                    day.events.splice(index, 1)
                    this.validateConflicts(dayIndex)
                    this.saveData()
                }
            }
        },
        /**
         * AI 現場重排：換掉這天的部分行程（replacedIds），拿掉的放進備案。
         * 回傳套用前的快照，給「復原」用。
         */
        applyReplan(dayIndex: number, replacedIds: string[], events: Event[], removed: Event[]): { events: Event[]; backups: Event[] } | null {
            if (!this.guardEdit()) return null
            const day = this.days[dayIndex]
            if (!day) return null
            const before = { events: clone(day.events), backups: clone(this.backups) }
            const ids = new Set(replacedIds)
            day.events = [...day.events.filter(e => !ids.has(e.id || '')), ...clone(events)]
            sortEventsByTime(day.events)
            this.backups.push(...clone(removed))
            this.validateConflicts(dayIndex)
            this.saveData()
            return before
        },
        /** 復原 applyReplan */
        undoReplan(dayIndex: number, snapshot: { events: Event[]; backups: Event[] }) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (!day) return
            day.events = clone(snapshot.events)
            this.backups = clone(snapshot.backups)
            this.validateConflicts(dayIndex)
            this.saveData()
        },
        /** 雨天對調：換掉幾天的站和備案。回傳原本的內容，給「復原」用 */
        replaceStops(days: Day[], backups: Event[]): { days: Day[]; backups: Event[] } | null {
            if (!this.guardEdit()) return null
            const before = { days: clone(this.days), backups: clone(this.backups) }
            this.days = clone(days)
            this.backups = clone(backups)
            this.days.forEach((d, i) => { sortEventsByTime(d.events); this.validateConflicts(i) })
            this.saveData()
            return before
        },
        /** 套用 Claude 提的修改：站、備案、攻略、清單、票券一次換掉，只存一次。回傳原本的內容，給「復原」用 */
        replaceParts(next: TripParts): TripParts | null {
            const before = { attractionGuides: clone(this.attractionGuides), checklists: clone(this.checklists), passes: clone(this.passes) }
            if (!this.guardEdit()) return null
            this.attractionGuides = clone(next.attractionGuides)
            this.checklists = this.sortNewLists(clone(next.checklists))
            this.passes = clone(next.passes)
            return { ...before, ...this.replaceStops(next.days, next.backups)! }
        },
        moveEventToBackup(dayIndex: number, eventId: string) {
            if (!this.guardEdit()) return
            const day = this.days[dayIndex]
            if (day) {
                const index = day.events.findIndex(e => e.id === eventId)
                if (index !== -1) {
                    const [event] = day.events.splice(index, 1)
                    this.backups.push(event)
                    this.validateConflicts(dayIndex)
                    this.saveData()
                }
            }
        },

        // ============================================
        // Expense CRUD Actions (封裝支出操作)
        // ============================================
        /** 回傳有沒有記進去（沒權限、已結算時是 false） */
        addExpenseRecord(expense: Expense): boolean {
            if (!this.guardExpense()) return false
            const newExpense = { ...expense }
            // 同一筆送兩次（例如連點儲存）只記一次
            if (newExpense.id && this.expenses.some(e => e.id === newExpense.id)) return true
            if (!newExpense.id) newExpense.id = crypto.randomUUID()
            const base = this.currencies[this.settings.currency] ? this.settings.currency : 'JPY'
            const before = budgetStatus(this.settings.budget, this.expenses, base, this.currencies)
            this.expenses.push(newExpense)
            this.saveData()
            // 行前預算：這筆讓類別或總預算超支時提示
            const crossed = crossedBudget(before, budgetStatus(this.settings.budget, this.expenses, base, this.currencies), newExpense.category)
            if (crossed) {
                const name = crossed.id === 'total' ? '總預算' : `${this.categories.find(c => c.id === crossed.id)?.name || crossed.id}預算`
                const sym = this.currencies[base]?.symbol || ''
                useNotificationStore().add(`${name}超支了 ${sym}${Math.round(crossed.over).toLocaleString()}`, 'warning', 7000)
            }
            return true
        },
        /**
         * 用 id 找記帳來改：共用行程裡別人新增或刪除記帳時陣列順序會變，
         * 用打開視窗當下的索引可能改到另一筆。找不到 id 時才退回索引。
         * base 是打開視窗時的樣子：開著的時候旅伴改了同一筆，只存自己動過的那幾格。
         */
        updateExpense(id: string | undefined, index: number, data: Expense, base?: Expense | null) {
            if (!this.guardExpense()) return
            const i = id ? this.expenses.findIndex(e => e.id === id) : -1
            const at = i >= 0 ? i : (id ? -1 : index)
            if (at >= 0 && at < this.expenses.length) {
                const now = this.expenses[at]
                const { doc, clash } = base ? mergeExpense(base, data, now) : { doc: data, clash: null }
                this.expenses[at] = { ...doc, id: now.id || data.id }
                if (clash) addClash(this.id, now.id, now.title, clash)
                this.saveData()
            } else {
                useNotificationStore().add('這筆剛被旅伴刪掉了，你的修改沒有存。需要的話再記一筆', 'warning', 6000)
            }
        },
        removeExpenseById(id: string | undefined, index: number) {
            if (!this.guardExpense()) return
            const i = id ? this.expenses.findIndex(e => e.id === id) : -1
            const at = i >= 0 ? i : (id ? -1 : index)
            if (at >= 0 && at < this.expenses.length) {
                this.expenses.splice(at, 1)
                this.saveData()
            }
        },
        updateExpenseAt(index: number, data: Expense) {
            if (!this.guardExpense()) return
            if (index >= 0 && index < this.expenses.length) {
                this.expenses[index] = { ...data }
                this.saveData()
            }
        },
        removeExpense(index: number) {
            if (!this.guardExpense()) return
            if (index >= 0 && index < this.expenses.length) {
                this.expenses.splice(index, 1)
                this.saveData()
            }
        },

        // ============================================
        // Guide CRUD Actions (封裝導覽操作)
        // ============================================
        deleteGuide(title: string) {
            if (!this.guardEdit()) return
            if (this.attractionGuides[title]) {
                delete this.attractionGuides[title]
                this.saveData()
            }
        },

        // ============================================
        // Data Import Action (封裝資料匯入)
        // ============================================
        importData(jsonString: string): { success: boolean; error?: string } {
            if (!this.guardArchived()) return { success: false, error: '這趟已經封存，不能匯入' }
            try {
                const parsed = parseImportJson(jsonString)
                sanitizeImportedTrip(parsed)

                // Use $patch to update store state
                this.$patch({
                    title: parsed.title || this.title,
                    startDate: parsed.startDate || this.startDate,
                    // 匯入的檔案若帶有舊版的 AI 金鑰，一律沿用這台裝置自己的 AI 設定
                    settings: { ...this.settings, ...parsed.settings, aiSettings: this.settings.aiSettings },
                    travelers: parsed.travelers || this.travelers,
                    days: parsed.days || this.days,
                    backups: parsed.backups || this.backups,
                    expenses: parsed.expenses || this.expenses,
                    passes: parsed.passes || this.passes,
                    attractionGuides: parsed.attractionGuides || this.attractionGuides,
                    checklists: parsed.checklists ? this.sortNewLists(parsed.checklists) : this.checklists
                })
                // 旅伴對照表要整份換掉（$patch 會合併物件）；舊格式的檔案沒有，就轉成 ID
                if (parsed.travelers) {
                    this.travelerNames = parsed.travelerNames && typeof parsed.travelerNames === 'object' ? { ...parsed.travelerNames } : {}
                }
                this.migrateTravelerIds(false)
                // 檔案裡的外幣記帳要連匯率一起帶進來，少了匯率會被當成日圓算
                for (const [code, c] of Object.entries((parsed.currencies || {}) as Record<string, Currency>)) {
                    if (!this.currencies[code] && Number(c?.rate) > 0) this.currencies[code] = { ...c, rate: Number(c.rate) }
                }
                for (const code of new Set(this.expenses.map(e => e.currency))) {
                    const preset = DESTINATION_PRESETS.find(p => p.currency === code)
                    if (!this.currencies[code] && preset) this.currencies[code] = { ...preset.currencyInfo }
                }

                this.saveData()
                return { success: true }
            } catch (err) {
                console.error('Import data error:', err)
                return { success: false, error: '匯入失敗：格式錯誤' }
            }
        }
    }

})
