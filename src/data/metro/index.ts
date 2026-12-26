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
    /** 路網範圍 [南, 西, 北, 東]，要包住整個路網：範圍內不再畫底圖的捷運和車站，才不會疊兩層 */
    box: [number, number, number, number]
    load: () => Promise<MetroLine[]>
}

export const METRO_CITIES: MetroCity[] = [
    { id: 'fukuoka', name: '福岡', country: '日本', box: [33.53, 130.3, 33.645, 130.465], load: () => import('./fukuoka.json').then(m => m.default as unknown as MetroLine[]) },
]
