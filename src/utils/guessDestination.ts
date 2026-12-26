/** 沒設定目的地的行程（自己建的空白行程、匯入的舊行程），從內容看是去哪個國家；看不出來就回 undefined（當成日本） */
import { COUNTRY_NAMES, guessCountry, type GuessTrip } from '../../shared/places.js'
import { findPreset } from '../data/destinations'
import type { Destination } from '../stores/types'

export type { GuessTrip }

export function guessDestination(trip: GuessTrip): Destination | undefined {
    const id = guessCountry(trip)
    if (!id) return undefined
    const p = findPreset(id)
    return p
        ? { id, country: p.country, language: p.language, languageName: p.languageName }
        : { id: 'custom', country: COUNTRY_NAMES[id], language: 'en-US', languageName: '英語' }
}
