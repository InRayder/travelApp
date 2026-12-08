/**
 * 今日天氣：Open-Meteo（免費、不需金鑰），只抓當天的最高／最低溫、天氣代碼與降雨機率。
 * 只預報 16 天內，超過就回傳 null。結果在這次開啟 App 期間快取一小時。
 */
export interface DayWeather {
    code: number
    max: number
    min: number
    rain: number | null
    label: string
    icon: string
}

/** WMO 天氣代碼 → 中文與圖示 */
export function describeWeather(code: number): { label: string; icon: string } {
    if (code === 0) return { label: '晴', icon: 'fa-solid fa-sun' }
    if (code <= 2) return { label: '晴時多雲', icon: 'fa-solid fa-cloud-sun' }
    if (code === 3) return { label: '陰', icon: 'fa-solid fa-cloud' }
    if (code === 45 || code === 48) return { label: '霧', icon: 'fa-solid fa-smog' }
    if (code >= 51 && code <= 57) return { label: '毛毛雨', icon: 'fa-solid fa-cloud-rain' }
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: '雨', icon: 'fa-solid fa-cloud-showers-heavy' }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: '雪', icon: 'fa-solid fa-snowflake' }
    if (code >= 95) return { label: '雷雨', icon: 'fa-solid fa-cloud-bolt' }
    return { label: '多雲', icon: 'fa-solid fa-cloud' }
}

const cache = new Map<string, { at: number; value: DayWeather | null }>()

export async function fetchDayWeather(lat: number, lng: number, isoDate: string, fetcher: typeof fetch = fetch): Promise<DayWeather | null> {
    const key = `${lat.toFixed(2)},${lng.toFixed(2)},${isoDate}`
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < 3600_000) return hit.value
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}`
        + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`
        + `&timezone=auto&start_date=${isoDate}&end_date=${isoDate}`
    try {
        const res = await fetcher(url)
        if (!res.ok) return null
        const data = await res.json()
        const d = data?.daily
        if (!d || !d.time?.length || d.weather_code?.[0] == null) return null
        const code = Number(d.weather_code[0])
        const value: DayWeather = {
            code,
            max: Math.round(d.temperature_2m_max[0]),
            min: Math.round(d.temperature_2m_min[0]),
            rain: d.precipitation_probability_max?.[0] ?? null,
            ...describeWeather(code),
        }
        cache.set(key, { at: Date.now(), value })
        return value
    } catch {
        return null
    }
}
