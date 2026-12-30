// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { checkReady, endFirstRun, firstRun, holdInstall, loadFirstRun, onTrial, startFirstRun } from '../firstRun'
import { secret, startSecret } from '../secret'

const boot = () => { const list = useTripListStore(), store = useTripStore(); list.loadIndex(); store.loadData(list.activeTripId); return { list, store } }
/** 建一趟自己的 */
const own = (title = '京都') => { const { list, store } = { list: useTripListStore(), store: useTripStore() }, id = list.createTrip(title); store.initBlankTrip(id, title); return { list, store, id } }

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); endFirstRun() })

describe('第一次用', () => {
    it('舊用戶（沒有記號）：沒有範例標示，新增行程也不會問', () => {
        const { store } = boot()
        loadFirstRun()
        expect([onTrial.value, holdInstall.value]).toEqual([false, false])
        own()
        store.applyPlannedTrip({ startDate: '2027-03-01', days: [[{ title: 'a', time: '10:00' } as never]], guides: {} })
        checkReady('/')
        expect(firstRun.ready).toBe(false)
    })

    it('範例上記了一筆還是範例；改了名稱就當成自己的；重新打開還記得', async () => {
        const { store } = boot()
        await startFirstRun('today')
        expect([onTrial.value, firstRun.today, holdInstall.value]).toEqual([true, true, true])
        store.expenses.push({ item: '拉麵', amount: 980, currency: 'JPY', category: 'food', payer: store.travelers[0] } as never)
        store.saveData()
        expect(useTripListStore().isPristineExample(store.id)).toBe(false)
        expect(onTrial.value).toBe(true)
        Object.assign(firstRun, { trip: '', at: '', today: false })
        loadFirstRun()
        expect([onTrial.value, firstRun.today]).toEqual([true, false])
        store.title = '我們的九州'
        expect([onTrial.value, holdInstall.value]).toEqual([false, false])
    })

    it('排好第一趟、離開規劃頁才問，只問一次；空白的、別人的不問', async () => {
        boot()
        await startFirstRun('plan')
        const { store, list, id } = own()
        checkReady('/')
        expect(firstRun.ready).toBe(false)
        store.applyPlannedTrip({ startDate: '2027-03-01', days: [[{ title: 'a', time: '10:00' } as never]], guides: {} })
        checkReady('/plan')
        expect(firstRun.ready).toBe(false)
        const meta = list.trips.find(t => t.id === id)!
        Object.assign(meta, { cloud: true, ownerId: 'someone' })
        checkReady('/')
        expect(firstRun.ready).toBe(false)
        Object.assign(meta, { cloud: false, ownerId: 'local' })
        expect(holdInstall.value).toBe(true)
        checkReady('/')
        expect(firstRun.ready).toBe(true)
        endFirstRun()
        checkReady('/')
        loadFirstRun()
        expect([firstRun.ready, firstRun.trip]).toEqual([false, ''])
    })

    it('一起玩：範例直接開一局「一個臥底」，三個人都發到，範例還是沒改過、也沒存', async () => {
        const { list } = boot()
        startSecret({ letter: () => {}, ask: () => {}, reveal: () => {} })
        await startFirstRun('play')
        expect(secret.kind).toBe('demo')
        const [day] = Object.values(secret.days)
        expect([day.date, day.mode, day.players.length]).toEqual(['2027-01-04', 'spy', 3])
        expect(list.isPristineExample(list.activeTripId)).toBe(true)
        expect(Object.keys(localStorage).some(k => k.startsWith('easy_trip_secret_v1:'))).toBe(false)
    })

    it('試完一個可以回來試別的：記過帳、重新打開之後，一起玩還是能試玩，回來再按接著同一局', async () => {
        const { store } = boot()
        await startFirstRun('expense')
        const { at } = firstRun
        store.expenses.push({ item: '拉麵', amount: 980, currency: 'JPY', category: 'food', payer: store.travelers[0] } as never)
        store.saveData()
        Object.assign(firstRun, { trip: '', at: '', tried: [] })
        loadFirstRun()
        startSecret({ letter: () => {}, ask: () => {}, reveal: () => {} })
        expect(secret.kind).toBe('local')
        await startFirstRun('play')
        expect([secret.kind, Object.keys(secret.days).length]).toEqual(['demo', 1])
        expect([firstRun.tried, firstRun.at]).toEqual([['expense', 'play'], at])
        const day = Object.values(secret.days)[0]
        await startFirstRun('today')
        expect(firstRun.today).toBe(true)
        await startFirstRun('play')
        expect([Object.values(secret.days)[0], firstRun.today]).toEqual([day, false])
    })
})
