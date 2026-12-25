import { describe, it, expect } from 'vitest'
import { avatarPlace, skyOf } from '../navAvatar'
import type { Day, Event } from '../../stores/types'

const ev = (title: string, time: string, o: Partial<Event> = {}) => ({ title, time, category: 'fun', cost: 0, ...o }) as Event
const days = [
    { events: [ev('搭機去福岡', '08:00', { category: 'flight' }), ev('太宰府天滿宮', '13:00', { lat: 33.5, lng: 130.5 }), ev('小倉城', '16:00', { lat: 33.9, lng: 130.9 })] },
    { events: [ev('海洋世界水族館', '10:00', { lat: 33.7, lng: 130.4 })] },
] as Day[]
const at = (d: string) => new Date(`${d}:00`)

describe('左上角阿琵頭像', () => {
    it('旅途中看下一站，天氣看今天第一個有座標的地點', () => {
        expect(avatarPlace('2027-01-02', days, {}, at('2027-01-02T11:00'))).toEqual({ scene: 'shrine', spot: { lat: 33.5, lng: 130.5 } })
        expect(avatarPlace('2027-01-02', days, {}, at('2027-01-02T15:30')).scene).toBe('castle')
        expect(avatarPlace('2027-01-02', days, {}, at('2027-01-02T22:00')).scene).toBe('night')
    })
    it('出發前每天換一個這趟的景點，不挑飛機；同一天不變', () => {
        const three = ['20', '21', '22'].map(d => avatarPlace('2027-01-02', days, {}, at(`2026-12-${d}T09:00`)))
        expect(new Set(three.map(p => p.scene))).toEqual(new Set(['shrine', 'castle', 'aquarium']))
        expect(three.every(p => p.spot)).toBe(true)
        expect(avatarPlace('2027-01-02', days, {}, at('2026-12-20T23:00')).scene).toBe(three[0].scene)
    })
    it('回國後不查天氣；還沒排行程是飛機', () => {
        expect(avatarPlace('2027-01-02', days, {}, at('2027-02-01T09:00')).spot).toBeNull()
        expect(avatarPlace('', [], {}, at('2027-02-01T09:00'))).toEqual({ scene: 'flight', spot: null })
    })
    it.each([[0, 0, 'clear'], [2, 10, 'clear'], [3, 10, 'cloud'], [45, 0, 'cloud'], [1, 60, 'rain'], [61, 20, 'rain'], [95, null, 'rain'], [73, 80, 'snow'], [86, 80, 'snow']])('天氣代碼 %s、降雨 %s%% → %s',
        (code, rain, want) => expect(skyOf({ code, rain })).toBe(want))
    it('還查不到天氣當晴天', () => expect(skyOf(null)).toBe('clear'))
})
