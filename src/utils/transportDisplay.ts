import type { Currency, Transport } from '../stores/types'
import { parseTime, stringifyTime } from './time'

/** 交通方式圖示（手機版 TransportConnector 與平板版共用） */
export const getTransportIcon = (type: string) => {
  const map: Record<string, string> = {
    public: 'fa-solid fa-train-subway',
    express: 'fa-solid fa-train-tram',
    ferry: 'fa-solid fa-ship',
    walk: 'fa-solid fa-person-walking',
    taxi: 'fa-solid fa-taxi',
    drive: 'fa-solid fa-car',
    flight: 'fa-solid fa-plane',
    // Legacy mapping
    train: 'fa-solid fa-train',
    subway: 'fa-solid fa-train-subway',
    shinkansen: 'fa-solid fa-train-tram',
    bus: 'fa-solid fa-bus',
    boat: 'fa-solid fa-ship'
  }
  return map[type] || 'fa-solid fa-arrow-right'
}

export const getTransportTitle = (t: Transport) => {
  if (t.type === 'walk') return '步行前往'
  if (t.type === 'public') return t.line || '公車/地鐵'
  if (t.type === 'express') return t.trainNumber || t.line || '特急/新幹線'
  if (t.type === 'taxi') return '計程車/Uber'
  if (t.type === 'drive') return t.company ? `${t.company} (自駕)` : '自駕'
  if (t.type === 'ferry') return t.line || '船'
  if (t.type === 'flight') return t.flightNo || '航班'
  return t.line || '交通'
}

export const getTransportBadge = (t: Transport) => {
  if (t.type === 'drive') return t.car
  if (t.type === 'taxi') return ''
  if (t.type === 'walk') return ''
  return t.company
}

/** 車資寫成「NT$150」：車資跟著那一站的幣別，那一站沒標就用行程的預設幣別（和行程卡片的金額同一套） */
export const fareText = (cost: number, currency: string | undefined, trip: { settings: { currency: string }; currencies: Record<string, Currency> }) =>
  `${trip.currencies[currency || trip.settings.currency]?.symbol || ''}${cost.toLocaleString()}`

/** 單段的抵達時間：有 arr 用 arr，否則用 dep + duration */
export const legArrival = (t: Transport): string => {
  if (t.arr) return t.arr
  if (t.dep && t.duration) return stringifyTime(parseTime(t.dep) + t.duration)
  return ''
}

/** 多段交通的摘要：總時間、總花費、出發與抵達時間 */
export const summarizeTransports = (legs: Transport[] = []) => {
  const totalCost = legs.reduce((s, t) => s + (t.cost || 0), 0)
  const firstDep = legs.find(t => t.dep)?.dep || ''
  const last = legs[legs.length - 1]
  const arrival = last ? legArrival(last) : ''
  let totalMinutes = 0
  if (firstDep && arrival) totalMinutes = parseTime(arrival) - parseTime(firstDep)
  if (totalMinutes <= 0) totalMinutes = legs.reduce((s, t) => s + (t.duration || 0), 0)
  return { totalCost, totalMinutes, firstDep, arrival }
}

/** 有路線名稱就用路線名稱（例如「特急 由布院之森 1 號」），比車次號好懂 */
export const legTitle = (t: Transport) => (['public', 'express', 'ferry'].includes(t.type) && t.line) ? t.line : getTransportTitle(t)

/** 這一段幾分鐘；看不出來是 0 */
export const legMinutes = (t: Transport): number => {
  if (t.duration) return t.duration
  const n = t.dep && t.arr ? parseTime(t.arr) - parseTime(t.dep) : 0
  return n < 0 ? n + 1440 : n
}

/** 分鐘寫成「46 分」「1 小時 5 分」 */
export const minutesText = (n: number): string => n < 60 ? `${n} 分` : `${Math.floor(n / 60)} 小時${n % 60 ? ` ${n % 60} 分` : ''}`

/** 查班次、訂車的 Google 搜尋 */
export const scheduleSearchUrl = (t: Transport): string => {
  const q = t.type === 'express' ? `${t.trainNumber || t.line || ''} 時刻表`
    : t.type === 'taxi' ? `${t.company || '計程車'} 預約`
    : t.type === 'drive' ? `${t.company || '租車'} 預約`
    : t.type === 'walk' ? '步行路線'
    : t.type === 'flight' ? `${t.company || ''} ${t.flightNo || ''} 航班動態`
    : `${t.company || ''} ${t.line || ''} 時刻表`
  return `https://www.google.com/search?q=${encodeURIComponent(q.trim())}`
}

/**
 * 時間軸上，一站的交通分成兩邊：before 是走到這一站之前的那行，own 是這一站自己就是車或飛機（寫在站裡面）。
 */
export const splitLegs = (e: { category?: string; transports?: Transport[] }): { before: Transport[]; own: Transport[] } => {
  const list = e.transports || []
  if (e.category === 'flight') {
    const main = list.find(t => t.type === 'flight') || list[0]
    return { before: list.filter(t => t !== main), own: main ? [main] : [] }
  }
  return e.category === 'transport' && list[0] && list[0].type !== 'drive' ? { before: [], own: list } : { before: list, own: [] }
}
