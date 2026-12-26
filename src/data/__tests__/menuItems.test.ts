import { describe, expect, it } from 'vitest'
import { BAR, inMore, MENU_ITEMS, menuLayout } from '../menuItems'

describe('選單清單', () => {
  it('手機和 iPad 加起來看得到的功能一樣，沒有漏掉或重複', () => {
    const all = MENU_ITEMS.map(i => i.id).sort()
    for (const bar of [BAR.phone, BAR.tablet]) {
      const l = menuLayout(bar, { ai: true })
      expect([...l.bar, ...l.trip, ...l.mine].map(i => i.id).sort()).toEqual(all)
    }
    expect(new Set(all).size).toBe(all.length)
  })

  it('沒開通 AI 就沒有 AI 拍拍', () => {
    expect(menuLayout(BAR.phone, { ai: false }).trip.map(i => i.id)).not.toContain('ai-snap')
  })

  it('每一項不是頁面就是動作', () => {
    for (const i of MENU_ITEMS) expect(!!i.to !== !!i.action, i.id).toBe(true)
  })

  it('在「更多」裡的頁面，「更多」要亮起來', () => {
    const l = menuLayout(BAR.phone, { ai: false })
    expect([inMore(l, '/checklist'), inMore(l, '/wardrobe'), inMore(l, '/')]).toEqual([true, true, false])
    expect(inMore(menuLayout(BAR.tablet, { ai: false }), '/checklist')).toBe(false)
  })
})
