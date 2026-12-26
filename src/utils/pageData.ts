/**
 * 頁面用 ET.get() 拿得到的資料。一律一欄一欄挑出來，不能把整個物件丟過去：
 * 備註、確認碼、收款帳號、信用卡、連結、日記、AI 設定都不能給。加欄位前先看 shared/pageSpec.js 的說明有沒有寫到。
 */
import type { ChecklistCategory, Category, Day, Expense, TripBudget } from '../stores/types'
import type { PageData, PageStop } from '../../shared/pageSpec'
import type { ActualStops } from './actual'
import type { Collection } from './collection'
import { kindOf } from './placeKind'
import { kindName } from '../data/placeKinds'
import { dayIsoDate } from './today'

const TYPES: Record<string, string> = { fun: '景點', food: '美食', shop: '購物', stay: '住宿', transport: '交通', flight: '航班' }

export function tripData(t: { title: string; startDate: string; days: Day[]; travelers: string[]; destination: { country: string; city?: string } }): PageData['trip'] {
    const date = (i: number) => t.startDate ? dayIsoDate(t.startDate, i) : ''
    return {
        title: t.title, country: t.destination.country, city: t.destination.city || '', start: date(0), end: date(Math.max(0, t.days.length - 1)), people: t.travelers.length,
        days: t.days.map((d, i) => ({ date: date(i), stops: d.events.map((e, j): PageStop => {
            const kind = kindOf(e)
            return {
                id: e.id || `${i}-${j}`, name: e.title, time: e.time, type: TYPES[e.category] || '其他',
                ...(e.endTime ? { endTime: e.endTime } : {}), ...(e.location ? { place: e.location } : {}), ...(kind ? { kind: kindName(kind) } : {}),
                ...(e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : {}),
            }
        }) })),
    }
}

/** 旅伴的內部代號可能看得出是誰的帳號，換成 p1、p2 再給 */
const shortId = (travelers: string[], id: string) => { const i = travelers.indexOf(id); return i < 0 ? '' : `p${i + 1}` }
export const peopleData = (travelers: string[], names: Record<string, string>): PageData['people'] => travelers.map((id, i) => ({ id: shortId(travelers, id), name: names[id] || `旅伴 ${i + 1}` }))

/** 沒同意給旅伴名字的話，誰付的、誰分攤也不給 */
export function costData(t: { expenses: Expense[]; currency: string; budget?: TripBudget; categories: Category[]; travelers: string[] }, people: boolean): PageData['cost'] {
    const same = t.budget?.currency === t.currency ? t.budget : undefined
    const total = same?.total || Object.values(same?.categories || {}).reduce((a, b) => a + (b || 0), 0)
    return {
        currency: t.currency, ...(total ? { budget: total } : {}),
        items: t.expenses.filter(x => x.kind !== 'settlement').map(x => ({
            title: x.title, amount: x.amount, currency: x.currency, category: t.categories.find(c => c.id === x.category)?.name || x.category, date: x.date,
            ...(people ? { payer: shortId(t.travelers, x.payer), split: (x.split || []).map(id => shortId(t.travelers, id)).filter(Boolean) } : {}),
        })),
    }
}

export const listData = (lists: ChecklistCategory[]): PageData['list'] => lists.map(c => ({ name: c.name, items: c.items.map(i => ({ text: i.text, done: !!i.checked })) }))

export function collectData(c: Collection): PageData['collect'] {
    const types = (l: Collection['kinds']) => l.filter(k => k.all.length).map(k => ({ name: k.name, count: k.all.length, places: k.all.map(s => s.name) }))
    return {
        cities: c.cities.map(x => ({ name: x.name, country: x.country, first: x.sticker.date })), kinds: types(c.kinds), foods: types(c.foods),
        achievements: c.achievements.flatMap(a => a.sticker ? { name: a.name, first: a.sticker.date } : []),
    }
}

export const beenData = (stops: ActualStops): PageData['been'] => Object.entries(stops).filter(([, r]) => r.s === 'visited')
    .map(([id, r]) => ({ id, name: r.t, date: r.d, ...(r.a ? { arrived: r.a } : {}), ...(r.l ? { left: r.l } : {}) }))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.arrived || '').localeCompare(b.arrived || ''))
