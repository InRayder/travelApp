import { describe, expect, it } from 'vitest'
import { backUrl, dueAt, dueText } from '../parked'

const now = new Date(2027, 0, 6, 15, 10)
describe('東西放哪', () => {
  it('幾點前要拿：今天過了就算明天，看不懂就不記', () => {
    expect(new Date(dueAt('18:00', now)).getDate()).toBe(6)
    expect(new Date(dueAt('08:30', now)).getDate()).toBe(7)
    expect(dueAt('', now)).toBe('')
  })
  it('寫還有多久，快到了會標出來', () => {
    expect(dueText(dueAt('18:00', now), now)).toEqual({ text: '18:00 前要拿，還有 2 小時 50 分', soon: false })
    expect(dueText(dueAt('15:40', now), now)).toEqual({ text: '15:40 前要拿，還有 30 分', soon: true })
    expect(dueText(dueAt('08:30', now), now)!.text).toBe('明天 08:30 前要拿，還有 17 小時 20 分')
    expect(dueText(dueAt('18:00', now), new Date(2027, 0, 6, 18, 1))).toEqual({ text: '18:00 前要拿，已經過了', soon: true })
    expect(dueText(undefined, now)).toBeNull()
  })
  it('走回去的連結', () => {
    expect(backUrl({ lat: 33.5902, lng: 130.4207 })).toBe('https://www.google.com/maps/dir/?api=1&destination=33.590200,130.420700&travelmode=walking')
  })
})
