/** 印章的拍攝地點：從照片的位置，或用拍照時間對行程推出來 */
import { distanceKm } from '../services/tripCheck'
import type { Day, Event } from '../stores/types'
import { nearestCity } from './passport'
import type { PhotoInfo } from './photoInfo'
import { nowMinutes, tripPhase } from './today'

/** photo 照片裡的位置；time 用拍照時間對到行程（推測）；trip 自己從行程挑；map 自己在地圖上標 */
export type StampPlaceSource = 'photo' | 'time' | 'trip' | 'map'
export interface StampPlace { lat: number; lng: number; name: string; source: StampPlaceSource }
export interface StampStop { title: string; lat?: number; lng?: number }

/** 離行程的站多近，才算是在那一站拍的 */
const NEAR_KM = .5
/** 沒寫結束時間的站，開始後幾分鐘內拍的都算在那一站 */
const STAY_MIN = 180

const minutesOf = (t?: string) => { const m = /^(\d{1,2}):(\d\d)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null }
const isStop = (e: Event) => e.category !== 'transport' && e.category !== 'flight'
const hasSpot = (e: { lat?: number; lng?: number }) => e.lat != null && e.lng != null
export const toPlace = (s: StampStop, source: StampPlaceSource): StampPlace | null => (s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng, name: s.title.trim(), source } : null)

/** 給一個位置取名字：附近的行程站名，沒有就用城市名 */
export function placeName(p: { lat: number; lng: number }, days: Day[]): string {
    let best = '', min = NEAR_KM
    for (const e of days.flatMap(d => d.events || [])) {
        const d = isStop(e) ? distanceKm(p, e) : null
        if (d != null && d <= min) { min = d; best = e.title.trim() }
    }
    return best || nearestCity(p)?.name || ''
}

/** 照著行程，那個時間應該在哪一站；對不上就回 null，不硬猜 */
export function stopAt(days: Day[], startDate: string, date: string, minutes: number): Event | null {
    const [y, m, d] = date.split('-').map(Number), at = new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
    const phase = tripPhase(startDate, days.length, at)
    if (phase.phase !== 'during') return null
    let found: Event | null = null
    for (const e of days[phase.dayIndex]?.events || []) {
        const start = minutesOf(e.time)
        if (!isStop(e) || e.category === 'stay' || start == null || start > nowMinutes(at)) continue
        const end = minutesOf(e.endTime)
        if (nowMinutes(at) <= (end != null && end > start ? end : start + STAY_MIN)) found = e
    }
    return found && hasSpot(found) ? found : null
}

export function placeFromPhoto(info: PhotoInfo, days: Day[], startDate: string): StampPlace | null {
    if (info.lat != null && info.lng != null) return { lat: info.lat, lng: info.lng, name: placeName({ lat: info.lat, lng: info.lng }, days), source: 'photo' }
    const stop = info.date && info.minutes != null ? stopAt(days, startDate, info.date, info.minutes) : null
    return stop ? toPlace(stop, 'time') : null
}
