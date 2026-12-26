import { describe, expect, it } from 'vitest'
import { DEFAULT_BAR, MENU_ITEMS } from '../menuItems'

describe('選單清單', () => {
  it('id 不重複，每一項不是頁面就是動作，預設選單列都找得到', () => {
    const ids = MENU_ITEMS.map(i => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const i of MENU_ITEMS) expect(!!i.to !== !!i.action, i.id).toBe(true)
    for (const id of DEFAULT_BAR) expect(ids).toContain(id)
  })
})
