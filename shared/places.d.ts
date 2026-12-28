export type CityRow = [name: string, country: string, lat: number, lng: number, radiusKm?: number]
export interface GuessStop { category?: string; location?: string; lat?: number; lng?: number }
export interface GuessTrip { title?: string; days?: { events?: GuessStop[] }[]; currency?: string }

export const COUNTRY_NAMES: Record<string, string>
export const CITIES: CityRow[]
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number
export function nearestCity(p: { lat: number; lng: number }): { name: string; country: string } | null
export function guessCountry(trip: GuessTrip): string
