/**
 * 匯率自動更新：Frankfurter（免金鑰，資料來自各國央行）。一天查一次，查到的留在這台裝置，
 * 沒網路時用上次的。請求只有幣別代號，不含任何行程內容。
 */
import { watch } from 'vue'
import { DESTINATION_PRESETS } from '../data/destinations'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { shouldAutoUpdate } from '../utils/rates'
import { tripPhase } from '../utils/today'
import { syncState } from './cloudSync'

const KEY = 'easy_trip_rates_v1'
const FRESH = 12 * 3600_000
const CODES = [...new Set(['TWD', ...DESTINATION_PRESETS.map(p => p.currency)])].filter(c => c !== 'JPY')

export interface DayRates { got: number; date: string; /** 1 日圓等於多少 */ rates: Record<string, number> }

export function parseRates(raw: unknown): Omit<DayRates, 'got'> | null {
    if (!Array.isArray(raw)) return null
    const rates: Record<string, number> = {}
    let date = ''
    for (const r of raw as { date?: string; base?: string; quote?: string; rate?: number }[]) {
        if (r?.base !== 'JPY' || !r.quote || !(Number(r.rate) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) continue
        rates[r.quote] = Number(r.rate)
        if (r.date! > date) date = r.date!
    }
    // 台幣沒有的話這份就沒用
    return rates.TWD ? { date, rates } : null
}

function cached(): DayRates | null {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}

let running: Promise<DayRates | null> | null = null
/** 今天的匯率；查不到回傳 null */
export function getRates(force = false): Promise<DayRates | null> {
    const old = cached()
    if (!force && old && Date.now() - old.got < FRESH) return Promise.resolve(old)
    return running ||= (async () => {
        try {
            const res = await fetch(`https://api.frankfurter.dev/v2/rates?base=JPY&quotes=${CODES.join(',')}`)
            const got = res.ok ? parseRates(await res.json()) : null
            if (!got) return null
            const out = { got: Date.now(), ...got }
            try { localStorage.setItem(KEY, JSON.stringify(out)) } catch { /* 存不下就下次再查 */ }
            return out
        } catch { return null } finally { running = null }
    })()
}

/** App.vue 呼叫一次：打開行程、換行程、加幣別時檢查 */
export function startRates() {
    const store = useTripStore(), list = useTripListStore()
    const due = () => {
        const cloud = !!list.trips.find(t => t.id === store.id)?.cloud
        // 雲端行程要等內容是最新的才改，不然會把旅伴剛改的蓋回舊的
        if (store.id !== list.activeTripId || (cloud && (syncState.tripId !== store.id || syncState.status !== 'synced'))) return false
        return store.canEditTrip && shouldAutoUpdate({
            currencies: store.currencies, settled: !!store.settlement, expenses: store.expenses.length,
            phase: tripPhase(store.startDate, store.days.length, new Date()).phase,
        })
    }
    watch(() => (due() ? `${store.id}:${Object.keys(store.currencies)}` : ''), async key => {
        if (!key) return
        const r = await getRates()
        if (!r || !due()) return
        // 匯率是 App 自己更新的，不算使用者改過範例行程
        const id = store.id, example = list.isPristineExample(id)
        store.applyRates(r.date, r.rates)
        if (example) list.markExample(id)
    }, { immediate: true })
}
