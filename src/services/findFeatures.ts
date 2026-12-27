/** 「找東西」找功能：選單的頁面、可以直接打開的功能、設定、使用說明。都在手機上比對，不用連網路 */
import { shallowRef } from 'vue'
import { fools } from '../composables/useFools'
import { FIND_LINKS, type FindLink } from '../data/findLinks'
import type { HelpFeature } from '../data/helpContent'
import type { MenuItem } from '../data/menuItems'
import { searchSettings, type SettingEntry } from '../data/settingsIndex'

export type FindTarget = { page: MenuItem } | { link: FindLink } | { setting: SettingEntry } | { help: string }
export interface FindHit { id: string; icon: string; label: string; sub: string; target: FindTarget }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

const help = shallowRef<HelpFeature[]>([])
let matches: ((f: HelpFeature, q: string) => boolean) | null = null
/** 使用說明的內容不小，打開「找東西」才下載；下載不到就只找選單和設定 */
export async function loadFindHelp() {
  if (help.value.length) return
  try {
    const m = await import('../data/helpContent')
    matches = m.matchesHelp
    help.value = m.allHelpFeatures()
  } catch (e) { console.warn('使用說明載入失敗', e) }
}

export const pageHit = (p: MenuItem): FindHit => ({ id: p.id, icon: p.icon, label: p.label, sub: p.hint ? `功能・${p.hint}` : '功能', target: { page: p } })

const linkHit = (f: HelpFeature, link: FindLink): FindHit => {
  const [head, ...tail] = (link.label || f.title).split('：')
  return { id: f.id, icon: link.icon, label: head, sub: tail.join('：') || f.what.split(/[，。；（]/)[0], target: { link } }
}

/** 名稱符合的排前面，再來是關鍵字；同一個地方只列一次 */
export function searchFeatures(query: string, pages: MenuItem[], ai: boolean): { open: FindHit[]; more: FindHit[] } {
  const q = norm(query)
  if (!q) return { open: [], more: [] }
  const all = help.value.filter(f => !f.secret || fools.found)
  const byTitle = all.filter(f => norm(`${FIND_LINKS[f.id]?.label || ''}${f.title}`).includes(q))
  const byWord = all.filter(f => !byTitle.includes(f) && f.keywords?.some(k => norm(k).includes(q)))
  const found = [...byTitle, ...byWord]
  // 名稱和關鍵字都沒有，才從說明的內文找
  const rest = found.length || q.length < 2 ? found : all.filter(f => matches?.(f, q))

  const open = pages.filter(p => norm(p.label).includes(q)).map(pageHit)
  const seen = new Set(pages.filter(p => norm(p.label).includes(q)).map(p => p.to || p.action))
  const more: FindHit[] = []
  for (const f of rest) {
    const link = FIND_LINKS[f.id]
    if (link && (ai || !link.ai)) {
      const where = link.to || link.act
      if (seen.has(where)) continue
      seen.add(where)
      open.push(linkHit(f, link))
    } else more.push({ id: f.id, icon: 'fa-solid fa-circle-question', label: f.title, sub: link?.ai ? '使用說明・要先開通 AI' : '使用說明', target: { help: f.id } })
  }
  const settings = searchSettings(q).slice(0, 3).map((s): FindHit => ({ id: `set-${s.tab}-${s.at || s.label}`, icon: 'fa-solid fa-gear', label: s.label, sub: '設定', target: { setting: s } }))
  return { open: open.slice(0, 6), more: [...settings, ...more.slice(0, 3)] }
}
