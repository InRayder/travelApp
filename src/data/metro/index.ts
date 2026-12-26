import type { MetroLine } from '../../utils/metro'

/**
 * 有彩色路網的城市。路線資料由 scripts/build-metro.mjs 產生，看到那個城市才載入。
 * 還沒加的城市，地圖放大後會看到底圖的捷運（utils/mapTiles.ts 的 showSubway），全部同一個顏色。
 */
export interface MetroCity {
    id: string
    /** 設定裡的清單用（components/settings/MetroSupport.vue） */
    name: string
    country: string
    /** 路網範圍 [南, 西, 北, 東]，要包住整個路網：底圖的捷運在範圍內只畫成淡灰色 */
    box: [number, number, number, number]
    load: () => Promise<MetroLine[]>
}

const lines = (m: { default: unknown }) => m.default as MetroLine[]

export const METRO_CITIES: MetroCity[] = [
    { id: 'tokyo', name: '東京', country: '日本', box: [35.5, 139.5, 35.86, 140], load: () => import('./tokyo.json').then(lines) },
    { id: 'osaka', name: '大阪', country: '日本', box: [34.5, 135.35, 34.87, 135.66], load: () => import('./osaka.json').then(lines) },
    { id: 'kyoto', name: '京都', country: '日本', box: [34.89, 135.65, 35.09, 135.85], load: () => import('./kyoto.json').then(lines) },
    { id: 'nagoya', name: '名古屋', country: '日本', box: [35.05, 136.8, 35.26, 137.08], load: () => import('./nagoya.json').then(lines) },
    { id: 'sapporo', name: '札幌', country: '日本', box: [42.96, 141.24, 43.14, 141.5], load: () => import('./sapporo.json').then(lines) },
    { id: 'fukuoka', name: '福岡', country: '日本', box: [33.53, 130.3, 33.645, 130.465], load: () => import('./fukuoka.json').then(lines) },
    { id: 'taipei', name: '台北、桃園', country: '台灣', box: [24.92, 121.17, 25.21, 121.65], load: () => import('./taipei.json').then(lines) },
    { id: 'taichung', name: '台中', country: '台灣', box: [24.08, 120.54, 24.22, 120.75], load: () => import('./taichung.json').then(lines) },
    { id: 'kaohsiung', name: '高雄', country: '台灣', box: [22.54, 120.23, 22.84, 120.43], load: () => import('./kaohsiung.json').then(lines) },
    { id: 'seoul', name: '首爾', country: '韓國', box: [37.22, 126.4, 37.8, 127.29], load: () => import('./seoul.json').then(lines) },
    { id: 'busan', name: '釜山', country: '韓國', box: [35.02, 128.84, 35.36, 129.25], load: () => import('./busan.json').then(lines) },
]
