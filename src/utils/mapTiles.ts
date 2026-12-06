import L from 'leaflet'

/**
 * 地圖底圖樣式（集中管理，之後要加減供應商只改這裡）
 *
 * CARTO 底圖自 2026 年起需要 API Key，未帶 Key 的圖磚會出現「API KEY REQUIRED」浮水印，
 * 因此改提供幾種免 Key 的底圖讓使用者在「設定 → 偏好」自行選擇：
 * - OpenStreetMap 官方圖磚：須遵守使用政策（標示來源、不大量預先下載）
 *   https://operations.osmfoundation.org/policies/tiles/
 * - Esri（ArcGIS Online）底圖：免 Key 可直接取用，須標示來源；
 *   淺灰底圖只到 16 級，超過時放大顯示。
 */
export type MapStyleId = 'esri-gray' | 'osm-muted' | 'esri-street' | 'osm'

interface TileLayerDef {
  url: string
  options: L.TileLayerOptions
}

export interface MapStyle {
  id: MapStyleId
  label: string
  description: string
  layers: TileLayerDef[]
}

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
const ESRI_BASE = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const ESRI_ATTRIBUTION = 'Tiles &copy; <a href="https://www.esri.com/">Esri</a>'

export const MAP_STYLES: MapStyle[] = [
  {
    id: 'esri-gray',
    label: '簡潔淺灰',
    description: '只留路網和地名，行程圖釘最清楚',
    layers: [
      { url: `${ESRI_BASE}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, options: { attribution: `${ESRI_ATTRIBUTION} &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors`, maxNativeZoom: 16, maxZoom: 19 } },
      { url: `${ESRI_BASE}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, options: { maxNativeZoom: 16, maxZoom: 19 } }
    ]
  },
  {
    id: 'osm-muted',
    label: 'OSM 淡化',
    description: '資訊完整，但顏色調淡不搶眼',
    layers: [{ url: OSM_URL, options: { attribution: OSM_ATTRIBUTION, maxZoom: 19, className: 'map-tiles-muted' } }]
  },
  {
    id: 'esri-street',
    label: '街道地圖',
    description: '車站、地名清楚，接近一般導航地圖',
    layers: [{ url: `${ESRI_BASE}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`, options: { attribution: `${ESRI_ATTRIBUTION} &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors`, maxZoom: 19 } }]
  },
  {
    id: 'osm',
    label: 'OSM 標準',
    description: 'OpenStreetMap 原始配色，資訊最多',
    layers: [{ url: OSM_URL, options: { attribution: OSM_ATTRIBUTION, maxZoom: 19 } }]
  }
]

export const DEFAULT_MAP_STYLE: MapStyleId = 'esri-gray'

export function getMapStyle(id?: string | null): MapStyle {
  return MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES.find((s) => s.id === DEFAULT_MAP_STYLE)!
}

/** 把指定樣式的底圖加到地圖上，回傳加入的圖層（換樣式時先移除舊的） */
export function addBaseLayers(map: L.Map, id?: string | null): L.TileLayer[] {
  return getMapStyle(id).layers.map(({ url, options }) => L.tileLayer(url, options).addTo(map))
}

/** 換底圖：移除舊圖層、加上新樣式，回傳新圖層 */
export function replaceBaseLayers(map: L.Map, oldLayers: L.TileLayer[], id?: string | null): L.TileLayer[] {
  oldLayers.forEach((layer) => map.removeLayer(layer))
  return addBaseLayers(map, id)
}
