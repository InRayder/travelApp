/** 旅行護照用的城市清單：和伺服器共用，資料放在 shared/places.js */
export { CITIES, COUNTRY_NAMES, type CityRow } from '../../shared/places.js'

/** 國旗 emoji（徽章用） */
export function countryFlag(code: string): string {
    if (!/^[a-z]{2}$/.test(code)) return '🏳️'
    return String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65))
}
