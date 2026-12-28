/** 聊天 App 提出的攻略、清單修改：對到現在的內容、列出前後差別、套用。行程的在 tripProposal.ts */
import { iconCategory } from '../../shared/lots'
import { CATEGORY_IDS, norm } from '../data/checklistTemplates'
import { mediaTypeOf } from '../services/shareInbox'
import type { ChecklistCategory, Guide } from '../stores/types'
import { webUrl } from './discounts'
import { CATEGORY, mapLink, type ChangeView } from './proposalView'

interface GuideSet {
    desc?: string
    tags?: string[]
    highlights?: string[]
    tips?: string
    link?: string
    place?: string
    lat?: number
    lng?: number
    category?: 'fun' | 'food' | 'shop' | 'stay'
    visited?: boolean
}
/** was：提案當時的內容，只有要改的欄位，原本沒寫的不會有 */
export type GuideChange = { type: 'guide'; name: string } & ({ op: 'add'; set: GuideSet } | { op: 'update'; was: GuideSet; set: GuideSet })
export type ListChange = { type: 'list'; list: string } & (
    | { op: 'add'; set: { text: string; link?: string } }
    | { op: 'update'; listId: string; itemId: string; was: { text: string; checked: boolean }; set: { text?: string; checked?: boolean; list?: string } }
    | { op: 'remove'; listId: string; itemId: string; was: { text: string; checked: boolean } })

type Guides = Record<string, Guide>

const ICON = { fun: 'fa-solid fa-location-dot', food: 'fa-solid fa-utensils', shop: 'fa-solid fa-bag-shopping', stay: 'fa-solid fa-bed' }
const COLOR = { fun: 'from-amber-400 to-orange-500', food: 'from-orange-400 to-red-500', shop: 'from-pink-500 to-red-600', stay: 'from-blue-500 to-indigo-600' }
const blank = (): Guide => ({
    id: crypto.randomUUID(), color: COLOR.fun, icon: ICON.fun, desc: '', tags: [], highlights: [], tips: '', original_url: '', thumbnail_url: '',
    media_type: 'web', location: { name: '' }, user_notes: '', status: 'want_to_go',
})
/** 名稱是使用者取的，「constructor」這種不能當成已經有 */
const guideOf = (guides: Guides, name: string): Guide | undefined => Object.prototype.hasOwnProperty.call(guides, name) ? guides[name] : undefined

/** 自己的筆記、照片、打過勾的重點都不動 */
function mergeGuide(g: Guide, set: GuideSet): Guide {
    const next: Guide = { ...g, location: { ...g.location } }
    for (const k of ['desc', 'tags', 'highlights', 'tips'] as const) if (set[k] !== undefined) Object.assign(next, { [k]: set[k] })
    if (webUrl(set.link)) {
        next.original_url = set.link
        next.media_type = mediaTypeOf(set.link!)
    }
    // 換了地點，舊圖釘是別的地方
    if (set.place !== undefined && set.place !== g.location?.name) next.location = { name: set.place }
    if (set.lat !== undefined && set.lng !== undefined) next.location.coordinates = [set.lat, set.lng]
    if (set.category && set.category !== iconCategory(g.icon)) Object.assign(next, { icon: ICON[set.category], color: COLOR[set.category] })
    if (set.visited !== undefined && set.visited !== (g.status === 'visited')) next.status = set.visited ? 'visited' : 'want_to_go'
    return next
}

const pinOf = (g?: Guide) => g?.location?.coordinates?.map(n => +n.toFixed(5)).join(', ') || ''
/** 列出來的欄位，順序就是畫面的順序。key 對到 was */
const FIELDS: { key: keyof GuideSet; label: string; text: (g: Guide) => string; was: (s: GuideSet) => string }[] = [
    { key: 'category', label: '類別', text: g => CATEGORY[iconCategory(g.icon)], was: s => CATEGORY[s.category || 'fun'] },
    { key: 'visited', label: '狀態', text: g => g.status === 'visited' ? '去過了' : '還沒去', was: s => s.visited ? '去過了' : '還沒去' },
    { key: 'place', label: '地點', text: g => g.location?.name || '', was: s => s.place || '' },
    { key: 'desc', label: '介紹', text: g => g.desc || '', was: s => s.desc || '' },
    { key: 'highlights', label: '重點', text: g => (g.highlights || []).join('\n'), was: s => (s.highlights || []).join('\n') },
    { key: 'tips', label: '提醒', text: g => g.tips || '', was: s => s.tips || '' },
    { key: 'tags', label: '標籤', text: g => (g.tags || []).join('、'), was: s => (s.tags || []).join('、') },
]

export function viewGuide(guides: Guides, c: GuideChange): ChangeView {
    const now = guideOf(guides, c.name), base = { type: c.op, title: c.name, day: -1, where: '攻略', about: 'guide' as const, lines: [] as ChangeView['lines'] }
    if (c.op === 'add' && now) return { ...base, state: 'same' }
    if (c.op === 'update' && !now) return { ...base, state: 'missing' }
    const next = mergeGuide(now || blank(), c.set)
    for (const f of FIELDS) {
        if (c.op === 'add' && (f.key === 'visited' || c.set[f.key] === undefined)) continue
        const from = now ? f.text(now) : '', to = f.text(next)
        if (from !== to) base.lines.push({ label: f.label, from, to })
    }
    const from = pinOf(now), to = pinOf(next)
    if (from !== to) base.lines.push({ label: '圖釘', from, to, ...(to ? { map: mapLink(to) } : {}) })
    const web = webUrl(next.original_url), old = webUrl(now?.original_url)
    if (web && web !== old) base.lines.push({ label: '網頁', from: old && new URL(old).hostname, to: '附上連結', web })
    if (c.op === 'add') return { ...base, state: 'ok' }
    const touched = FIELDS.some(f => c.set[f.key] !== undefined && f.text(now!) !== f.was(c.was))
    return { ...base, state: !base.lines.length ? 'same' : touched ? 'changed' : 'ok' }
}

export function applyGuide(guides: Guides, c: GuideChange) {
    guides[c.name] = mergeGuide(guideOf(guides, c.name) || blank(), c.set)
}

const listOf = (lists: ChecklistCategory[], name: string) => lists.find(l => l.name === name || (l.id === CATEGORY_IDS[name] && !lists.some(x => x.name === name)))
const has = (list: ChecklistCategory | undefined, text: string) => !!list?.items.some(i => norm(i.text) === norm(text))

export function viewList(lists: ChecklistCategory[], c: ListChange): ChangeView {
    const base = { type: c.op, day: -1, about: 'list' as const, lines: [] as ChangeView['lines'] }
    if (c.op === 'add') {
        const list = listOf(lists, c.list), web = webUrl(c.set.link)
        return {
            ...base, title: c.set.text, where: `清單：${list?.name || `${c.list}（新的）`}`, state: has(list, c.set.text) ? 'same' : 'ok',
            lines: web ? [{ label: '網頁', from: '', to: '附上連結', web }] : [],
        }
    }
    const list = lists.find(l => l.id === c.listId), item = list?.items.find(i => i.id === c.itemId)
    const view = { ...base, title: item?.text || c.was.text, where: `清單：${list?.name || c.list}` }
    if (!list || !item) return { ...view, state: 'missing' }
    const touched = item.text !== c.was.text || !!item.checked !== c.was.checked
    if (c.op === 'remove') return { ...view, state: touched ? 'changed' : 'ok' }
    const { text, checked, list: to } = c.set, tick = (v: boolean) => v ? '打勾' : '還沒打勾'
    if (text !== undefined && text !== item.text) view.lines.push({ label: '名稱', from: item.text, to: text })
    if (checked !== undefined && checked !== !!item.checked) view.lines.push({ label: '狀態', from: tick(!!item.checked), to: tick(checked) })
    if (to !== undefined && listOf(lists, to) !== list) view.lines.push({ label: '清單', from: list.name, to })
    return { ...view, state: !view.lines.length ? 'same' : touched ? 'changed' : 'ok' }
}

/** 沒有這個清單就新增；「行前準備」要用固定的 id，出發倒數才認得 */
function openList(lists: ChecklistCategory[], name: string): ChecklistCategory {
    const had = listOf(lists, name)
    if (had) return had
    const list: ChecklistCategory = { id: CATEGORY_IDS[name] || crypto.randomUUID(), name, items: [] }
    lists.push(list)
    return list
}

/** lists 是已經複製過的，直接改 */
export function applyList(lists: ChecklistCategory[], c: ListChange) {
    if (c.op === 'add') {
        const link = webUrl(c.set.link)
        openList(lists, c.list).items.push({ id: crypto.randomUUID(), text: c.set.text, checked: false, ...(link ? { link } : {}) })
        return
    }
    const list = lists.find(l => l.id === c.listId)!, at = list.items.findIndex(i => i.id === c.itemId), item = list.items[at]
    if (c.op === 'remove') {
        list.items.splice(at, 1)
        return
    }
    if (c.set.text !== undefined) item.text = c.set.text
    if (c.set.checked !== undefined) item.checked = c.set.checked
    const to = c.set.list === undefined ? list : openList(lists, c.set.list)
    if (to === list) return
    list.items.splice(at, 1)
    // 不同清單的 id 可能一樣（預設的清單都從 1 開始）
    to.items.push(to.items.some(i => i.id === item.id) ? { ...item, id: crypto.randomUUID() } : item)
}
