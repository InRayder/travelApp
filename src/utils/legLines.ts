import L from 'leaflet'
import type { Event } from '../stores/types'
import { formatKm, getRoute, legRouteMode, pointOf } from '../services/routing'
import { findRides, loadMetro, metroCityOf, type MetroRide, type Pt } from './metro'
import { rideTip, RideLabels } from './metroLabels'
import { escapeHtml } from './escapeHtml'

/** 沿著軌道畫要搭的那段捷運，兩頭用點線接到行程的站 */
function drawRides(layer: L.LayerGroup, rides: MetroRide[], a: Pt, b: Pt) {
    const round = { lineCap: 'round', lineJoin: 'round' } as const
    const walk = (from: Pt, to: Pt) => L.polyline([from, to], { ...round, color: '#7A7368', weight: 4, dashArray: '0.1, 8', interactive: false }).addTo(layer)
    walk(a, rides[0].from.at)
    rides.slice(1).forEach((r, i) => walk(rides[i].to.at, r.from.at))
    walk(rides[rides.length - 1].to.at, b)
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
 * onRide：畫了要搭的捷運時通知，讓其他路線變淡。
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
        const straight = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color, weight: 3, dashArray: '7, 8', opacity: 0.7 }).addTo(layer)
        // 中間隔著沒有座標的站時，這段交通不是從 a 出發，不能套用
        const adjacent = events.indexOf(stops[i]) - events.indexOf(stops[i - 1]) === 1
        if (!adjacent) continue
        const city = metroCityOf(pins[i - 1], pins[i])
        if (city && stops[i].transports?.some(t => t.line)) {
            void loadMetro(city).then(lines => {
                const rides = active ? findRides(stops[i].transports, pins[i - 1], pins[i], lines) : []
                if (!rides.length) return
                layer.removeLayer(straight)
                drawRides(layer, rides, pins[i - 1], pins[i])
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
