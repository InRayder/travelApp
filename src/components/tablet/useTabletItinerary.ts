import { displayPrefs } from '../../services/displayPrefs'
import { useTripStore } from '../../stores/trip.ts'
import type { Event, Transport } from '../../stores/trip.ts'
import { formatTime } from '../../utils/time.ts'
import { stopMapUrl } from '../../utils/mapLink'
import { fareText } from '../../utils/transportDisplay'
import { useAiAvailable } from '../../composables/useAiAvailable'

/** 花費摘要（由 ItineraryView 計算後傳入） */
export interface CostSummary { day: string; total: string; dayTwd?: string; totalTwd?: string }

/** iPad／桌面版行程畫面共用的顯示邏輯 */
export function useTabletItinerary() {
  const store = useTripStore()

  const categoryLabel = (cat: string) => store.categories.find(c => c.id === cat)?.name || '其他'
  const categoryIcon = (cat: string) => store.categories.find(c => c.id === cat)?.icon || 'fa-solid fa-circle'
  const time = (t?: string) => (t ? formatTime(t, displayPrefs.timeFormat) : '')

  /** 依目前幣別換算後的金額（與手機版 dailyTotal 相同算法） */
  const convert = (item: Event) => {
    const globalRate = store.currentCurrency.rate
    const itemRate = store.currencies[item.currency || 'JPY']?.rate || 1
    return (item.cost || 0) / itemRate * globalRate
  }
  const money = (n: number) => `${store.currentCurrency.symbol}${Math.round(n).toLocaleString()}`
  const costText = (item: Event) => (item.cost ? money(convert(item)) : '免費')
  const dayTotal = (events: Event[] = []) => money(events.reduce((s, e) => s + convert(e), 0))

  const guideKey = (item: Event | null | undefined) => {
    if (!item) return null
    if (item.linkedGuide && store.attractionGuides[item.linkedGuide]) return item.linkedGuide
    if (!item.title) return null
    return Object.keys(store.attractionGuides).find(k => item.title.includes(k)) || null
  }

  const mapLink = (item: Event) => stopMapUrl(item)

  const transportLabel = (t: Transport, currency?: string) => {
    const name = t.line || t.flightNo || t.company || '交通'
    const parts = [name]
    if (t.duration) parts.push(`${t.duration} 分`)
    if (t.cost) parts.push(fareText(t.cost, currency, store))
    return parts.join('・')
  }
  const transitSummary = (item: Event | null | undefined) =>
    item?.transports?.length ? item.transports.map(t => transportLabel(t, item.currency)).join(' → ') : ''

  const hasAi = useAiAvailable()

  return { store, categoryLabel, categoryIcon, time, costText, dayTotal, guideKey, mapLink, transitSummary, hasAi }
}
