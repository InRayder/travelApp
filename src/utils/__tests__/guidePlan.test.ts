import { describe, expect, it } from 'vitest'
import type { Day, Event, Guide } from '../../stores/types'
import { guideHit, guidePoint, keyLine, nearDays, nearest, nearText, splitPoint, stopsByGuide, suggestTime, tipLines } from '../guidePlan'

const ev = (title: string, x: Partial<Event> = {}): Event => ({ id: title, title, location: '', category: 'fun', time: '10:00', cost: 0, ...x })
const guide = (x: Partial<Guide> = {}): Guide => ({ color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '' }, status: 'want_to_go', ...x }) as Guide
const days: Day[] = [
    { dateStr: '1/4 (Mon)', events: [ev('博多運河城', { lat: 33.5898, lng: 130.4111, time: '14:30' })] },
    { dateStr: '1/5 (Tue)', events: [ev('特急 由布院之森', { category: 'transport', lat: 33.59, lng: 130.42 }), ev('金鱗湖', { linkedGuide: '由布院', lat: 33.2665, lng: 131.369, time: '12:00', endTime: '13:30' })] },
    { dateStr: '1/6 (Wed)', events: [] },
]

describe('攻略排好了沒', () => {
    it('看站連到哪篇攻略；搭車到那裡不算排了', () => {
        const m = stopsByGuide(days, ['由布院', '運河城', '柳川'])
        expect(m.get('由布院')!.map(s => s.event.title)).toEqual(['金鱗湖'])
        expect(m.get('運河城')![0].day).toBe(0)
        expect(m.has('柳川')).toBe(false)
    })
    it('站連的攻略刪掉了，改看站名；名稱長的優先', () => {
        const d: Day[] = [{ dateStr: '1/4', events: [ev('門司港懷舊區', { linkedGuide: '沒了' })] }]
        expect([...stopsByGuide(d, ['門司港', '門司港懷舊區']).keys()]).toEqual(['門司港懷舊區'])
    })
})

describe('離哪天最近', () => {
    it('比直線距離，空的一天沒有距離，搭的車不算地點', () => {
        const list = nearDays({ lat: 33.3157, lng: 131.4744 }, days)
        expect(list.map(n => n.event?.title)).toEqual(['博多運河城', '金鱗湖', undefined])
        expect(nearText(nearest(list), days)).toBe('離 1/5 11 公里')
        expect(nearText(nearest(nearDays({ lat: 33.592, lng: 130.405 }, days)), days)).toBe('1/4 順路')
    })
    it('不知道位置就不猜；沒有自己的位置時借行程上那一站的', () => {
        expect(nearest(nearDays(null, days))).toBeNull()
        expect(guidePoint(guide(), [{ day: 1, event: days[1].events[1] }])).toEqual({ lat: 33.2665, lng: 131.369 })
        expect(guidePoint(guide())).toBeNull()
    })
    it('時間接在最近那一站後面，空的一天從 10 點開始，太晚就停在 21 點', () => {
        const [a, b, c] = nearDays({ lat: 33.3, lng: 131.4 }, days)
        expect([suggestTime(a), suggestTime(b), suggestTime(c)]).toEqual(['15:30', '13:30', '10:00'])
        expect(suggestTime({ day: 0, km: 1, event: ev('x', { time: '23:30' }) })).toBe('21:00')
    })
})

describe('文字', () => {
    it('撇步拆成一條一條，拿掉編號', () => {
        expect(tipLines('七個地獄有共通券；從由布院搭巴士約 1 小時。')).toEqual(['七個地獄有共通券', '從由布院搭巴士約 1 小時'])
        expect(tipLines('1. 先劃位\n- 帶手套')).toEqual(['先劃位', '帶手套'])
        expect(tipLines('')).toEqual([])
    })
    it('重點拆成標題和說明，網址不拆', () => {
        expect(splitPoint('金鱗湖晨霧：氣溫低最明顯')).toEqual(['金鱗湖晨霧', '氣溫低最明顯'])
        expect(splitPoint('https://a.com')).toEqual(['https://a.com', ''])
    })
    it('一句話先用筆記；搜尋看得到重點和標籤，兩個字都要有', () => {
        const g = guide({ highlights: ['暖桌船'], tags: ['冬季限定'], desc: '水鄉。坐船。' })
        expect(keyLine(g)).toBe('暖桌船')
        expect(keyLine({ ...g, user_notes: '下次去' })).toBe('下次去')
        expect(keyLine({ ...g, highlights: [] })).toBe('水鄉')
        expect(guideHit('柳川', g, '柳川 冬季')).toBe(true)
        expect(guideHit('柳川', g, '柳川 溫泉')).toBe(false)
    })
})
