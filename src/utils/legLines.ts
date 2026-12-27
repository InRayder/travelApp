import L from 'leaflet'
import type { Event } from '../stores/types'
import { formatKm, getRoute, legRouteMode, pointOf } from '../services/routing'
import { findRides, loadMetro, metroCitiesOf, type MetroRide, type Pt } from './metro'
import { canHover, rideTip, RideLabels } from './metroLabels'
import { escapeHtml } from './escapeHtml'

/** 不知道實際怎麼走的路段：直線虛線 */
const OTHER = { weight: 3, dashArray: '7, 8', opacity: 0.7 }
const ROUND = { lineCap: 'round', lineJoin: 'round' } as const

export interface LegLines {
    /** layer 被清掉重畫時呼叫，讓還在路上的查詢作廢 */
    cancel: () => void
    /** 只亮這幾段（用抵達那站的順序），其他變淡；null 是全部照平常 */
    focus: (legs: number[] | null) => void
    /** 這幾段畫到哪裡（路會繞出兩站之間） */
    bounds: (legs: number[]) => L.LatLngBounds
}

/** 兩站之間的一段：線、底下的白邊、好點的透明範圍 */
class Leg extends L.FeatureGroup {
    private lit: boolean | null = null
    constructor(private onTap: () => void) { super() }

    line(path: Pt[], style: L.PolylineOptions, tip?: string) {
        L.polyline(path, { ...ROUND, color: '#fff', weight: (style.weight ?? 3) + 6, opacity: 0, interactive: false, className: 'leg-glow' }).addTo(this)
        const line = L.polyline(path, { ...ROUND, ...style, interactive: false }).addTo(this)
        // 線很細，手指點不到；加一條看不見的粗線接點擊
        const hit = L.polyline(path, { color: '#000', opacity: 0, weight: 26 }).on('click', e => { L.DomEvent.stop(e); hit.closeTooltip(); this.onTap() }).addTo(this)
        if (tip && canHover()) hit.bindTooltip(tip, { sticky: true })
        this.paint()
        return line
    }
    stop(at: Pt, color: string, name: string) {
        L.circleMarker(at, { radius: 6, color, weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(escapeHtml(name)).addTo(this)
        this.paint()
    }
    clear() { this.clearLayers() }
    /** true 亮、false 淡、null 平常 */
    set(on: boolean | null) { this.lit = on; this.paint(); if (on) this.bringToFront() }
    private paint() {
        this.eachLayer(l => {
            const el = (l as L.Path).getElement?.() as SVGElement | undefined
            if (!el) return
            el.style.opacity = this.lit === false ? '0.22' : ''
            if (el.classList.contains('leg-glow')) el.style.strokeOpacity = this.lit ? '1' : '0'
        })
    }
}

/** 沿著軌道畫要搭的那段捷運；走路的部分用點線接起來，搭別的車的部分用直線虛線 */
function drawRides(leg: Leg, rides: MetroRide[], a: Pt, b: Pt, color: string) {
    const link = (from: Pt, to: Pt, other: boolean) => leg.line([from, to], other ? { color, ...OTHER } : { color: '#7A7368', weight: 4, dashArray: '0.1, 8' })
    link(a, rides[0].from.at, rides[0].otherBefore)
    rides.slice(1).forEach((r, i) => link(rides[i].to.at, r.from.at, r.otherBefore))
    const last = rides[rides.length - 1]
    link(last.to.at, b, last.otherAfter)
    for (const r of rides) {
        leg.line(r.path, { color: r.line.color, weight: 7 }, rideTip(r))
        leg.stop(r.from.at, r.line.color, r.from.name)
        leg.stop(r.to.at, r.line.color, r.to.name)
    }
}

/**
 * 把一天的站依序連起來：先全部畫直線虛線；步行、開車那幾段查到實際道路後換成實線（點線看分鐘與距離）；
 * 搭捷運的段落，有那個城市的路網資料就沿著軌道畫。
 * onRide：畫了要搭的捷運時通知，讓顏色多的底圖淡下來。onTap：點了哪一段（抵達那站的順序）。
 * onNote：那一段查到的補充，給小卡寫（在哪站上下車、實際道路多遠）。
 */
export function drawLegLines(layer: L.LayerGroup, events: Event[], color: string, { onRide, onTap, onNote }: { onRide?: () => void; onTap?: (leg: number) => void; onNote?: (leg: number, note: string) => void } = {}): LegLines {
    let active = true
    let focused: number[] | null = null
    const stops = events.filter(e => pointOf(e))
    const at = (e: Event): Pt => [e.lat!, e.lng!]
    const pins = stops.map(at)
    const labels = new RideLabels(pins, onTap)
    const legs = new Map<number, Leg>()
    for (let i = 1; i < stops.length; i++) {
        const a = pointOf(stops[i - 1])!
        const b = pointOf(stops[i])!
        const index = events.indexOf(stops[i])
        const leg = new Leg(() => onTap?.(index)).addTo(layer) as Leg
        legs.set(index, leg)
        leg.line([pins[i - 1], pins[i]], { color, ...OTHER })
        // 中間隔著沒有座標的站時，這段交通不是從 a 出發，不能套用
        const adjacent = index - events.indexOf(stops[i - 1]) === 1
        if (!adjacent) continue
        const parts = stops[i].transports
        const cities = parts?.some(t => t.type === 'public' || t.type === 'express') ? metroCitiesOf(pins[i - 1], pins[i]) : []
        if (cities.length) {
            void Promise.all(cities.map(loadMetro)).then(all => {
                if (!active) return
                // 跨城市時，兩邊各找各的；只有一邊有搭就畫那一邊
                const rides = all.map(lines => findRides(parts, pins[i - 1], pins[i], lines)).find(r => r.length) ?? []
                if (!rides.length) return
                leg.clear()
                drawRides(leg, rides, pins[i - 1], pins[i], color)
                labels.addTo(layer)
                labels.add(rides, index)
                onNote?.(index, rides.map(r => `${r.line.name} ${r.from.name} → ${r.to.name}${r.guessed ? '（車站照距離推測）' : ''}`).join('、'))
                onRide?.()
            })
        }
        const mode = legRouteMode(stops[i])
        if (!mode) continue
        void getRoute(mode, a, b).then(route => {
            if (!active || !route) return
            const text = `${mode === 'walk' ? '步行' : '開車'} ${route.minutes} 分・${formatKm(route.km)}`
            leg.clear()
            leg.line(route.path, { color, weight: 5, opacity: 0.85 }, text)
            onNote?.(index, `實際道路：${text}`)
        })
    }
    return {
        cancel: () => { active = false },
        focus(on) {
            focused = on
            legs.forEach((leg, i) => leg.set(focused ? focused.includes(i) : null))
            labels.focus(on)
        },
        bounds: on => on.reduce((b, i) => (legs.has(i) ? b.extend(legs.get(i)!.getBounds()) : b), L.latLngBounds([])),
    }
}
