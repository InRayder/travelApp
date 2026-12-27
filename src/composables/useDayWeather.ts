import { computed, ref, watch, type Ref } from 'vue'
import { fetchDayWeather, type DayWeather } from '../services/weather'
import type { Event } from '../stores/types'

/** 那天的天氣：用第一個有座標的地點，沒有就用今晚住宿 */
export function useDayWeather(events: Ref<Event[]>, stay: Ref<Event | null>, isoDate: Ref<string>) {
    const spot = computed(() => {
        const e = events.value.find(ev => ev.lat && ev.lng) || stay.value
        return e?.lat && e?.lng ? { lat: e.lat, lng: e.lng } : null
    })
    const weather = ref<DayWeather | null>(null)
    watch([spot, isoDate], async ([at, date]) => {
        weather.value = null
        if (!at || !date) return
        const result = await fetchDayWeather(at.lat, at.lng, date)
        if (spot.value === at && isoDate.value === date) weather.value = result
    }, { immediate: true })
    return weather
}

export function weatherLine(w: DayWeather | null): string {
    if (!w) return ''
    const rainy = w.hours.filter(h => h.rain !== null && h.rain >= 50).map(h => `${h.hour} 點`)
    return `${w.label}，${w.min}–${w.max}°C${rainy.length ? `，${rainy.join('、')}可能下雨` : ''}`
}
