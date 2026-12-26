import L from 'leaflet'
import { METRO_CITIES } from '../data/metro'
import { loadMetro, type MetroLine } from './metro'
import { firstClear, textWidth, type Box } from './metroLabels'
import { escapeHtml } from './escapeHtml'

/** 縮到比這個小就不畫，整個城市只剩一小團 */
const MIN_ZOOM = 11
const STATION_ZOOM = 13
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
    const lines = L.layerGroup().addTo(map)
    const marks = L.layerGroup().addTo(map)
    const renderer = L.svg({ pane: PANE })
    let alive = true
    let turn = 0
    /** 軌道只有城市或粗細變了才重畫，移動地圖時只換站名 */
    let drawn = ''

    const drawTracks = (cities: MetroLine[][], thick: boolean) => {
        lines.clearLayers()
        const base = { pane: PANE, renderer, interactive: false, lineCap: 'round', lineJoin: 'round' } as const
        const weight = thick ? 5 : 3
        // 共用軌道的地方，排在前面的線蓋在上面
        for (const city of cities) for (const line of [...city].reverse()) {
            L.polyline(line.tracks, { ...base, color: '#fff', weight: weight + 2.5 }).addTo(lines)
            L.polyline(line.tracks, { ...base, color: line.color, weight }).addTo(lines)
        }
    }
    const drawMarks = (cities: MetroLine[][], zoom: number) => {
        marks.clearLayers()
        const view = map.getBounds(), size = map.getSize(), taken: Box[] = []
        const put = (box: Box | null, html: string) => {
            if (!box) return
            taken.push(box)
            L.marker(map.containerPointToLatLng([box.x, box.y]), { pane: PANE, interactive: false, keyboard: false, zIndexOffset: 10_000, icon: L.divIcon({ className: 'metro-label', html, iconSize: [0, 0] }) }).addTo(marks)
        }
        for (const city of cities) {
            for (const line of city) {
                const seen = line.tracks[0].filter(p => view.contains(p)).map(p => map.latLngToContainerPoint(p))
                if (!seen.length) continue
                // 從畫面中間那段開始找空位；撞到別條線的名稱就往旁邊挪
                const spots = [0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95].map(k => seen[Math.floor((seen.length - 1) * k)])
                put(firstClear(spots.map(p => [p.x, p.y]), textWidth(line.name, 10) + 16, 18, taken, size), `<span class="metro-badge" style="background:${line.color}">${escapeHtml(line.name)}</span>`)
            }
            if (zoom < STATION_ZOOM) continue
            const named = new Set<string>()
            for (const line of [...city].reverse()) for (const s of line.stations) {
                if (!view.contains(s.at)) continue
                L.circleMarker(s.at, { pane: PANE, renderer, interactive: false, radius: zoom >= NAME_ZOOM ? 5 : 3, color: line.color, weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(marks)
                // 轉乘站在每條線都有一個點，名字寫一次就好
                if (zoom < NAME_ZOOM || named.has(s.name)) continue
                named.add(s.name)
                const p = map.latLngToContainerPoint(s.at), w = textWidth(s.name, 11)
                put(firstClear([[p.x, p.y + 15], [p.x, p.y - 15], [p.x + w / 2 + 9, p.y], [p.x - w / 2 - 9, p.y]], w, 14, taken, size), `<span class="metro-name">${escapeHtml(s.name)}</span>`)
            }
        }
    }

    const draw = async () => {
        const mine = ++turn
        const zoom = map.getZoom(), view = map.getBounds()
        const near = zoom < MIN_ZOOM ? [] : METRO_CITIES.filter(({ box: [s, w, n, e] }) => view.intersects([[s, w], [n, e]]))
        const cities = await Promise.all(near.map(loadMetro))
        if (!alive || mine !== turn) return
        // 底圖顏色多時跟著淡下來，路線才看得清楚（style.css）
        map.getContainer().classList.toggle('metro-on', cities.length > 0)
        const thick = zoom >= NAME_ZOOM
        const key = `${near.map(c => c.id)}|${thick}`
        if (key !== drawn) { drawTracks(cities, thick); drawn = key }
        drawMarks(cities, zoom)
    }
    const redraw = () => { void draw() }
    map.on('moveend', redraw)
    map.on('unload', () => { alive = false })
    // 地圖還沒設定位置時 getBounds 會出錯，等設定好才畫
    map.whenReady(redraw)
    return { dim: on => pane.classList.toggle('metro-dim', on) }
}
