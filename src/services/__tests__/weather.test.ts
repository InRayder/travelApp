import { describe, it, expect, vi } from 'vitest'
import { describeWeather, fetchDayWeather } from '../weather'

describe('天氣', () => {
    it('WMO 代碼對應', () => {
        expect(describeWeather(0).label).toBe('晴')
        expect(describeWeather(63).label).toBe('雨')
        expect(describeWeather(73).label).toBe('雪')
    })
    it('解析 Open-Meteo 回應並快取', async () => {
        const fetcher = vi.fn(async () => new Response(JSON.stringify({
            daily: { time: ['2027-01-05'], weather_code: [3], temperature_2m_max: [9.6], temperature_2m_min: [1.2], precipitation_probability_max: [30] }
        })))
        const w = await fetchDayWeather(33.26, 131.36, '2027-01-05', fetcher as unknown as typeof fetch)
        expect(w).toMatchObject({ max: 10, min: 1, rain: 30, label: '陰' })
        await fetchDayWeather(33.26, 131.36, '2027-01-05', fetcher as unknown as typeof fetch)
        expect(fetcher).toHaveBeenCalledTimes(1)
    })
    it('逐 3 小時天氣（6–21 點）', async () => {
        const time = Array.from({ length: 24 }, (_, h) => `2027-01-06T${String(h).padStart(2, '0')}:00`)
        const fetcher = vi.fn(async () => new Response(JSON.stringify({
            daily: { time: ['2027-01-06'], weather_code: [61], temperature_2m_max: [8], temperature_2m_min: [2], precipitation_probability_max: [80] },
            hourly: { time, temperature_2m: time.map((_, h) => h), precipitation_probability: time.map(() => 50), weather_code: time.map(() => 0) },
        })))
        const w = await fetchDayWeather(33.5, 130.4, '2027-01-06', fetcher as unknown as typeof fetch)
        expect(w?.hours.map(h => h.hour)).toEqual([6, 9, 12, 15, 18, 21])
        expect(w?.hours[1]).toMatchObject({ temp: 9, rain: 50, icon: 'fa-solid fa-sun' })
    })
    it('失敗回傳 null', async () => {
        const fetcher = vi.fn(async () => { throw new Error('offline') })
        expect(await fetchDayWeather(1, 1, '2027-01-01', fetcher as unknown as typeof fetch)).toBeNull()
    })
})
