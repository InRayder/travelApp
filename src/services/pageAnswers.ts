/** 頁面跟 App 要資料時，從目前這趟拿；同意過的才會走到這裡（PageBox.vue） */
import { useTripStore } from '../stores/trip'
import { actual } from './actual'
import { collection } from './collection'
import { getRates } from './rates'
import { fetchDayWeather } from './weather'
import { beenData, collectData, costData, listData, peopleData, tripData } from '../utils/pageData'
import { dayIsoDate, localIsoDate } from '../utils/today'
import type { PageData, PageDataId } from '../../shared/pageSpec'

/** 天氣最多查幾天 */
const FORECAST_DAYS = 16

async function info(now = new Date()): Promise<PageData['info']> {
    const store = useTripStore(), today = localIsoDate(now)
    const spots = store.days.flatMap((d, i) => {
        const date = store.startDate ? dayIsoDate(store.startDate, i) : '', at = d.events.find(e => e.lat != null && e.lng != null)
        return date >= today && date < dayIsoDate(today, FORECAST_DAYS) && at ? { date, lat: at.lat!, lng: at.lng! } : []
    })
    const [rates, days] = await Promise.all([getRates(), Promise.all(spots.map(async s => ({ date: s.date, w: await fetchDayWeather(s.lat, s.lng, s.date) })))])
    return {
        weather: days.flatMap(({ date, w }) => w ? { date, label: w.label, min: w.min, max: w.max, rain: w.rain } : []),
        rates: rates ? { date: rates.date, base: 'JPY', values: { ...rates.rates } } : null,
    }
}

export async function answerPage(key: PageDataId, allow: readonly PageDataId[]): Promise<PageData[PageDataId] | null> {
    if (!allow.includes(key)) return null
    const store = useTripStore()
    switch (key) {
        case 'trip': return tripData(store)
        case 'info': return info()
        case 'people': return peopleData(store.travelers, store.travelerNames)
        case 'cost': return costData({ expenses: store.expenses, currency: store.settings.currency, budget: store.settings.budget, categories: store.categories, travelers: store.travelers }, allow.includes('people'))
        case 'list': return listData(store.checklists)
        case 'collect': return collectData(collection.value)
        case 'been': return actual.tripId === store.id ? beenData(actual.stops) : []
        default: return null
    }
}
