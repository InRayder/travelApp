import L from 'leaflet'
import { METRO_CITIES } from '../data/metro'

/**
 * 地圖底圖樣式（集中管理，之後要加減供應商只改這裡）
 *
 * 預設使用 OpenFreeMap 的向量地圖（https://openfreemap.org）：免費、不需要 API Key，
 * 由 MapLibre 在瀏覽器即時繪製，iPad 等 Retina 螢幕上的地名與線條一樣銳利
 * （點陣圖磚是 256px 圖片，在 2 倍螢幕會被放大而出現鋸齒）。
 * 另保留 OpenStreetMap 點陣圖磚作為「OSM 標準」選項，以及向量地圖載入失敗
 * （例如裝置不支援 WebGL）時的備援；OSM 圖磚須遵守使用政策：
 * https://operations.osmfoundation.org/policies/tiles/
 *
 * MapLibre 體積較大，只在第一次顯示向量地圖時才動態載入。
 */
export type MapStyleId = 'light' | 'bright' | 'colorful' | 'osm'

/** 設定頁預覽用的配色（背景、道路、水域、綠地） */
export interface MapStyleSwatch {
  land: string
  road: string
  major: string
  water: string
  park: string
}

export interface MapStyle {
  id: MapStyleId
  label: string
  description: string
  swatch: MapStyleSwatch
  /** 向量地圖的樣式網址；沒有的話代表點陣圖磚 */
  vectorStyleUrl?: string
}

export const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles'
const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

export const MAP_STYLES: MapStyle[] = [
  {
    id: 'light',
    label: '簡潔淺色',
    description: '只留路網和地名，行程圖釘最清楚',
    vectorStyleUrl: `${OPENFREEMAP_STYLE}/positron`,
    swatch: { land: '#F2F3F0', road: '#FFFFFF', major: '#E4E4E0', water: '#C8D3D6', park: '#E3EBDD' }
  },
  {
    id: 'bright',
    label: '明亮',
    description: '道路分級上色，車站與地標清楚',
    vectorStyleUrl: `${OPENFREEMAP_STYLE}/bright`,
    swatch: { land: '#F8F4F0', road: '#FFFFFF', major: '#FFCC88', water: '#A0C8F0', park: '#D8E8C8' }
  },
  {
    id: 'colorful',
    label: '彩色街道',
    description: '接近一般導航地圖，建築與綠地都有',
    vectorStyleUrl: `${OPENFREEMAP_STYLE}/liberty`,
    swatch: { land: '#F8F4F0', road: '#FFFFFF', major: '#FFEEAA', water: '#A0C8F0', park: '#CDE6B8' }
  },
  {
    id: 'osm',
    label: 'OSM 標準',
    description: 'OpenStreetMap 原始圖磚，資訊最多（Retina 螢幕較模糊）',
    swatch: { land: '#F2EFE9', road: '#FFFFFF', major: '#F9B29C', water: '#AAD3DF', park: '#C8FACC' }
  }
]

const SUBWAY_COLOR = '#4B7BB5'

export const DEFAULT_MAP_STYLE: MapStyleId = 'light'

/** 找不到（未設定或舊版的 esri-gray 等已移除樣式）時回到預設樣式 */
export function getMapStyle(id?: string | null): MapStyle {
  return MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES.find((s) => s.id === DEFAULT_MAP_STYLE)!
}

/**
 * OpenFreeMap 的地名預設顯示「羅馬拼音＋當地文字」，對中文使用者太擠；
 * 改成只顯示當地名稱（日本就是漢字／假名），沒有時才用英文。
 * 只改用到 name:latin 的標籤，道路編號等其他文字不動。
 */
export function localizeLabels<T extends { layers?: any[] }>(style: T): T {
  for (const layer of style.layers || []) {
    const field = layer.layout?.['text-field']
    if (field && JSON.stringify(field).includes('name:latin')) {
      layer.layout['text-field'] = ['coalesce', ['get', 'name'], ['get', 'name_en']]
    }
  }
  return style
}

/**
 * 底圖樣式預設不畫地下的捷運（簡潔淺色連車站都沒有），補上捷運線和車站。
 * 圖磚放大後才有捷運線，也沒有路線顏色，所以全部同一個藍色。
 * covered：已經有彩色路網的範圍（data/metro）。這裡改成淡灰色墊在下面，彩色路網沒收的線（例如橫濱地鐵）才不會消失；車站不重複畫。
 */
export function showSubway<T extends { layers?: any[] }>(style: T, covered: [number, number, number, number][] = []): T {
  const layers = style.layers
  if (!layers?.some((l) => l['source-layer'] === 'transportation')) return style
  const source = layers.find((l) => l['source-layer'] === 'transportation').source
  const inside = ['any', ...covered.map(([s, w, n, e]) => ['within', { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] }])]
  const transit = ['==', ['get', 'class'], 'transit']
  const line = { type: 'line', source, 'source-layer': 'transportation', minzoom: 14, layout: { 'line-cap': 'round', 'line-join': 'round' } }
  const firstLabel = layers.findIndex((l) => l.type === 'symbol')
  layers.splice(firstLabel < 0 ? layers.length : firstLabel, 0,
    { ...line, id: 'subway-covered', filter: ['all', transit, inside], paint: { 'line-color': '#B9BEC4', 'line-width': 1.5 } },
    { ...line, id: 'subway-casing', filter: ['all', transit, ['!', inside]], paint: { 'line-color': '#fff', 'line-width': 6 } },
    { ...line, id: 'subway', filter: ['all', transit, ['!', inside]], paint: { 'line-color': SUBWAY_COLOR, 'line-width': 3 } })
  const station = {
    source, 'source-layer': 'poi', minzoom: 13,
    filter: ['all', ['==', ['get', 'class'], 'railway'], ['in', ['get', 'subclass'], ['literal', ['station', 'halt', 'subway']]], ['!', inside]]
  }
  layers.push(
    { ...station, id: 'subway-station', type: 'circle', paint: { 'circle-radius': 4, 'circle-color': '#fff', 'circle-stroke-color': SUBWAY_COLOR, 'circle-stroke-width': 2 } },
    {
      ...station, id: 'subway-station-name', type: 'symbol',
      layout: { 'text-field': ['coalesce', ['get', 'name'], ['get', 'name_en']], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.6], 'text-max-width': 9 },
      paint: { 'text-color': '#2E5A80', 'text-halo-color': '#fff', 'text-halo-width': 1.5 }
    })
  return style
}

const osmLayer = () => L.tileLayer(OSM_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 })

const styleCache = new Map<string, Promise<any>>()
export const loadStyle = (url: string) => {
  if (!styleCache.has(url)) {
    styleCache.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`地圖樣式載入失敗：${r.status}`)
      return r.json()
    }).then(localizeLabels).catch((e) => {
      styleCache.delete(url)
      throw e
    }))
  }
  // 每張地圖各自一份，避免 MapLibre 改到共用物件
  return styleCache.get(url)!.then((s) => JSON.parse(JSON.stringify(s)))
}

export const loadMaplibre = () => Promise.all([
  import('maplibre-gl'),
  import('@maplibre/maplibre-gl-leaflet'),
  import('maplibre-gl/dist/maplibre-gl.css')
])

/**
 * 把指定樣式的底圖加到地圖上。回傳一個圖層群組（陣列形式，方便換樣式時移除）；
 * 向量地圖會在背景載入完成後才放進群組，失敗時改放 OSM 圖磚。
 * onReady：底圖畫出來（或改用圖磚）時通知，給畫面收掉「載入中」。
 */
export function addBaseLayers(map: L.Map, id?: string | null, onReady?: () => void): L.Layer[] {
  const style = getMapStyle(id)
  const group = L.layerGroup().addTo(map)
  // 樣式表用這個決定這天有搭捷運時，底圖要不要淡掉（style.css 的 metro-ride-on）
  const mark = (base: MapStyleId) => { map.getContainer().dataset.base = base }
  mark(style.id)
  if (!style.vectorStyleUrl) {
    osmLayer().addTo(group)
    onReady?.()
    return [group]
  }
  Promise.all([loadMaplibre(), loadStyle(style.vectorStyleUrl)])
    .then(([[, plugin], glStyle]) => {
      if (!map.hasLayer(group)) return // 載入期間已換樣式或地圖已移除
      // 不支援 WebGL 時 MapLibre 會丟錯，交給下面的 catch 改用點陣圖磚
      const gl = plugin.maplibreGL({ style: showSubway(glStyle, METRO_CITIES.map((c) => c.box)), attributionControl: { customAttribution: OPENFREEMAP_ATTRIBUTION } } as any)
      gl.addTo(group)
      if (onReady) gl.getMaplibreMap().once('idle', onReady)
    })
    .catch((e) => {
      console.warn('向量地圖無法顯示，改用 OpenStreetMap 圖磚', e)
      if (map.hasLayer(group)) {
        mark('osm')
        osmLayer().addTo(group)
      }
      onReady?.()
    })
  return [group]
}

/** 換底圖：移除舊圖層、加上新樣式，回傳新圖層 */
export function replaceBaseLayers(map: L.Map, oldLayers: L.Layer[], id?: string | null): L.Layer[] {
  oldLayers.forEach((layer) => map.removeLayer(layer))
  return addBaseLayers(map, id)
}
