/** 地點類型：圖鑑收集的 20 種。圖示在 placeIcons.ts，代號一樣 */
export const PLACE_KINDS = [
    { id: 'shrine', name: '神社' },
    { id: 'temple', name: '寺廟' },
    { id: 'church', name: '教堂' },
    { id: 'castle', name: '城堡' },
    { id: 'heritage', name: '世界遺產' },
    { id: 'oldtown', name: '老街' },
    { id: 'museum', name: '博物館' },
    { id: 'art', name: '美術館' },
    { id: 'aquarium', name: '水族館' },
    { id: 'zoo', name: '動物園' },
    { id: 'park', name: '遊樂園' },
    { id: 'market', name: '市場' },
    { id: 'view', name: '展望台' },
    { id: 'garden', name: '庭園' },
    { id: 'nature', name: '國家公園' },
    { id: 'onsen', name: '溫泉' },
    { id: 'beach', name: '海灘' },
    { id: 'port', name: '港口' },
    { id: 'light', name: '燈塔' },
    { id: 'station', name: '車站' },
] as const

export type PlaceKind = (typeof PLACE_KINDS)[number]['id']

/** 類型在行程上的名稱 */
export const kindName = (id: PlaceKind) => PLACE_KINDS.find(k => k.id === id)!.name
