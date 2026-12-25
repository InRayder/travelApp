import { describe, it, expect } from 'vitest'
import { heroScene, sceneOf } from '../heroScene'
import type { Event } from '../../stores/types'

const ev = (title: string, category = 'fun', o: Partial<Event> = {}) => ({ title, category, time: '10:00', cost: 0, ...o }) as Event

describe('今天頁大格的插圖', () => {
    it.each([
        ['太宰府天滿宮', 'fun', 'shrine'], ['淺草寺', 'fun', 'oldtown'], ['小倉城', 'fun', 'castle'], ['海洋世界水族館', 'fun', 'aquarium'],
        ['上野動物園', 'fun', 'zoo'], ['迪士尼樂園', 'fun', 'park'], ['九州國立博物館', 'fun', 'museum'], ['大浦天主堂', 'fun', 'church'],
        ['福岡塔夜景', 'fun', 'view'], ['日歸溫泉', 'fun', 'onsen'], ['櫻井二見浦夫婦岩', 'fun', 'sea'], ['金鱗湖', 'fun', 'garden'], ['由布岳登山', 'fun', 'mountain'],
        ['一蘭拉麵', 'food', 'food'], ['唐戶市場', 'fun', 'food'], ['天神地下街', 'shop', 'shop'],
        ['特急 由布院之森', 'transport', 'train'], ['關門聯絡船', 'transport', 'sea'], ['前往福岡機場', 'transport', 'flight'], ['搭機返台', 'flight', 'flight'],
    ])('%s（%s）→ %s', (title, category, want) => expect(sceneOf(ev(title, category))).toBe(want))
    it('自己選的地點類型優先', () => {
        expect(sceneOf(ev('秘密景點', 'fun', { kind: 'castle' }))).toBe('castle')
    })
    it('看不出來的，同一站固定同一張', () => {
        expect(sceneOf(ev('ABC'))).toBe(sceneOf(ev('ABC')))
        expect(new Set(['A', 'B', 'C', 'D'].map(t => sceneOf(ev(t)))).size).toBe(4)
    })
    it('飯店：白天放行李看城市，晚上睡覺', () => {
        expect(sceneOf(ev('Hotel Hakata', 'stay', { time: '12:00' }))).toBe('view')
        expect(sceneOf(ev('Hotel Hakata', 'stay', { time: '21:00' }))).toBe('night')
    })
    it('走完了：晚上睡覺，白天留在最後一站；沒排行程是海邊', () => {
        expect(heroScene(null, ev('小倉城'), 20 * 60)).toBe('night')
        expect(heroScene(null, ev('小倉城'), 15 * 60)).toBe('castle')
        expect(heroScene(null, undefined, 600)).toBe('sea')
    })
})
