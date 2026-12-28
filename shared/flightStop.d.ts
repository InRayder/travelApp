import type { Event, Transport } from '../src/stores/types'

export interface FlightInfo { flightNo: string; from: string; to: string; time: string; endTime: string }
export type FlightLeg = Transport & { type: 'flight' }

export function flightKey(s?: string): string
export function flightLeg(f: FlightInfo): FlightLeg
export function flightStop(f: FlightInfo, dayIndex: number, dayCount: number): Pick<Event, 'location' | 'time' | 'title' | 'endTime'> & { category: 'flight'; transports: FlightLeg[] }
