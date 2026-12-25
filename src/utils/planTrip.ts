/** 五步規劃的結果 → 行程裡的站、備案。純計算，不碰 store */
import type { Event } from '../stores/types'
import type { FoodOption } from '../services/planPolish'
import { foodLinkFor } from './foodLink'
import { AFTER_ARRIVAL, clock, WEEK, type Plan, type PlanRow, type PlanStop, type Point } from './stepPlan'
import { stringifyTime } from './time'
import { dayIsoDate } from './today'

export interface PlanMeal { key: string; day: number; meal: 'lunch' | 'dinner'; start: number; near: string }

/** 每天要吃飯的時段，和在哪一站附近。key 跟著附近的站走，換了站就不會套到別的地方的店 */
export function mealsOf(p: Plan, homeName: string): PlanMeal[] {
    return p.filled.flatMap(day => {
        const rows = p.lines[day].rows
        return rows.flatMap((r, i) => {
            if (!r.meal) return []
            const near = rows.slice(0, i).reverse().find(x => !x.meal) || rows.slice(i).find(x => !x.meal)
            return [{ key: `${r.meal}@${near?.id || `home${day}`}`, day, meal: r.meal, start: r.start, near: near?.name || homeName }]
        })
    })
}

export interface PlanNotes { food: Record<string, FoodOption>; points: Record<string, string>; tips: Record<string, string> }
export interface BuildInput {
    startDate: string
    arr: number | null
    dep: number | null
    city: string
    hotel: { name: string } & Partial<Point>
    currency?: string
    japan: boolean
    notes: PlanNotes
}

const at = (m: number) => stringifyTime(Math.min(m, 24 * 60 - 1))
const point = (p: Partial<Point>) => (Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: p.lat, lng: p.lng } : {})
export const ROUGH_TRAVEL = '用距離估的時間，出發前再查一次'

function stopEvent(x: PlanStop, o: BuildInput, time: string): Event {
    const closed = x.closed?.length ? `固定公休：星期${x.closed.map(d => WEEK[d]).join('、')}（遇到國定假日可能會改）` : ''
    return {
        id: crypto.randomUUID(),
        title: x.name,
        location: x.local || x.name,
        ...point(x),
        ...(x.mapUrl ? { mapUrl: x.mapUrl } : {}),
        category: x.category,
        time,
        cost: x.cost || 0,
        ...(x.cost && o.currency ? { currency: o.currency } : {}),
        notes: [o.notes.points[x.id], o.notes.tips[x.id], x.note, closed].filter(Boolean).join('\n'),
        ...(x.category === 'food' && o.japan ? { link: foodLinkFor({ japan: true, title: x.name, localName: x.local }) } : {}),
    }
}

function rowEvent(p: Plan, r: PlanRow, o: BuildInput, meal?: PlanMeal): Event {
    const time = at(r.start), endTime = at(r.start + r.min)
    if (!r.meal) {
        const t = r.travel
        return {
            ...stopEvent(p.stop(r.id), o, time), endTime,
            ...(t && t.mode !== 'unknown' ? { transports: [{ type: t.mode, dep: at(r.start - t.min), arr: time, duration: t.min, note: ROUGH_TRAVEL }] } : {}),
        }
    }
    const f = meal && o.notes.food[meal.key]
    const link = f ? foodLinkFor({ japan: o.japan, title: f.name, localName: f.local }) : ''
    return {
        id: crypto.randomUUID(),
        title: f ? f.name : r.name,
        location: f ? f.local || f.name : meal?.near || '',
        category: 'food', time, endTime, cost: 0,
        notes: f ? `${r.name}，${f.why}。AI 推薦的店，去之前先確認營業時間` : `店還沒挑，在「${meal?.near || o.city}」附近找`,
        ...(link ? { link } : {}),
        // 「午餐」不是店名，不要被圖鑑收進去
        ...(f ? {} : { dish: 'none' as const }),
    }
}

export function buildTrip(p: Plan, o: BuildInput): { days: Event[][]; backups: Event[] } {
    const last = p.D.length - 1
    const meals = new Map(mealsOf(p, o.hotel.name || o.city).map(m => [`${m.day}-${m.meal}`, m]))
    const days = p.D.map(i => {
        const events: Event[] = p.filled.includes(i) ? p.lines[i].rows.map(r => rowEvent(p, r, o, meals.get(`${i}-${r.meal}`))) : []
        if (i === 0 && o.hotel.name && last > 0) {
            const end = p.lines[0].rows[p.lines[0].rows.length - 1]
            events.push({
                id: crypto.randomUUID(), title: o.hotel.name, location: o.hotel.name, ...point(o.hotel), category: 'stay',
                time: at(o.arr !== null ? o.arr + AFTER_ARRIVAL - 15 : end && p.filled.includes(0) ? Math.min(end.start + end.min + 15, 23 * 60 + 30) : 15 * 60),
                cost: 0, notes: o.arr !== null && o.arr < 14 * 60 ? '先放行李，下午再入住' : '',
                stayInfo: { startDate: o.startDate, endDate: dayIsoDate(o.startDate, last), checkIn: '15:00', checkOut: '11:00' },
            })
        }
        if (i === 0 && o.arr !== null) events.push({
            id: crypto.randomUUID(), title: `抵達${o.city}`, location: `${o.city}機場`, category: 'flight', time: at(o.arr), cost: 0,
            notes: '航班編號還沒填', transports: [{ type: 'flight', arrAirport: o.city, arr: at(o.arr) }],
        })
        if (i === last && o.dep !== null) events.push({
            id: crypto.randomUUID(), title: '搭機返程', location: `${o.city}機場`, category: 'flight', time: at(o.dep), cost: 0,
            notes: `航班編號還沒填，${clock(Math.max(0, o.dep - 120))} 前到機場`, transports: [{ type: 'flight', depAirport: o.city, dep: at(o.dep) }],
        })
        return events.sort((a, b) => a.time.localeCompare(b.time))
    })
    return { days, backups: [...p.out, ...p.loose].map(id => ({ ...stopEvent(p.stop(id), o, '10:00'), duration: p.stayOf(id) })) }
}
