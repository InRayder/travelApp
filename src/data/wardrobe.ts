/** 阿琵的衣櫃：裝扮和背景的清單、怎麼拿到。圖在 components/mascot/wardrobeArt.ts、backdropArt.ts，代號一樣 */
import type { AchievementId } from './achievements'
import type { PlaceKind } from './placeKinds'

export const SLOTS = [
    { id: 'hat', name: '頭' }, { id: 'face', name: '臉' }, { id: 'neck', name: '脖子' }, { id: 'body', name: '身體' },
    { id: 'back', name: '背' }, { id: 'hand', name: '手' }, { id: 'feet', name: '腳' },
] as const
export type Slot = (typeof SLOTS)[number]['id']

/** 沒寫就是一開始就有 */
export type Need = { kind: PlaceKind; n: number } | { ach: AchievementId } | { city: string } | { countries: number } | { cities: number } | { winter: true }
export interface Gear { id: string; name: string; /** 怎麼拿到 */ how: string; need?: Need }
export interface Wear extends Gear { slot: Slot }

export const WEARS: Wear[] = [
    { id: 'bamboo', slot: 'hat', name: '斗笠', how: '一開始就有' },
    { id: 'sailor', slot: 'hat', name: '水手帽', how: '去過 3 個港口', need: { kind: 'port', n: 3 } },
    { id: 'towel', slot: 'hat', name: '溫泉毛巾', how: '去過 3 處溫泉', need: { kind: 'onsen', n: 3 } },
    { id: 'station', slot: 'hat', name: '站長帽', how: '拿到成就「鐵道迷」', need: { ach: 'rail' } },
    { id: 'kabuto', slot: 'hat', name: '武士頭盔', how: '去過 3 座城堡', need: { kind: 'castle', n: 3 } },
    { id: 'deer', slot: 'hat', name: '鹿角', how: '去過奈良', need: { city: '奈良' } },
    { id: 'knit', slot: 'hat', name: '毛帽', how: '拿到成就「賞雪」', need: { ach: 'snow' } },
    { id: 'shade', slot: 'face', name: '墨鏡', how: '去過 1 個海灘', need: { kind: 'beach', n: 1 } },
    { id: 'mask', slot: 'face', name: '潛水鏡', how: '去過 3 間水族館', need: { kind: 'aquarium', n: 3 } },
    { id: 'scarf', slot: 'neck', name: '圍巾', how: '一開始就有' },
    { id: 'omamori', slot: 'neck', name: '御守', how: '去過 5 間神社', need: { kind: 'shrine', n: 5 } },
    { id: 'lei', slot: 'neck', name: '花圈', how: '去過那霸', need: { city: '那霸' } },
    { id: 'happi', slot: 'body', name: '祭典法被', how: '一開始就有' },
    { id: 'yukata', slot: 'body', name: '浴衣', how: '去過 1 處溫泉', need: { kind: 'onsen', n: 1 } },
    { id: 'pack', slot: 'back', name: '護照背包', how: '去過 3 個國家', need: { countries: 3 } },
    { id: 'umbrella', slot: 'hand', name: '紅雨傘', how: '一開始就有' },
    { id: 'bag', slot: 'hand', name: '茄芷袋', how: '一開始就有' },
    { id: 'wagasa', slot: 'hand', name: '和傘', how: '去過京都', need: { city: '京都' } },
    { id: 'lamp', slot: 'hand', name: '燈籠', how: '去過 3 條老街', need: { kind: 'oldtown', n: 3 } },
    { id: 'slip', slot: 'feet', name: '藍白拖', how: '一開始就有' },
    { id: 'boots', slot: 'feet', name: '雨鞋', how: '拿到成就「走路健將」', need: { ach: 'walker' } },
    { id: 'geta', slot: 'feet', name: '木屐', how: '拿到成就「祭典」', need: { ach: 'festival' } },
]

export const BACKS: Gear[] = [
    { id: 'meadow', name: '草地', how: '一開始就有' },
    { id: 'mountain', name: '山', how: '一開始就有' },
    { id: 'sea', name: '海', how: '一開始就有' },
    { id: 'city', name: '城市', how: '一開始就有' },
    { id: 'port', name: '港口', how: '去過 2 個港口', need: { kind: 'port', n: 2 } },
    { id: 'onsen', name: '溫泉鄉', how: '去過 3 處溫泉', need: { kind: 'onsen', n: 3 } },
    { id: 'torii', name: '神社參道', how: '去過 5 間神社', need: { kind: 'shrine', n: 5 } },
    { id: 'snow', name: '雪國', how: '冬天出門 1 趟', need: { winter: true } },
    { id: 'oldtown', name: '老街燈籠', how: '去過 5 條老街', need: { kind: 'oldtown', n: 5 } },
    { id: 'aquarium', name: '水族館', how: '去過 3 間水族館', need: { kind: 'aquarium', n: 3 } },
    { id: 'sky', name: '雲上', how: '去過 5 個國家', need: { countries: 5 } },
    { id: 'night', name: '百萬夜景', how: '去過 20 座城市', need: { cities: 20 } },
]
