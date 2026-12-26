import L from 'leaflet'
import { METRO_CITIES } from '../data/metro'
import { loadMetro, type MetroLine } from './metro'
import { escapeHtml } from './escapeHtml'

/** 縮到比這個小就不畫，整個城市只剩一小團 */
const MIN_ZOOM = 11
const STATION_ZOOM = 12
const NAME_ZOOM = 14
const PANE = 'metro'

export interface MetroLayer {
    /** 有要搭的段落時，其他路線變淡 */
    dim: (on: boolean) => unknown
}

/** 在底圖和行程之間畫彩色的捷運路網；只畫得到有資料的城市（data/metro），地圖移到那裡才載入 */
export function addMetroLayer(map: L.Map): MetroLayer {
    const pane = map.getPane(PANE) ?? map.createPane(PANE)
    pane.style.zIndex = '350'
    pane.style.pointerEvents = 'none'
    const group = L.layerGroup().addTo(map)
    const renderer = L.svg({ pane: PANE })
    let alive = true
    let turn = 0

    const drawLine = (line: MetroLine, zoom: number) => {
        const base = { pane: PANE, renderer, interactive: false, lineCap: 'round', lineJoin: 'round' } as const
        const weight = zoom >= NAME_ZOOM ? 5 : 3.5
        L.polyline(line.path, { ...base, color: '#fff', weight: weight + 3 }).addTo(group)
        L.polyline(line.path, { ...base, color: line.color, weight }).addTo(group)
    }
    const drawStations = (line: MetroLine, zoom: number, named: Set<string>) => {
        for (const s of line.stations) {
            L.circleMarker(s.at, { pane: PANE, renderer, interactive: false, radius: zoom >= NAME_ZOOM ? 5 : 3, color: line.color, weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(group)
            // 轉乘站在每條線都有一個點，名字寫一次就好
            if (zoom < NAME_ZOOM || named.has(s.name)) continue
            named.add(s.name)
            label(s.at, `<span class="metro-name">${escapeHtml(s.name)}</span>`)
        }
    }
    const label = (at: L.LatLngExpression, html: string) =>
        L.marker(at, { pane: PANE, interactive: false, keyboard: false, zIndexOffset: 10_000, icon: L.divIcon({ className: 'metro-label', html, iconSize: [0, 0] }) }).addTo(group)

    const draw = async () => {
        const mine = ++turn
        const zoom = map.getZoom(), view = map.getBounds()
        const cities = zoom < MIN_ZOOM ? [] : METRO_CITIES.filter(({ box: [s, w, n, e] }) => view.intersects([[s, w], [n, e]]))
        const loaded = await Promise.all(cities.map(loadMetro))
        if (!alive || mine !== turn) return
        group.clearLayers()
        for (const lines of loaded) {
            const named = new Set<string>()
            // 共用軌道的地方，排在前面的線蓋在上面
            const order = [...lines].reverse()
            order.forEach(line => drawLine(line, zoom))
            if (zoom >= STATION_ZOOM) order.forEach(line => drawStations(line, zoom, named))
            for (const line of lines) {
                const seen = line.path.filter(p => view.contains(p))
                if (seen.length) label(seen[Math.floor(seen.length / 2)], `<span class="metro-badge" style="background:${line.color}">${escapeHtml(line.name)}</span>`)
            }
        }
    }
    const redraw = () => { void draw() }
    map.on('moveend', redraw)
    map.on('unload', () => { alive = false })
    // 地圖還沒設定位置時 getBounds 會出錯，等設定好才畫
    map.whenReady(redraw)
    return { dim: on => pane.classList.toggle('metro-dim', on) }
}
