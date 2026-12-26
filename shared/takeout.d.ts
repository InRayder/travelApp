import type { Day, Event, Transport } from '../src/stores/types'

/** 能給外面的欄位；沒有列到的（確認碼、花費…）拿不到 */
export type OutTransport = Pick<Transport, 'type' | 'company' | 'line' | 'direction' | 'flightNo' | 'depAirport' | 'arrAirport' | 'dep' | 'arr' | 'duration'>
export type OutEvent = Pick<Event, 'id' | 'title' | 'location' | 'lat' | 'lng' | 'category' | 'time' | 'endTime' | 'duration' | 'notes'> & { transports?: OutTransport[] }

export function outEvent(e: Event, opts?: { notes?: boolean }): OutEvent
export function legText(t: OutTransport): string

export function airportZone(code: string | undefined, tz: string): string

export interface TripForCalendar {
    title: string
    startDate: string
    destinationId?: string
    days: Pick<Day, 'events'>[]
}
export function tripToIcs(trip: TripForCalendar, opts?: { tripId?: string; notes?: boolean; now?: number; homeZone?: string }): string

/** 這一站的開始、結束（UTC 毫秒）；沒填時間回傳 null */
export function spanOf(e: OutEvent, iso: string, tz: string): { start: number; end: number } | null
