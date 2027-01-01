import { describe, expect, it } from 'vitest'
import { MENU_ITEMS, type MenuLink } from '../../data/menuItems'
import { barSlot, cleanMenu, fillLink, inMore, linkProblem, menuEntries, menuLayout, moveTo, nameFromUrl, placesOf, putBar, reorder, type MenuLayout, type MenuPrefs } from '../menuPrefs'

const none = cleanMenu(null)
const link = (o: Partial<MenuLink> = {}): MenuLink => ({ id: 'l_1', name: '租車', url: 'https://car.example/', icon: 'car', color: '#DFE8F2', ...o })
const all = MENU_ITEMS.map(i => i.id).sort()
const ids = (l: { id: string }[]) => l.map(i => i.id)
/** 「更多」裡的某一組 */
const group = (l: MenuLayout, id: string) => ids(l.more.find(g => g.id === id)?.items || [])
const opt = { ai: true, tripId: 't1' }
const flat = (p: MenuPrefs) => Object.values(placesOf(p)).flat().sort()

describe('預設的選單', () => {
  it('跟以前一樣：手機 4 個、iPad 5 個，加上「更多」一項不漏', () => {
    for (const [size, bar] of [[4, ['today', 'itinerary', 'accounting', 'guides']], [5, ['today', 'itinerary', 'accounting', 'guides', 'checklist']]] as const) {
      const l = menuLayout({ ...none, secret: true }, { ...opt, size })
      expect(ids(l.bar)).toEqual(bar)
      expect([...ids(l.bar), ...l.more.flatMap(g => ids(g.items))].sort()).toEqual(all)
      expect(group(l, 'out')[0]).toBe(size === 4 ? 'checklist' : 'conversation')
    }
  })
  it('「更多」照什麼時候用來分，衣櫃也在裡面；空的那組不列', () => {
    const l = menuLayout(none, { ...opt, size: 3 })
    expect(l.more.map(g => [g.title, ids(g.items)])).toEqual([
      ['出門用', ['guides', 'checklist', 'conversation', 'ai-snap', 'booklet']],
      ['放進來、帶出去', ['share', 'takeout', 'recommend']],
      ['留作紀念', ['journal', 'recap', 'passport', 'wardrobe']],
      ['管理', ['trips', 'pages', 'help', 'settings']],
    ])
  })
  it('沒開通 AI 就沒有 AI 拍拍', () => {
    expect(group(menuLayout(none, { ai: false, tripId: '' }), 'out')).not.toContain('ai-snap')
  })
  it('不在選單列上的頁面，「更多」要亮起來；收起來的也是', () => {
    const l = menuLayout(moveTo(none, 'booklet', 'off'), { ...opt, size: 4 })
    expect(['/checklist', '/wardrobe', '/booklet', '/', '/connect'].map(p => inMore(l, p))).toEqual([true, true, true, false, false])
  })
})

describe('排選單', () => {
  it('手機底部的一格換掉：原本那個退到「更多」最前面，已經在別格就對調', () => {
    const three = (p: MenuPrefs) => ids(menuLayout(p, { ...opt, size: 3 }).bar)
    const a = putBar(none, three(none), 1, 'journal')
    expect(three(a)).toEqual(['today', 'journal', 'accounting'])
    expect(group(menuLayout(a, { ...opt, size: 3 }), 'out')[0]).toBe('itinerary')
    expect(three(putBar(a, three(a), 0, 'accounting'))).toEqual(['accounting', 'journal', 'today'])
    const last = putBar(none, three(none), 2, 'help')
    expect(placesOf(last).bar.slice(0, 4)).toEqual(['today', 'itinerary', 'help', 'accounting'])
    const empty = cleanMenu({ bar: ['today'], more: ['settings'], off: [] })
    expect(three(putBar(empty, ['today'], 2, 'settings'))).toEqual(['today', 'settings'])
    for (const p of [a, last]) expect(flat(p)).toEqual(all)
  })
  it('搬動之後一項不漏；設定不能收起來', () => {
    let p = moveTo(none, 'journal', 'bar', 0)
    p = moveTo(p, 'guides', 'off')
    p = moveTo(p, 'settings', 'off')
    expect(p.bar[0]).toBe('journal')
    expect(p.off).toEqual(['guides'])
    expect(flat(p)).toEqual(all)
    expect(placesOf(cleanMenu({ off: ['settings'] })).off).toEqual([])
  })
  it('手機選單列滿了，新的排第 4 個；沒滿就接在後面', () => {
    expect([barSlot([1, 2, 3, 4, 5], 4), barSlot([1, 2], 4)]).toEqual([3, 2])
    const p = moveTo(none, 'journal', 'bar', 3)
    expect(ids(menuLayout(p, { ...opt, size: 4 }).bar)).toEqual(['today', 'itinerary', 'accounting', 'journal'])
    expect(group(menuLayout(p, { ...opt, size: 4 }), 'out').slice(0, 2)).toEqual(['guides', 'checklist'])
  })
  it('排好之後才推出的功能進「更多」並標「新」；沒排過的不標', () => {
    const p = moveTo(none, 'guides', 'off')
    const old = { ...p, more: p.more.filter(id => id !== 'recap') }
    const more = menuEntries(old).more
    expect(more.filter(i => i.isNew).map(i => i.id)).toEqual(['recap'])
    expect(more[more.length - 1].id).toBe('recap')
    expect(menuEntries(none).more.some(i => i.isNew)).toBe(false)
  })
  it('別台裝置比較新、這一版不認得的項目留著，但不顯示', () => {
    const p = reorder({ ...none, bar: ['today', 'future'] }, { bar: ['itinerary', 'today'], more: [], off: [] })
    expect(p.bar).toEqual(['itinerary', 'today', 'future'])
    expect(ids(menuEntries(p).bar)).toEqual(['itinerary', 'today'])
  })
})

describe('自訂連結', () => {
  it('只收 https；{ } 不能放在網站名稱裡', () => {
    expect(linkProblem('https://a.com/{城市}')).toBe('')
    for (const bad of ['', 'http://a.com', 'javascript:alert(1)', 'https://{城市}.com', 'https://abc', 'https://']) expect(linkProblem(bad), bad).not.toBe('')
  })
  it('帶入這趟的資料會編碼，不會跑到別的網站', () => {
    expect(fillLink('https://a.com/s?q={城市}+祭典&d={日期}', { 城市: '福岡&x=1', 國家: '日本', 日期: '2027-01-04' })).toBe('https://a.com/s?q=%E7%A6%8F%E5%B2%A1%26x%3D1+祭典&d=2027-01-04')
  })
  it('從網址猜名稱', () => {
    expect(['https://www.klook.com/x', 'https://travel.rakuten.co.jp/', 'https://photos.google.com/a', 'bad'].map(nameFromUrl)).toEqual(['Klook', 'Rakuten', 'Google', ''])
  })
  it('只在這一趟的，換一趟就不顯示；放在「我加的」', () => {
    const p = { ...none, links: [link(), link({ id: 'l_2', trip: 't2' })] }
    expect(group(menuLayout(p, opt), 'added')).toEqual(['l_1'])
    expect(group(menuLayout(p, { ...opt, tripId: 't2' }), 'added')).toEqual(['l_1', 'l_2'])
  })
  it('存的內容壞掉的丟掉', () => {
    const p = cleanMenu({ bar: ['today', 'today', 3], more: 'x', links: [link(), link(), link({ id: 'l_3', url: 'javascript:1' }), { id: 'bad' }, link({ id: 'l_4', icon: 'evil', name: '一二三四五六七八九十一二三四' })] })
    expect(p.bar).toEqual(['today'])
    expect(p.links.map(l => [l.id, l.icon, l.name.length])).toEqual([['l_1', 'car', 2], ['l_4', 'link', 12]])
  })
  it('我的頁面：啟用中的沒排過就在「更多」，排過的照順序，沒有的跳過', () => {
    const page = { id: 'p_abc123', to: '/pages/p_abc123', label: '集章', icon: 'fa-solid fa-stamp', group: 'added' as const, color: '#DFE8F2' }
    const p = { ...cleanMenu(null), pages: [page] }
    expect(menuLayout(p, { ai: true, tripId: 't1' }).more.find(g => g.id === 'added')?.items).toEqual([page])
    const onBar = moveTo(p, page.id, 'bar', 0)
    expect(menuEntries({ ...onBar, pages: [page] }).bar[0]).toEqual(page)
    expect(menuEntries(onBar).bar.some(i => i.id === page.id)).toBe(false)
    expect(inMore(menuLayout(p, { ai: true, tripId: 't1' }), page.to)).toBe(true)
  })
})
