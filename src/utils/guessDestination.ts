/**
 * 沒設定目的地的行程（自己建的空白行程、匯入的舊行程），從內容看是去哪個國家。
 * 依序看：行程名稱 → 每一站的位置 → 幣別。看不出來就回 undefined（當成日本）。
 */
import { CITIES, COUNTRY_NAMES } from '../data/cities'
import { DESTINATION_PRESETS, findPreset } from '../data/destinations'
import type { Destination } from '../stores/types'
import { nearestCity } from './passport'

interface GuessStop { category?: string; location?: string; lat?: number; lng?: number }
export interface GuessTrip { title?: string; days?: { events?: GuessStop[] }[]; currency?: string }

/** 「大城」（泰國）會誤中「大城市」，不拿來比對文字 */
const NAMES: [name: string, country: string][] = [
    ...Object.entries(COUNTRY_NAMES).map(([id, name]): [string, string] => [name, id]),
    ...CITIES.filter(c => c[0] !== '大城').map((c): [string, string] => [c[0], c[1]]),
]

/** 文字裡提到的國家；提到兩個以上就不猜 */
function countryInText(text = ''): string {
    const t = text.replace(/臺/g, '台')
    const found = new Set(NAMES.filter(([name]) => t.includes(name)).map(([, id]) => id))
    return found.size === 1 ? [...found][0] : ''
}

function countryOfStops(trip: GuessTrip): string {
    const votes = new Map<string, number>()
    for (const e of (trip.days || []).flatMap(d => d.events || [])) {
        // 機場和車站可能在出發的國家
        if (e.category === 'flight' || e.category === 'transport') continue
        const id = (e.lat != null && e.lng != null && nearestCity({ lat: e.lat, lng: e.lng })?.country) || countryInText(e.location)
        if (id) votes.set(id, (votes.get(id) || 0) + 1)
    }
    const [first, second] = [...votes].sort((a, b) => b[1] - a[1])
    return first && first[1] !== second?.[1] ? first[0] : ''
}

/** 日圓是新行程的預設值，台幣很多人出國也拿來記帳，都看不出去哪；歐元有好幾國也不猜 */
function countryOfCurrency(currency = ''): string {
    if (currency === 'JPY' || currency === 'TWD') return ''
    const same = DESTINATION_PRESETS.filter(p => p.currency === currency)
    return same.length === 1 ? same[0].id : ''
}

export function guessDestination(trip: GuessTrip): Destination | undefined {
    const id = countryInText(trip.title) || countryOfStops(trip) || countryOfCurrency(trip.currency)
    if (!id) return undefined
    const p = findPreset(id)
    return p
        ? { id, country: p.country, language: p.language, languageName: p.languageName }
        : { id: 'custom', country: COUNTRY_NAMES[id], language: 'en-US', languageName: '英語' }
}
