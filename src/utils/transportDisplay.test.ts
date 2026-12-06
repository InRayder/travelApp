import { describe, it, expect } from 'vitest'
import { summarizeTransports, legArrival, getTransportTitle } from './transportDisplay'

describe('transportDisplay', () => {
  it('單段：用 dep + duration 推算抵達', () => {
    expect(legArrival({ type: 'public', dep: '09:02', duration: 40 })).toBe('09:42')
  })
  it('多段：總時間以首段出發到末段抵達計算', () => {
    const s = summarizeTransports([
      { type: 'public', dep: '09:00', arr: '09:10', cost: 260 },
      { type: 'public', dep: '09:20', arr: '09:35', cost: 270 }
    ])
    expect(s).toEqual({ totalCost: 530, totalMinutes: 35, firstDep: '09:00', arrival: '09:35' })
  })
  it('沒有時間時改加總 duration', () => {
    expect(summarizeTransports([{ type: 'walk', duration: 5 }, { type: 'taxi', duration: 12, cost: 1500 }]).totalMinutes).toBe(17)
  })
  it('標題沿用手機版規則', () => {
    expect(getTransportTitle({ type: 'express', line: '特急 Sonic 9號' })).toBe('特急 Sonic 9號')
    expect(getTransportTitle({ type: 'walk' })).toBe('步行前往')
  })
})
