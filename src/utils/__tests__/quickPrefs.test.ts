import { describe, expect, it } from 'vitest'
import { cleanQuick, defaultSlots, putSlot, quickChoices } from '../quickPrefs'

const none = { bar: [], more: [], off: [], links: [] }

describe('阿琵的快速動作', () => {
  it('沒存過或壞掉就用預設', () => {
    expect(cleanQuick(null)).toEqual({ slots: [], left: 'expense', label: 'date' })
    expect(cleanQuick({ slots: ['find'], left: 'boom', label: 3 })).toEqual({ slots: [], left: 'expense', label: 'date' })
  })
  it('空著的格子留著，重複的只留第一個', () => {
    expect(cleanQuick({ slots: ['find', '', 'nav', 'find', 5], left: 'nav', label: 'both' })).toEqual({ slots: ['find', '', 'nav', '', ''], left: 'nav', label: 'both' })
  })
  it('放進已經用掉的功能時兩格對調，也能清空', () => {
    const s = defaultSlots(true)
    expect(putSlot(s, 0, 'find')).toEqual(['find', 'expense', 'arrive', 'ticket', 'receipt'])
    expect(putSlot(s, 1, 'nav')[1]).toBe('nav')
    expect(putSlot(['a', '', 'b', '', 'c'], 0, '')).toEqual(['', '', 'b', '', 'c'])
  })
  it('沒開通 AI 就沒有 AI 的動作', () => {
    const ids = quickChoices(none, { ai: false, tripId: 't' })[0].list.map(a => a.id)
    expect(ids).not.toContain('receipt')
    expect(ids).toContain('nav')
    expect(defaultSlots(false).every(id => ids.includes(id))).toBe(true)
  })
  it('自己加的連結和頁面也能放，別趟的連結不出現', () => {
    const link = (id: string, trip?: string) => ({ id, name: id, url: 'https://a.example/', icon: 'car', color: '#DFE8F2', trip })
    const added = quickChoices({ ...none, links: [link('l_1'), link('l_2', 'other')] }, { ai: true, tripId: 't' }).find(g => g.title === '我加的')
    expect(added?.list.map(a => a.id)).toEqual(['l_1'])
  })
})
