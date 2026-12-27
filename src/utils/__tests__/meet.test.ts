import { describe, expect, it } from 'vitest'
import { atOf, countdown, isActive, meetUrl, readMeet, readReply, timeChoices, whenText } from '../meet'
import { lotTime, mealName, nearLots } from '../lot'
import { drawLot, lotPool } from '../../../shared/lots'
import type { Guide } from '../../stores/types'

const now = new Date(2027, 0, 5, 14, 50)
const at = (h: number, m = 0, d = 5) => +new Date(2027, 0, d, h, m)

describe('集合的時間', () => {
  it('給接下來的整點和半點，至少留 15 分鐘', () => {
    expect(timeChoices(now)).toEqual(['15:30', '16:00', '16:30', '17:00'])
    expect(timeChoices(new Date(2027, 0, 5, 14, 45))[0]).toBe('15:00')
    expect(timeChoices(new Date(2027, 0, 5, 23, 40))[0]).toBe('00:00')
  })
  it('今天過了的時間算明天', () => {
    expect(atOf('16:00', now)).toBe(at(16))
    expect(atOf('09:00', now)).toBe(at(9, 0, 6))
    expect(atOf('', now)).toBeNaN()
    expect(whenText(at(16), now)).toBe('16:00')
    expect(whenText(at(9, 0, 6), now)).toBe('明天 09:00')
    expect(whenText(at(9, 0, 7), now)).toBe('1/7 09:00')
  })
  it('倒數和過了幾分鐘', () => {
    expect(countdown(at(16), +now)).toEqual({ big: '70', small: '分鐘後', past: false })
    expect(countdown(at(20), +now).small).toBe('小時後')
    expect(countdown(at(14, 50), +now)).toMatchObject({ big: '現在', past: true })
    expect(countdown(at(14, 45), +now)).toEqual({ big: '5', small: '分鐘前', past: true })
  })
  it('讀雲端的資料：缺的不要，取消和過一小時不算', () => {
    const d = { id: 'a', place: '鋼彈', at: at(14), tz: 'Asia/Tokyo', by: 'u', off: false }
    const m = readMeet({ ...d, lat: 33.5, lng: 130.4 })!
    expect(meetUrl(m)).toContain('33.5%2C130.4')
    expect(meetUrl(readMeet(d)!)).toContain(encodeURIComponent('鋼彈'))
    expect(readMeet({ ...d, at: 'x' })).toBeNull()
    expect(isActive(m, +now)).toBe(true)
    expect(isActive(m, at(15))).toBe(false)
    expect(isActive({ ...m, off: true }, +now)).toBe(false)
    expect(readReply({ meet: 'a', s: 'late', min: 10 })).toEqual({ meet: 'a', s: 'late', min: 10 })
    expect(readReply({ meet: 'a', s: 'x' })).toBeNull()
  })
})

const guide = (id: string, icon: string, more = {}) => ({ id, icon, status: 'want_to_go', ...more }) as unknown as Guide
const ev = (title: string, category: string, more = {}) => ({ id: title, title, category, time: '', location: '', cost: 0, ...more }) as never

describe('阿琵抽籤', () => {
  const guides = [
    { key: '一蘭拉麵', guide: guide('g1', 'fa-solid fa-bowl-food', { location: { name: '博多', coordinates: [33.59, 130.4] } }) },
    { key: '星野咖啡', guide: guide('g2', 'fa-solid fa-utensils') },
    { key: '太宰府', guide: guide('g3', 'fa-solid fa-torii-gate') },
    { key: '去過的店', guide: guide('g4', 'fa-solid fa-utensils', { status: 'visited' }) },
    { key: '排好的店', guide: guide('g5', 'fa-solid fa-utensils') },
  ]
  const backups = [ev('備案燒肉', 'food', { lat: 33.7, lng: 130.4 }), ev('一蘭拉麵', 'food'), ev('備案飯店', 'stay'), ev('巴士', 'transport')]
  const days = [{ events: [ev('晚餐：排好的店', 'food')] }]
  const pool = lotPool({ guides, backups, days })

  it('去過的、排好的、住宿和交通不放；同名的只放一支', () => {
    expect(pool.map(l => [l.title, l.kind, l.from])).toEqual([
      ['一蘭拉麵', 'meal', 'guide'], ['星野咖啡', 'cafe', 'guide'], ['太宰府', 'spot', 'guide'], ['備案燒肉', 'meal', 'backup'],
    ])
  })
  it('還有別支就不重複；都抽過了才重來；空的回 null', () => {
    const two = pool.filter(l => l.kind === 'meal')
    for (const r of [0, 0.5, 0.999]) expect(drawLot(two, ['g1'], () => r)!.title).toBe('備案燒肉')
    expect(drawLot(two, two.map(l => l.id), () => 0)!.title).toBe('一蘭拉麵')
    expect(drawLot([])).toBeNull()
  })
  it('附近只留 1 公里內，不知道位置的另外算', () => {
    const { near, lost } = nearLots(pool, { lat: 33.591, lng: 130.401 })
    expect(near.map(l => l.title)).toEqual(['一蘭拉麵'])
    expect(lost).toBe(2)
  })
  it('排在用餐時間，半夜不會排到隔天', () => {
    const t = (h: number, m: number) => new Date(2027, 0, 5, h, m)
    expect(lotTime('meal', t(10, 30))).toBe('12:00')
    expect(lotTime('meal', t(16, 0))).toBe('18:30')
    expect(lotTime('meal', t(19, 3))).toBe('19:40')
    expect(lotTime('spot', t(16, 0))).toBe('16:30')
    expect(lotTime('meal', t(23, 50))).toBe('23:50')
    expect([mealName(t(8, 0)), mealName(t(11, 0)), mealName(t(17, 0))]).toEqual(['早餐', '午餐', '晚餐'])
  })
})
