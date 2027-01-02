import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DayWeather } from '../../services/weather'
import StickerSheet, { type StickerCard } from '../collect/StickerSheet.vue'
import WeatherSheet from '../today/WeatherSheet.vue'

const global = { stubs: { 'font-awesome-icon': true, CityModel: { props: ['name'], template: '<i data-test="model">{{ name }}</i>' } } }
const hour = (h: number, temp: number, label = '晴') => ({ hour: h, temp, rain: 10, icon: 'fa-solid fa-sun', label })
const weather: DayWeather = { code: 0, max: 11, min: 4, rain: 10, label: '晴', icon: 'fa-solid fa-sun', hours: [hour(9, 6), hour(12, 9, '雨'), hour(21, 5)], at: { lat: 33.2665, lng: 131.369 }, elevation: 450 }

describe('天氣頁的立體小城市', () => {
    it('先看最接近現在的時段，點別的就換', async () => {
        const w = mount(WeatherSheet, { props: { isOpen: true, weather, now: new Date(2027, 0, 5, 13) }, global: { stubs: { 'font-awesome-icon': true, CityStage: { props: ['name', 'wx', 'hour'], template: '<div data-test="stage" :data-at="`${name} ${wx} ${hour}`"><slot /></div>' } } } })
        await flushPromises()
        expect(w.get('[data-test="stage"]').attributes('data-at')).toBe('由布院 雨 12')
        await w.findAll('[data-test="today-hourly"] button')[2].trigger('click')
        expect(w.get('[data-test="stage"]').attributes('data-at')).toBe('由布院 晴 21')
        expect(w.get('[data-test="weather-city"]').text()).toContain('5°')
    })
    it('畫不出立體圖的手機，時段和溫度照樣看得到', async () => {
        const w = mount(WeatherSheet, { props: { isOpen: true, weather, now: new Date(2027, 0, 5, 13) }, global })
        await flushPromises()
        expect(w.find('[data-test="city-stage"]').exists()).toBe(false)
        expect(w.findAll('[data-test="today-hourly"] button')).toHaveLength(3)
    })
})

describe('圖鑑的城市模型', () => {
    const info = { id: 'city:jp:由布院', name: '由布院', date: '' }
    const card = (o: Partial<StickerCard>): StickerCard => ({ id: info.id, title: '由布院', how: '', info, sticker: null, model: '由布院', count: 0, countUnit: '天', ...o })
    it('去過才看得到模型', () => {
        const got = { ...info, key: info.id, type: 'city' as const, date: '2027-01-05', lv: 1, tripId: 't', tripTitle: '九州' }
        expect(mount(StickerSheet, { props: { card: card({ sticker: got }) }, global }).get('[data-test="model"]').text()).toBe('由布院')
        expect(mount(StickerSheet, { props: { card: card({}) }, global }).find('[data-test="model"]').exists()).toBe(false)
        expect(mount(StickerSheet, { props: { card: card({ sticker: got, model: undefined }) }, global }).find('[data-test="model"]').exists()).toBe(false)
    })
})
