// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { checkReady, endFirstRun, friendLink, firstRun, holdInstall, loadFirstRun, onTrial, startFirstRun, trying } from '../firstRun'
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

    it('範例上記了一筆、改了名稱和日期都還是範例；重新打開還記得', async () => {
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
        store.startDate = '2027-05-01'
        store.saveData()
        expect([onTrial.value, useTripListStore().activeTrip?.example]).toEqual([true, true])
    })

    it('排好第一趟、離開規劃頁才問，只問一次；空白的不問', async () => {
        boot()
        await startFirstRun('plan')
        const { store } = own()
        checkReady('/')
        expect(firstRun.ready).toBe(false)
        store.applyPlannedTrip({ startDate: '2027-03-01', days: [[{ title: 'a', time: '10:00' } as never]], guides: {} })
        checkReady('/plan')
        expect(firstRun.ready).toBe(false)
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

    it('試到一半加入朋友的行程、拿離線版、登入拿回以前的：流程到這裡結束，不再擋安裝提示', async () => {
        for (const change of [{ cloud: true, ownerId: 'someone' }, { offline: { code: 'c', tripId: 't', print: '', at: '', version: '' } }, { createdAt: '2020-01-01T00:00:00.000Z' }]) {
            localStorage.clear()
            setActivePinia(createPinia())
            endFirstRun()
            boot()
            await startFirstRun('today')
            const { list, id } = own('朋友的')
            Object.assign(list.trips.find(t => t.id === id)!, change)
            checkReady('/')
            expect([firstRun.trip, firstRun.ready, holdInstall.value]).toEqual(['', false, false])
        }
    })

    it('有自己的行程之後，從範例回到第一個畫面還是能試；自己那趟不受影響，也不會再問一次', async () => {
        const { list } = boot(), example = list.activeTripId
        await startFirstRun('today')
        endFirstRun()
        const { store, id } = own()
        await startFirstRun('today')
        expect(trying.value).toBe(false)
        list.setActiveTrip(example)
        store.loadData(example)
        await startFirstRun('today')
        expect([trying.value, onTrial.value, firstRun.today, holdInstall.value]).toEqual([true, false, true, false])
        expect(localStorage.getItem('easy_trip_first_v1')).toBeNull()
        list.setActiveTrip(id)
        store.loadData(id)
        checkReady('/')
        expect([trying.value, firstRun.ready]).toEqual([false, false])
    })

    it('第一個畫面只給手上只有範例的人：已經有行程的直接進 App，之後也不會出現', () => {
        const { store } = boot()
        store.checkOnboarding()
        expect(store.isOnboardingOpen).toBe(true)
        store.isOnboardingOpen = false
        own('朋友的')
        store.checkOnboarding()
        expect([store.isOnboardingOpen, localStorage.getItem('has_seen_onboarding_v1')]).toEqual([false, 'true'])
    })

    it('貼上朋友傳的整段文字也找得到連結；別的網址不收，也不會帶去別的網站', () => {
        const code = 'a1b2c3d4e5f6a1b2c3d4e5f6'
        expect(friendLink(`一起去玩！\nhttps://x.app/?invite=AbC_12-xyz&openExternalBrowser=1`)).toBe('/?invite=AbC_12-xyz')
        expect(friendLink(`https://x.app/?copy=${code}&openExternalBrowser=1`)).toBe(`/?copy=${code}`)
        expect(friendLink(`https://x.app/?page=${code}`)).toBe(`/?page=${code}`)
        for (const t of ['', '你好', 'https://google.com/', 'https://x.app/?invite=', 'https://x.app/?ai=AbC12345']) expect(friendLink(t), t).toBe('')
    })
})
