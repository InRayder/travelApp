import L from 'leaflet'
import type { Event } from '../stores/types'
import { formatKm, getRoute, legRouteMode, pointOf } from '../services/routing'
import { findRides, loadMetro, metroCitiesOf, type MetroRide, type Pt } from './metro'
import { rideTip, RideLabels } from './metroLabels'
import { escapeHtml } from './escapeHtml'

/** 不知道實際怎麼走的路段：直線虛線 */
const OTHER = { weight: 3, dashArray: '7, 8', opacity: 0.7 }

/** 沿著軌道畫要搭的那段捷運；走路的部分用點線接起來，搭別的車的部分用直線虛線 */
function drawRides(layer: L.LayerGroup, rides: MetroRide[], a: Pt, b: Pt, color: string) {
    const round = { lineCap: 'round', lineJoin: 'round' } as const
    const link = (from: Pt, to: Pt, other: boolean) =>
        L.polyline([from, to], other ? { color, ...OTHER } : { ...round, color: '#7A7368', weight: 4, dashArray: '0.1, 8', interactive: false }).addTo(layer)
    link(a, rides[0].from.at, rides[0].otherBefore)
    rides.slice(1).forEach((r, i) => link(rides[i].to.at, r.from.at, r.otherBefore))
    const last = rides[rides.length - 1]
    link(last.to.at, b, last.otherAfter)
    for (const r of rides) {
        const tip = rideTip(r)
        L.polyline(r.path, { ...round, color: '#fff', weight: 11, interactive: false }).addTo(layer)
        L.polyline(r.path, { ...round, color: r.line.color, weight: 7 }).bindTooltip(tip, { sticky: true }).addTo(layer)
        for (const s of [r.from, r.to]) {
            L.circleMarker(s.at, { radius: 6, color: r.line.color, weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(escapeHtml(s.name)).addTo(layer)
        }
    }
}

/**
 * 把一天的站依序連起來：先全部畫直線虛線；步行、開車那幾段查到實際道路後換成實線（點線看分鐘與距離）；
 * 搭捷運的段落，有那個城市的路網資料就沿著軌道畫。
 * layer 被清掉重畫時，呼叫回傳的函式讓還在路上的查詢作廢。
 * onRide：畫了要搭的捷運時通知，讓顏色多的底圖淡下來。
 */
export function drawLegLines(layer: L.LayerGroup, events: Event[], color: string, onRide?: () => void): () => void {
    let active = true
    const stops = events.filter(e => pointOf(e))
    const at = (e: Event): Pt => [e.lat!, e.lng!]
    const pins = stops.map(at)
    const labels = new RideLabels(pins)
    for (let i = 1; i < stops.length; i++) {
        const a = pointOf(stops[i - 1])!
        const b = pointOf(stops[i])!
        const straight = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color, ...OTHER }).addTo(layer)
        // 中間隔著沒有座標的站時，這段交通不是從 a 出發，不能套用
        const adjacent = events.indexOf(stops[i]) - events.indexOf(stops[i - 1]) === 1
        if (!adjacent) continue
        const legs = stops[i].transports
        const cities = legs?.some(t => t.type === 'public' || t.type === 'express') ? metroCitiesOf(pins[i - 1], pins[i]) : []
        if (cities.length) {
            void Promise.all(cities.map(loadMetro)).then(all => {
                if (!active) return
                // 跨城市時，兩邊各找各的；只有一邊有搭就畫那一邊
                const rides = all.map(lines => findRides(legs, pins[i - 1], pins[i], lines)).find(r => r.length) ?? []
                if (!rides.length) return
                layer.removeLayer(straight)
                drawRides(layer, rides, pins[i - 1], pins[i], color)
                labels.addTo(layer)
                labels.add(rides)
                onRide?.()
            })
        }
        const mode = legRouteMode(stops[i])
        if (!mode) continue
        void getRoute(mode, a, b).then(route => {
            if (!active || !route) return
            layer.removeLayer(straight)
            L.polyline(route.path, { color, weight: 5, opacity: 0.85 })
                .bindTooltip(`${mode === 'walk' ? '步行' : '開車'} ${route.minutes} 分・${formatKm(route.km)}`, { sticky: true })
                .addTo(layer)
        })
    }
    return () => { active = false }
}
