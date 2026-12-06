/**
 * 地圖底圖設定（集中管理，之後要換供應商只改這裡）
 *
 * CARTO 底圖自 2026 年起需要 API Key，未帶 Key 的圖磚會出現「API KEY REQUIRED」浮水印，
 * 因此改用 OpenStreetMap 官方圖磚：免費、不需要 Key，但須遵守其使用政策
 * （標示來源、不大量預先下載），適合個人規模的使用量。
 * https://operations.osmfoundation.org/policies/tiles/
 */
export const MAP_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

export const MAP_TILE_OPTIONS = {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19
}
