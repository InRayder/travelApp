import { travelerIdFor } from '../../utils/travelers'
import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useTripStore } from '../trip'
import { useTripListStore, getTripStorageKey, LEGACY_TRIP_ID } from '../tripList'
import type { Event } from '../types'

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
    title: '行程',
    location: '',
    category: 'fun',
    time: '09:00',
    cost: 0,
    ...overrides
})

const saved = (id = LEGACY_TRIP_ID) => JSON.parse(localStorage.getItem(getTripStorageKey(id)) || 'null')

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

describe('loadData', () => {
    it('沒有存檔時載入範例行程並寫回 localStorage', () => {
        const store = useTripStore()
        store.loadData()
        expect(store.title).toBe('九州冬季 6 天')
        expect(store.days.length).toBeGreaterThan(0)
        expect(store.days.every(d => d.events.every(e => e.id && e.currency === 'JPY'))).toBe(true)
        expect(store.checklists.map(c => c.id)).toEqual(['pre-trip', 'luggage', 'shared-prep', 'shared', 'checkout'])
        // 共用物品的「誰帶」換成旅伴 ID
        const shared = store.checklists.find(c => c.id === 'shared')!
        expect(shared.items.filter(i => i.owner).every(i => store.travelers.includes(i.owner!))).toBe(true)
        expect(store.nameOf(shared.items[1].owner!)).toBe('阿凱')
        expect(saved().title).toBe('九州冬季 6 天')
    })

    it('舊版單一行程 key 會被讀入', () => {
        localStorage.setItem('kyushu_trip_data_v7', JSON.stringify({ title: '舊資料', days: [] }))
        const store = useTripStore()
        store.loadData()
        expect(store.title).toBe('舊資料')
    })

    it('JSON 損毀時退回範例行程', () => {
        localStorage.setItem(getTripStorageKey(LEGACY_TRIP_ID), '{bad json')
        const store = useTripStore()
        store.loadData()
        expect(store.title).toBe('九州冬季 6 天')
    })

    it('舊格式資料會被遷移成目前的結構', () => {
        localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({
            title: '遷移測試',
            startDate: '2026-03-01',
            settings: { currency: 'TWD' },
            travelers: ['A'],
            expenses: [{ title: '餐', amount: 100, payer: 'A', split: [] }],
            days: [{
                dateStr: '3/1 (Sun)',
                backups: [makeEvent({ title: '舊備案' })],
                events: [
                    makeEvent({ title: '晚', time: '18:00' }),
                    { ...makeEvent({ title: '單一交通', time: '10:00' }), transport: { type: 'walk' } },
                    {
                        ...makeEvent({ title: '航班', time: '08:00', category: 'flight' }),
                        flightInfo: { flightNo: 'IT1', dep: 'TPE', arr: 'FUK', depTime: '08:00', arrTime: '11:00' }
                    }
                ]
            }],
            attractionGuides: { 景點: { link: 'https://a', image: 'https://img' } }
        }))
        const store = useTripStore()
        store.loadData('t1')

        expect(store.id).toBe('t1')
        expect(store.settings).toMatchObject({ currency: 'TWD', timeFormat: '24h', voiceURI: '' })
        expect(store.settings.aiSettings?.apiKey).toBe('')

        const events = store.days[0].events
        expect(events.map(e => e.title)).toEqual(['航班', '單一交通', '晚'])
        expect(events.every(e => e.id && e.currency === 'TWD')).toBe(true)
        expect(events[0].transports).toEqual([{
            type: 'flight', flightNo: 'IT1', depAirport: 'TPE', arrAirport: 'FUK', dep: '08:00', arr: '11:00', cost: 0
        }])
        expect((events[0] as any).flightInfo).toBeUndefined()
        expect(events[1].transports).toEqual([{ type: 'walk' }])
        expect((events[1] as any).transport).toBeUndefined()

        expect(store.backups.map(b => b.title)).toEqual(['舊備案'])
        expect((store.days[0] as any).backups).toBeUndefined()

        expect(store.expenses[0]).toMatchObject({ currency: 'TWD' })
        expect(store.expenses[0].id).toBeTruthy()

        expect(store.attractionGuides['景點']).toMatchObject({
            original_url: 'https://a',
            thumbnail_url: 'https://img',
            media_type: 'web',
            location: { name: '' },
            user_notes: '',
            status: 'want_to_go'
        })
        expect(store.checklists.map(c => c.id)).toEqual(['pre-trip', 'checkout'])
    })

    it('沒有備案欄位的舊資料載入範例備案；空陣列就是沒有備案，不補', () => {
        const store = useTripStore()
        localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({ title: 'x', days: [] }))
        store.loadData('t1')
        expect(store.backups.length).toBeGreaterThan(0)
        localStorage.setItem(getTripStorageKey('t2'), JSON.stringify({ title: '東京', days: [], backups: [] }))
        store.loadData('t2')
        expect(store.backups).toEqual([])
    })

    it('切換行程時不會殘留前一個行程的導覽或設定', () => {
        localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({
            title: '一', days: [], attractionGuides: { 甲: { id: 'g1' } },
            settings: { currency: 'JPY', timeFormat: '24h', aiSettings: { apiKey: 'k', model: 'm', customPrompt: '自訂' } }
        }))
        localStorage.setItem(getTripStorageKey('t2'), JSON.stringify({
            title: '二', days: [], attractionGuides: { 乙: { id: 'g2' } },
            settings: { currency: 'TWD', timeFormat: '12h', aiSettings: { apiKey: 'k', model: 'm' } }
        }))
        const store = useTripStore()
        store.loadData('t1')
        store.loadData('t2')
        expect(Object.keys(store.attractionGuides)).toEqual(['乙'])
        expect(store.settings.currency).toBe('TWD')
        expect(store.settings.timeFormat).toBe('12h')
    })

    it('AI 設定存在裝置上：舊行程裡的金鑰會搬到裝置，之後所有行程共用', () => {
        localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({
            title: '一', days: [], settings: { currency: 'JPY', timeFormat: '24h', aiSettings: { apiKey: 'OLD', model: 'm' } }
        }))
        localStorage.setItem(getTripStorageKey('t2'), JSON.stringify({ title: '二', days: [] }))
        const store = useTripStore()
        store.loadData('t1')
        expect(store.settings.aiSettings?.apiKey).toBe('OLD')
        store.saveData()
        expect(saved('t1').settings.aiSettings).toBeUndefined()
        store.loadData('t2')
        expect(store.settings.aiSettings?.apiKey).toBe('OLD')
    })

    it('匯入的檔案帶有 AI 金鑰時不會蓋掉裝置上的設定', () => {
        const store = useTripStore()
        store.loadData('t1')
        store.settings.aiSettings = { apiKey: 'MINE', model: 'm' }
        store.importData(JSON.stringify({ title: '匯入', days: [], settings: { currency: 'JPY', aiSettings: { apiKey: 'THEIRS', model: 'x' } } }))
        expect(store.settings.aiSettings?.apiKey).toBe('MINE')
    })

    it('已存的清單會原樣保留', () => {
        const checklists = [{ id: 'c', name: '自訂', items: [] }]
        localStorage.setItem(getTripStorageKey('t1'), JSON.stringify({ title: 'x', days: [], checklists }))
        const store = useTripStore()
        store.loadData('t1')
        expect(store.checklists).toEqual(checklists)
    })
})

describe('saveData / initBlankTrip / clearData', () => {
    it('saveData 寫入對應 key 並同步行程索引', () => {
        const store = useTripStore()
        store.id = 'abc'
        store.title = '新標題'
        store.saveData()
        expect(saved('abc').title).toBe('新標題')
        expect(useTripListStore().trips.find(t => t.id === 'abc')?.title).toBe('新標題')
    })

    it('initBlankTrip 建立空白行程並保留 API Key 與模型', () => {
        const store = useTripStore()
        store.settings.aiSettings = { apiKey: 'KEY', model: 'm1' }
        store.initBlankTrip('new', '')
        expect(store.title).toBe('未命名行程')
        expect(store.days).toEqual([])
        expect(store.checklists).toEqual([])
        expect(store.settings.aiSettings).toEqual({ apiKey: 'KEY', model: 'm1' })
        expect(Object.keys(store.currencies)).toEqual(['TWD', 'JPY'])
        expect(saved('new')).not.toBeNull()
    })

    it('clearData 清空資料但保留 API Key', () => {
        const store = useTripStore()
        store.loadData()
        store.settings.aiSettings = { apiKey: 'KEY', model: 'x' }
        store.clearData()
        expect(store.title).toBe('我的行程')
        expect(store.days).toEqual([])
        expect(store.travelerList.map(t => t.name)).toEqual(['我'])
        expect(store.settings.aiSettings?.apiKey).toBe('KEY')
    })
})

describe('天數管理', () => {
    it('addDay 依開始日期產生日期字串', () => {
        const store = useTripStore()
        store.startDate = '2026-03-01'
        store.addDay()
        store.addDay()
        expect(store.days.map(d => d.dateStr)).toEqual(['3/1 (Sun)', '3/2 (Mon)'])
    })

    it('updateTripInfo 會重新計算每天日期', () => {
        const store = useTripStore()
        store.startDate = '2026-03-01'
        store.addDay()
        store.addDay()
        store.updateTripInfo('新行程', '2026-12-31')
        expect(store.title).toBe('新行程')
        expect(store.days.map(d => d.dateStr)).toEqual(['12/31 (Thu)', '1/1 (Fri)'])
    })

    it('removeDay 把該天行程移到備案，且至少保留一天', () => {
        const store = useTripStore()
        store.startDate = '2026-03-01'
        store.addDay()
        store.addDay()
        store.insertEvent(0, makeEvent({ title: '第一天' }))
        store.removeDay(0)
        expect(store.days).toHaveLength(1)
        expect(store.days[0].dateStr).toBe('3/1 (Sun)')
        expect(store.backups.map(b => b.title)).toContain('第一天')
        store.removeDay(0)
        expect(store.days).toHaveLength(1)
    })
})

describe('行程與衝突', () => {
    it('insertEvent 會補上 id、依時間排序並偵測衝突', () => {
        const store = useTripStore()
        store.startDate = '2026-03-01'
        store.insertEvent(0, makeEvent({ id: 'b', time: '10:00' }))
        store.insertEvent(0, makeEvent({ id: 'a', time: '09:30', endTime: '10:30' }))
        store.insertEvent(0, makeEvent({ title: '無 id', time: '12:00' }))
        expect(store.days[0].events.map(e => e.id?.length ? e.time : null)).toEqual(['09:30', '10:00', '12:00'])
        expect(store.eventConflictIds).toEqual(['a', 'b'])
    })

    it('adjustEventTime / updateEvent / removeEvent / moveEventToBackup', () => {
        const store = useTripStore()
        store.insertEvent(0, makeEvent({ id: 'a', time: '09:00' }))
        store.insertEvent(0, makeEvent({ id: 'b', time: '11:00' }))
        store.adjustEventTime(0, 'a', '12:00')
        expect(store.days[0].events.map(e => e.id)).toEqual(['b', 'a'])
        store.updateEvent(0, 'a', { time: '08:00', title: '改名' })
        expect(store.days[0].events[0]).toMatchObject({ id: 'a', title: '改名' })
        // 明確設成 undefined 的欄位會拿掉（預訂改回「不用訂」）
        store.updateEvent(0, 'a', { booking: { status: 'booked' } })
        expect(store.days[0].events[0].booking).toEqual({ status: 'booked' })
        store.updateEvent(0, 'a', { booking: undefined })
        expect('booking' in store.days[0].events[0]).toBe(false)
        // 給司機看的當地地址：改時間留著，換地點就拿掉
        const local = { name: '櫛田神社', addr: '福岡市博多区上川端町1-41' }
        store.updateEvent(0, 'a', { local })
        store.updateEvent(0, 'a', { ...store.days[0].events[0], time: '08:10' })
        expect(store.days[0].events[0].local).toEqual(local)
        store.updateEvent(0, 'a', { ...store.days[0].events[0], location: '糸島' })
        expect('local' in store.days[0].events[0]).toBe(false)
        store.moveEventToBackup(0, 'a')
        expect(store.backups.map(b => b.id)).toContain('a')
        store.removeEvent(0, 'b')
        expect(store.days[0].events).toEqual([])
    })

    it('promoteBackupToEvent 把備案排進指定天', () => {
        const store = useTripStore()
        store.addBackup(makeEvent({ title: '備案' }))
        store.promoteBackupToEvent(0, 1, { ...store.backups[0], time: '14:00' })
        expect(store.backups).toEqual([])
        expect(store.days).toHaveLength(2)
        expect(store.days[1].events[0]).toMatchObject({ title: '備案', time: '14:00' })
    })
})

describe('其他 CRUD', () => {
    it('清單項目新增、勾選、刪除', () => {
        const store = useTripStore()
        store.addChecklistCategory('行李')
        const cat = store.checklists[0]
        store.addChecklistItem(cat.id, '牙刷')
        const item = store.checklists[0].items[0]
        store.toggleChecklistItem(cat.id, item.id)
        expect(store.checklists[0].items[0].checked).toBe(true)
        store.deleteChecklistItem(cat.id, item.id)
        expect(store.checklists[0].items).toEqual([])
        store.deleteChecklistCategory(cat.id)
        expect(store.checklists).toEqual([])
    })

    it('支出新增、修改、刪除', () => {
        const store = useTripStore()
        store.addExpenseRecord({ id: '', title: 'a', amount: 1, currency: 'JPY', category: 'food', date: '', payer: '我', split: [] })
        expect(store.expenses[0].id).toBeTruthy()
        store.updateExpenseAt(0, { ...store.expenses[0], amount: 5 })
        expect(store.expenses[0].amount).toBe(5)
        store.removeExpense(0)
        expect(store.expenses).toEqual([])
    })

    it('拿掉以前範例附的教學卡；自己取同名的攻略不動', () => {
        const store = useTripStore()
        const guide = { id: 'mine', color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '福岡' }, status: 'planned' as const }
        store.updateGuide('AI 智能匯入教學', guide)
        expect(store.dropTutorialGuide()).toBe(false)
        store.updateGuide('AI 智能匯入教學', { ...guide, id: 'guide_ai_tutorial' })
        expect(store.dropTutorialGuide()).toBe(true)
        expect(store.attractionGuides).toEqual({})
    })

    it('導覽改名時移除舊 key', () => {
        const store = useTripStore()
        const guide = { id: 'g', color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'planned' as const }
        store.updateGuide('舊', guide)
        store.updateGuide('新', guide, '舊')
        expect(Object.keys(store.attractionGuides)).toEqual(['新'])
        store.deleteGuide('新')
        expect(store.attractionGuides).toEqual({})
    })
})

describe('importData', () => {
    it('匯入資料並補齊交通與 id', () => {
        const store = useTripStore()
        const result = store.importData(JSON.stringify({
            title: '匯入',
            settings: { currency: 'TWD' },
            days: [{ dateStr: 'x', events: [makeEvent({ category: 'transport', time: '10:00', endTime: '10:30' })] }]
        }))
        expect(result).toEqual({ success: true })
        expect(store.title).toBe('匯入')
        expect(store.settings.currency).toBe('TWD')
        expect(store.settings.timeFormat).toBe('24h')
        const ev = store.days[0].events[0]
        expect(ev.id).toBeTruthy()
        expect(ev.transports).toEqual([{
            type: 'walk', company: '', line: '', direction: '', dep: '10:00', arr: '10:30', cost: 0, note: ''
        }])
    })

    it('支援被字串化兩次的舊格式', () => {
        const store = useTripStore()
        expect(store.importData(JSON.stringify(JSON.stringify({ title: '雙重' })))).toEqual({ success: true })
        expect(store.title).toBe('雙重')
    })

    it('格式錯誤時回傳失敗', () => {
        const store = useTripStore()
        expect(store.importData('nope')).toEqual({ success: false, error: '匯入失敗：格式錯誤' })
    })
})

describe('雲端行程（清單與套用）', () => {
    const meta = (id: string, extra: Record<string, unknown> = {}) => ({
        id, title: id, ownerId: 'u1', collaborators: [], createdAt: '', updatedAt: '', cloud: true, role: 'owner' as const, ...extra
    })

    it('上傳後本機 id 換成雲端 id，舊的 local-default 不會被補回來', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.replaceWithCloudTrip(LEGACY_TRIP_ID, meta('cloud1'))
        expect(list.activeTripId).toBe('cloud1')
        setActivePinia(createPinia())
        const again = useTripListStore()
        again.loadIndex()
        expect(again.trips.map(t => t.id)).toEqual(['cloud1'])
    })

    it('mergeCloudTrips 新增、更新並移除已沒有權限的雲端行程與其快取', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.mergeCloudTrips([meta('a'), meta('b')])
        localStorage.setItem(getTripStorageKey('b'), '{}')
        const removed = list.mergeCloudTrips([meta('a', { title: '新名字' })])
        expect(removed).toEqual(['b'])
        expect(localStorage.getItem(getTripStorageKey('b'))).toBeNull()
        expect(list.trips.find(t => t.id === 'a')?.title).toBe('新名字')
        expect(list.trips.some(t => t.id === LEGACY_TRIP_ID)).toBe(true)
    })

    it('登出時移除雲端行程；清單空了會補一筆本機行程', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.replaceWithCloudTrip(LEGACY_TRIP_ID, meta('c'))
        list.removeCloudTrips()
        expect(list.trips.length).toBe(1)
        expect(list.trips[0].cloud).toBeFalsy()
        expect(list.activeTripId).toBe(list.trips[0].id)
    })

    it('雲端行程沒有本機快取時顯示空白、不載入範例', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.mergeCloudTrips([meta('remote', { title: '雲端的行程' })])
        const store = useTripStore()
        store.loadData('remote')
        expect(store.title).toBe('雲端的行程')
        expect(store.days).toEqual([])
        expect(localStorage.getItem(getTripStorageKey('remote'))).toBeNull()
    })

    it('applySnapshot 套用雲端內容並保留裝置上的 AI 設定', () => {
        const store = useTripStore()
        store.loadData('t1')
        store.settings.aiSettings = { apiKey: 'K', model: 'm' }
        const snap = store.toSnapshot()
        store.applySnapshot({ ...snap, title: '別台改的', days: [{ dateStr: 'x', events: [makeEvent({ time: '12:00', id: 'b' }), makeEvent({ time: '08:00', id: 'a' })] }] })
        expect(store.title).toBe('別台改的')
        expect(store.days[0].events.map(e => e.id)).toEqual(['a', 'b'])
        expect(store.settings.aiSettings?.apiKey).toBe('K')
        expect(saved('t1').title).toBe('別台改的')
    })
})

describe('範例行程與刪除', () => {
    it('範例標示一直留著：改內容、改名、重新打開都在；複製出來的、匯入備份換掉的才沒有', async () => {
        const list = useTripListStore(), store = useTripStore(), marks = () => list.trips.map(t => !!t.example)
        list.loadIndex()
        store.loadData(LEGACY_TRIP_ID)
        store.addDay()
        store.title = '我們的九州'
        store.saveData()
        expect([marks(), list.isExample(LEGACY_TRIP_ID)]).toEqual([[true], true])
        const { createCopy, readTrip } = await import('../../services/copyTrip')
        const id = createCopy(readTrip(LEGACY_TRIP_ID)!, { title: '我的九州', startDate: '2027-03-01', guides: true, lists: true })
        expect([marks(), list.isExample(id)]).toEqual([[true, false], false])
        list.loadIndex()
        expect(marks()).toEqual([true, false])
        // 上傳到雲端：標示還在，但照一般行程算
        list.replaceWithCloudTrip(LEGACY_TRIP_ID, { ...list.trips[0], id: 'c1', cloud: true })
        list.mergeCloudTrips([{ id: 'c1', title: '我們的九州', ownerId: 'u', collaborators: [], createdAt: '', updatedAt: '', cloud: true, role: 'owner' }])
        expect([list.trips[0].example, list.isExample('c1')]).toEqual([true, false])
        store.loadData(list.createTrip('範例行程'))
        expect(list.activeTrip?.example).toBe(true)
        expect(store.importData(JSON.stringify({ title: '東京', startDate: '2027-04-01', days: [{ dateStr: '4/1 (Thu)', events: [] }] })).success).toBe(true)
        expect(list.activeTrip?.example).toBeFalsy()
    })

    it('以前就在的範例，沒改過的補上標示，改過的不動', () => {
        const list = useTripListStore(), store = useTripStore()
        list.loadIndex()
        store.loadData(LEGACY_TRIP_ID)
        delete list.trips[0].example
        list.saveIndex()
        list.loadIndex()
        expect(list.trips[0].example).toBe(true)
        delete list.trips[0].example
        list.saveIndex()
        store.addDay()
        store.saveData()
        list.loadIndex()
        expect(list.trips[0].example).toBeUndefined()
    })

    it('範例內容一改，就不再算「沒改過的範例」', () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(LEGACY_TRIP_ID)
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        store.addDay()
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(false)
    })

    it('雲端行程是最後一筆也能刪，清單會補一筆本機行程', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.replaceWithCloudTrip(LEGACY_TRIP_ID, {
            id: 'c1', title: 'c', ownerId: 'u', collaborators: [], createdAt: '', updatedAt: '', cloud: true, role: 'owner'
        })
        list.deleteTrip('c1')
        expect(list.trips.length).toBe(1)
        expect(list.trips[0].cloud).toBeFalsy()
        expect(list.activeTripId).toBe(list.trips[0].id)
    })

    it('本機行程只剩一筆時不能刪', () => {
        const list = useTripListStore()
        list.loadIndex()
        list.deleteTrip(LEGACY_TRIP_ID)
        expect(list.trips.map(t => t.id)).toEqual([LEGACY_TRIP_ID])
    })
})

describe('舊版範例行程（沒有標記）', () => {
    it('內容跟範例一樣也視為範例', () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(LEGACY_TRIP_ID)
        localStorage.removeItem('easy_trip_example_v1:' + LEGACY_TRIP_ID)
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        store.title = '改名'
        store.saveData()
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(false)
    })

    it('v0.8 補記帳前、補交通費用前的範例也視為範例', () => {
        const list = useTripListStore()
        list.loadIndex()
        const store = useTripStore()
        store.loadData(LEGACY_TRIP_ID)
        localStorage.removeItem('easy_trip_example_v1:' + LEGACY_TRIP_ID)
        const data = saved()
        // 加福岡市區那天之前是 5 天
        data.title = '九州冬季 5 天'
        data.days.splice(4, 1)
        localStorage.setItem(getTripStorageKey(LEGACY_TRIP_ID), JSON.stringify(data))
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        // 那時候機票、取車還沒填費用
        for (const d of data.days) for (const e of d.events) if (e.category === 'flight' || e.title.startsWith('取車')) e.cost = 0
        localStorage.setItem(getTripStorageKey(LEGACY_TRIP_ID), JSON.stringify({ ...data, expenses: data.expenses.slice(0, 8) }))
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        // 補交通費用前的版本（記帳 22 筆）
        localStorage.setItem(getTripStorageKey(LEGACY_TRIP_ID), JSON.stringify(data))
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        localStorage.setItem(getTripStorageKey(LEGACY_TRIP_ID), JSON.stringify({ ...data, expenses: data.expenses.slice(0, 7) }))
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(false)
    })
})

describe('改版前的舊範例（日本九州自由行）', () => {
    it('裝置上沒動過的舊範例仍視為範例，改過就不算', async () => {
        const legacyDays = (await import('../../data/__tests__/fixtures/legacyExampleDays.json')).default
        const list = useTripListStore()
        list.loadIndex()
        const raw = { title: '日本九州自由行', startDate: '2025-09-10', days: legacyDays, expenses: [], travelers: ['我'] }
        localStorage.setItem('easy_trip_data_v7', JSON.stringify(raw))
        localStorage.removeItem('easy_trip_example_v1:' + LEGACY_TRIP_ID)
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(true)
        localStorage.setItem('easy_trip_data_v7', JSON.stringify({ ...raw, expenses: [{ id: 'x' }] }))
        expect(list.isPristineExample(LEGACY_TRIP_ID)).toBe(false)
    })
})

describe('旅伴 ID', () => {
    const setup = () => {
        const store = useTripStore()
        store.travelers = ['小明', '阿華']
        store.travelerNames = {}
        store.expenses = [
            { id: 'e1', title: '拉麵', amount: 1000, currency: 'JPY', category: 'food', date: '1/4', payer: '小明', split: ['小明', '阿華'], involved: ['小明', '阿華'], splitMethod: 'custom', customShares: { 小明: 400, 阿華: 600 } },
            { id: 'e2', title: '還款', amount: 600, currency: 'JPY', category: 'settlement', date: '1/5', payer: '阿華', split: ['小明'], customShares: { 小明: 600 }, kind: 'settlement' }
        ]
        store.settings.paymentAccounts = { 小明: [{ bank: '822', account: '123' }] }
        return store
    }

    it('舊資料（記名字）轉成固定 ID，記帳與收款帳號一起換', () => {
        const store = setup()
        expect(store.migrateTravelerIds(false)).toBe(true)
        const ming = travelerIdFor('小明')
        const hua = travelerIdFor('阿華')
        expect(store.travelers).toEqual([ming, hua])
        expect(store.travelerNames).toEqual({ [ming]: '小明', [hua]: '阿華' })
        expect(store.expenses[0].payer).toBe(ming)
        expect(store.expenses[0].split).toEqual([ming, hua])
        expect(store.expenses[0].involved).toEqual([ming, hua])
        expect(store.expenses[0].customShares).toEqual({ [ming]: 400, [hua]: 600 })
        expect(store.expenses[1].customShares).toEqual({ [ming]: 600 })
        expect(store.settings.paymentAccounts).toEqual({ [ming]: [{ bank: '822', account: '123' }] })
        // 已經轉過就不再動
        expect(store.migrateTravelerIds(false)).toBe(false)
    })

    it('改名只改顯示名稱，記帳仍對得上', () => {
        const store = setup()
        store.migrateTravelerIds(false)
        const ming = travelerIdFor('小明')
        expect(store.renameTraveler(ming, '明明')).toBe(true)
        expect(store.nameOf(ming)).toBe('明明')
        expect(store.expenses[0].payer).toBe(ming)
        expect(store.travelerList.map(t => t.name)).toEqual(['明明', '阿華'])
        // 舊名字寫進來的值也能對回同一位
        expect(store.nameOf('小明')).toBe('明明')
    })

    it('跟其他旅伴重名時不改', () => {
        const store = setup()
        store.migrateTravelerIds(false)
        expect(store.renameTraveler(travelerIdFor('小明'), '阿華')).toBe(false)
        expect(store.nameOf(travelerIdFor('小明'))).toBe('小明')
    })

    it('新增與刪除旅伴', () => {
        const store = setup()
        const id = store.addTraveler('小美')
        expect(id).toMatch(/^t[0-9a-f]{8}$/)
        expect(store.travelerList.map(t => t.name)).toEqual(['小明', '阿華', '小美'])
        expect(store.addTraveler('小美')).toBe('')
        store.removeTraveler(id)
        expect(store.travelerList.map(t => t.name)).toEqual(['小明', '阿華'])
    })

    it('舊資料還沒轉換時，名字就是 ID，照常顯示', () => {
        const store = setup()
        expect(store.nameOf('小明')).toBe('小明')
        expect(store.travelerList).toEqual([{ id: '小明', name: '小明' }, { id: '阿華', name: '阿華' }])
    })
})

describe('行前準備和今天頁同一份', () => {
    const setup = () => {
        const store = useTripStore()
        store.checklists = [{ id: 'pre-trip', name: '行前準備', items: [{ id: '1', text: '檢查護照有效期', checked: false }] }]
        return store
    }
    it('選什麼時候放到今天頁，選不放就拿掉', () => {
        const store = setup(), item = () => store.checklists[0].items[0]
        store.setChecklistToday('1', 14)
        expect(item().today).toBe(14)
        store.setChecklistToday('1', null)
        expect('today' in item()).toBe(false)
    })
    it('智慧清單不會再加一條寫法不同的同一件事', () => {
        const store = setup()
        expect(store.addChecklistTemplate([{ id: 'pre-trip', name: '行前準備', items: ['檢查護照效期（多半要 6 個月以上）', '申請國際駕照'] }])).toBe(1)
        expect(store.checklists[0].items.map(i => i.text)).toEqual(['檢查護照有效期', '申請國際駕照'])
    })
})
