import L from 'leaflet'
import type { Event } from '../stores/types'
import { formatKm, getRoute, legRouteMode, pointOf } from '../services/routing'

/**
 * 把一天的站依序連起來：先全部畫直線虛線；步行、開車那幾段查到實際道路後換成實線（點線看分鐘與距離）。
 * layer 被清掉重畫時，呼叫回傳的函式讓還在路上的查詢作廢。
 */
export function drawLegLines(layer: L.LayerGroup, events: Event[], color: string): () => void {
    let active = true
    const stops = events.filter(e => pointOf(e))
    for (let i = 1; i < stops.length; i++) {
        const a = pointOf(stops[i - 1])!
        const b = pointOf(stops[i])!
        const straight = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color, weight: 3, dashArray: '7, 8', opacity: 0.7 }).addTo(layer)
        // 中間隔著沒有座標的站時，這段交通不是從 a 出發，不能套用
        const adjacent = events.indexOf(stops[i]) - events.indexOf(stops[i - 1]) === 1
        const mode = adjacent ? legRouteMode(stops[i]) : null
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
