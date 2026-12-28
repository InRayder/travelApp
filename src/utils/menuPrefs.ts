import { DEFAULT_BAR, LINK_COLORS, LINK_ICONS, MENU_GROUPS, MENU_ITEMS, type MenuGroup, type MenuItem, type MenuLink } from '../data/menuItems'

/** 自訂選單怎麼排。只存 id 的順序和自訂連結；存取在 src/services/menu.ts */
export type Place = 'bar' | 'more' | 'off'
export interface MenuPrefs {
  bar: string[]; more: string[]; off: string[]; links: MenuLink[]
  /** 啟用中的「我的頁面」：讀的時候才放進來（services/menu.ts），不存在這裡 */
  pages?: MenuItem[]
  /** 這趟有玩祕密行動：沒有的話，那一項到處都不列出來。也是讀的時候才放 */
  secret?: boolean
}

export const PLACES: Place[] = ['bar', 'more', 'off']
export const MAX_LINKS = 20
export const LINK_NAME_MAX = 12
/** 跟 firestore.rules 的 menuOk 一致 */
const MAX_IDS = 80
const URL_MAX = 1000

const blank = (): MenuPrefs => ({ bar: [], more: [], off: [], links: [] })

/** 存的內容整理過再用：壞的丟掉、重複的只留第一個 */
export function cleanMenu(raw: unknown): MenuPrefs {
  if (!raw || typeof raw !== 'object') return blank()
  const r = raw as Record<string, unknown>, seen = new Set<string>()
  const ids = (v: unknown) => (Array.isArray(v) ? v : []).filter((id): id is string => {
    if (typeof id !== 'string' || !id || id.length > 40 || seen.has(id)) return false
    seen.add(id)
    return true
  }).slice(0, MAX_IDS)
  const links = (Array.isArray(r.links) ? r.links : []).flatMap(cleanLink)
  return { bar: ids(r.bar), more: ids(r.more), off: ids(r.off), links: links.filter((l, i) => links.findIndex(x => x.id === l.id) === i).slice(0, MAX_LINKS) }
}

function cleanLink(raw: unknown): MenuLink[] {
  const l = raw as Partial<MenuLink> | null
  if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !/^l_[\w-]{1,38}$/.test(l.id)) return []
  if (typeof l.name !== 'string' || !l.name.trim() || typeof l.url !== 'string' || linkProblem(l.url)) return []
  return [{
    id: l.id, name: l.name.trim().slice(0, LINK_NAME_MAX), url: l.url.trim(),
    icon: LINK_ICONS.some(i => i.id === l.icon) ? l.icon! : 'link',
    color: LINK_COLORS.some(c => c.id === l.color) ? l.color! : LINK_COLORS[0].id,
    ...(typeof l.trip === 'string' && l.trip ? { trip: l.trip.slice(0, 80) } : {}),
  }]
}

/** 自己排過了沒 */
export const isSorted = (p: MenuPrefs) => p.bar.length + p.more.length + p.off.length > 0

/**
 * 每一項現在放哪裡，一項不漏。沒排過就是預設；排好之後才推出的功能放在「更多」最後面。
 * 這一版不認得的 id 留著，別台裝置比較新時才不會被洗掉。
 */
export function placesOf(p: MenuPrefs): Record<Place, string[]> {
  const out = isSorted(p) ? { bar: [...p.bar], more: [...p.more], off: [...p.off] } : { bar: [...DEFAULT_BAR], more: [] as string[], off: [] as string[] }
  const linkIds = p.links.map(l => l.id)
  for (const k of PLACES) out[k] = out[k].filter(id => !id.startsWith('l_') || linkIds.includes(id))
  // 「設定」收起來就找不到回來的路
  if (out.off.includes('settings')) { out.off = out.off.filter(id => id !== 'settings'); out.more.push('settings') }
  const placed = new Set([...out.bar, ...out.more, ...out.off])
  for (const id of [...MENU_ITEMS.map(i => i.id), ...linkIds, ...(p.pages || []).map(i => i.id)]) if (!placed.has(id)) out.more.push(id)
  return out
}

/** id 換成畫面要的項目；不認得的跳過 */
export function menuEntries(p: MenuPrefs): Record<Place, MenuItem[]> {
  const known = new Set([...p.bar, ...p.more, ...p.off])
  const byId = new Map<string, MenuItem>(MENU_ITEMS.filter(i => !i.secret || p.secret).map(i => [i.id, known.size && !known.has(i.id) ? { ...i, isNew: true } : i]))
  for (const l of p.links) byId.set(l.id, { id: l.id, label: l.name, icon: `fa-solid fa-${l.icon}`, group: 'added', link: l, color: l.color })
  for (const i of p.pages || []) byId.set(i.id, i)
  const places = placesOf(p)
  const pick = (ids: string[]) => ids.map(id => byId.get(id)).filter((i): i is MenuItem => !!i)
  return { bar: pick(places.bar), more: pick(places.more), off: pick(places.off) }
}

export interface MenuSection { id: MenuGroup; title: string; note?: string; items: MenuItem[] }
export interface MenuLayout { bar: MenuItem[]; more: MenuSection[] }

/** 照什麼時候用分組，空的那組不列 */
export const groupMenu = (items: MenuItem[]): MenuSection[] =>
  MENU_GROUPS.map(g => ({ ...g, items: items.filter(i => i.group === g.id) })).filter(g => g.items.length)

/** 這個畫面的選單列放哪些、「更多」的每一組各有哪些。size：選單列放得下幾個，放不下的排在「更多」前面 */
export function menuLayout(p: MenuPrefs, o: { ai: boolean; tripId: string; size?: number }): MenuLayout {
  const e = menuEntries(p), show = (i: MenuItem) => (o.ai || !i.ai) && (!i.link?.trip || i.link.trip === o.tripId)
  const bar = e.bar.filter(show), size = o.size ?? bar.length
  const rest = [...bar.slice(size), ...e.more.filter(show)]
  return { bar: bar.slice(0, size), more: groupMenu(rest) }
}

/** 現在這一頁不在選單列上：從「更多」、收起來的功能或裡面再點進去的 */
export const inMore = (layout: MenuLayout, path: string) =>
  (MENU_ITEMS.some(i => i.to === path) || path.startsWith('/pages/')) && !layout.bar.some(i => i.to === path)

/** 搬到另一個位置；at 沒給就放最後面 */
export function moveTo(p: MenuPrefs, id: string, place: Place, at?: number): MenuPrefs {
  const out = placesOf(p)
  if (id === 'settings' && place === 'off') place = 'more'
  for (const k of PLACES) out[k] = out[k].filter(x => x !== id)
  out[place].splice(at ?? out[place].length, 0, id)
  return { ...out, links: p.links }
}

/** 放進選單列：手機放滿了就排最後一個，原本那個往後移（手機上從「更多」打開） */
export const barSlot = (bar: unknown[], size: number) => Math.min(bar.length, size - 1)

/**
 * 手機底部選單的第 at 格換成 id。shown 是現在看得到的那幾格。
 * 已經在別格就對調；不然原本那個退到看得到的後面，手機上改從「更多」最前面打開。
 */
export function putBar(p: MenuPrefs, shown: string[], at: number, id: string): MenuPrefs {
  const out = placesOf(p), old = shown[at]
  if (old === id) return p
  if (shown.includes(id)) {
    if (!old) return p
    out.bar = out.bar.map(x => x === id ? old : x === old ? id : x)
    return { ...out, links: p.links }
  }
  for (const k of PLACES) out[k] = out[k].filter(x => x !== id)
  const last = shown[shown.length - 1]
  if (!old) { out.bar.splice(last ? out.bar.indexOf(last) + 1 : 0, 0, id); return { ...out, links: p.links } }
  out.bar[out.bar.indexOf(old)] = id
  out.bar.splice(out.bar.indexOf(old === last ? id : last) + 1, 0, old)
  return { ...out, links: p.links }
}

/** 拖完之後三個位置的順序；畫面上沒列出來的（不認得的）接在後面 */
export function reorder(p: MenuPrefs, next: Record<Place, string[]>): MenuPrefs {
  const now = placesOf(p), listed = new Set(PLACES.flatMap(k => next[k]))
  const out = { bar: [...next.bar], more: [...next.more], off: [...next.off] }
  for (const k of PLACES) out[k].push(...now[k].filter(id => !listed.has(id)))
  return { ...placesOf({ ...out, links: p.links }), links: p.links }
}

// ---- 自訂連結 ----
export const LINK_VARS = ['城市', '國家', '日期'] as const
export type LinkVars = Record<(typeof LINK_VARS)[number], string>

/** 網址能不能用；可以就回傳空字串 */
export function linkProblem(url: string): string {
  const u = url.trim()
  if (!u) return '還沒填網址'
  if (u.length > URL_MAX) return '網址太長了'
  if (!/^https:\/\//i.test(u)) return '網址要用 https:// 開頭'
  if (/^https:\/\/[^/?#]*[{}]/i.test(u)) return '{ } 只能放在網站名稱後面'
  try { return new URL(u).hostname.includes('.') ? '' : '這個網址看起來不完整' } catch { return '這個網址看起來不完整' }
}

/** 把 {城市} 這些換成目前這趟的 */
export const fillLink = (url: string, vars: LinkVars) =>
  url.trim().replace(/\{(城市|國家|日期)\}/g, (_, k: keyof LinkVars) => encodeURIComponent(vars[k]))

/** 從網址猜一個名稱：www.klook.com → Klook */
export function nameFromUrl(url: string): string {
  if (linkProblem(url)) return ''
  const parts = new URL(url.trim()).hostname.replace(/^(www|m)\./, '').split('.')
  const tail = parts.length > 2 && /^(co|com|net|org|gov|edu|ne|or|go)$/.test(parts[parts.length - 2]) ? 3 : 2
  const name = parts[Math.max(0, parts.length - tail)]
  return (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, LINK_NAME_MAX)
}
