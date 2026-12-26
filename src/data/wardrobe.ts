/** 阿琵的衣櫃：裝扮和背景的清單、怎麼拿到。圖在 components/mascot/wardrobeArt.ts、backdropArt.ts，代號一樣 */
import type { AchievementId } from './achievements'
import type { PlaceKind } from './placeKinds'

export const SLOTS = [
    { id: 'hat', name: '頭' }, { id: 'face', name: '臉' }, { id: 'neck', name: '脖子' }, { id: 'body', name: '身體' },
    { id: 'back', name: '背' }, { id: 'hand', name: '手' }, { id: 'feet', name: '腳' },
] as const
export type Slot = (typeof SLOTS)[number]['id']

/** 每張貼紙、每個成就換幾點；點數從圖鑑算，不另外存 */
export const POINTS = { sticker: 1, ach: 5 }

/** need 和 cost 都沒寫就是一開始就有 */
export type Need = { kind: PlaceKind; n: number } | { ach: AchievementId } | { city: string } | { countries: number } | { cities: number } | { winter: true }
export interface Gear { id: string; name: string; /** 怎麼拿到 */ how: string; need?: Need; /** 生活服裝：要用幾點換 */ cost?: number }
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
    // 特色服裝：拿到成就就有
    { id: 'captain', slot: 'hat', name: '機長帽', how: '拿到成就「飛上天」', need: { ach: 'fly' } },
    { id: 'chef', slot: 'hat', name: '廚師帽', how: '拿到成就「麵食控」', need: { ach: 'noodle' } },
    { id: 'santahat', slot: 'hat', name: '聖誕帽', how: '拿到成就「旅途聖誕」', need: { ach: 'xmas' } },
    { id: 'party', slot: 'hat', name: '派對帽', how: '拿到成就「旅途跨年」', need: { ach: 'newyear' } },
    { id: 'nightcap', slot: 'hat', name: '星星睡帽', how: '拿到成就「夜貓子」', need: { ach: 'owl' } },
    { id: 'blossom', slot: 'hat', name: '櫻花花冠', how: '拿到成就「櫻花季」', need: { ach: 'sakura' } },
    { id: 'camera', slot: 'neck', name: '底片相機', how: '拿到成就「攝影師」', need: { ach: 'photos' } },
    { id: 'pilot', slot: 'body', name: '機長制服', how: '拿到成就「繞地球一圈」', need: { ach: 'globe' } },
    { id: 'marine', slot: 'body', name: '水手服', how: '拿到成就「乘風破浪」', need: { ach: 'ferry' } },
    { id: 'maple', slot: 'body', name: '楓葉羽織', how: '拿到成就「賞楓」', need: { ach: 'maple' } },
    { id: 'santa', slot: 'body', name: '聖誕裝', how: '拿到成就「旅途聖誕」', need: { ach: 'xmas' } },
    { id: 'explorer', slot: 'body', name: '探險背心', how: '拿到成就「長途旅行」', need: { ach: 'long' } },
    { id: 'rider', slot: 'body', name: '騎士皮衣', how: '拿到成就「公路旅行」', need: { ach: 'drive' } },
    { id: 'seasons', slot: 'body', name: '四季和服', how: '拿到成就「四季旅人」', need: { ach: 'seasons' } },
    { id: 'jersey', slot: 'body', name: '老班底球衣', how: '拿到成就「老班底」', need: { ach: 'crew' } },
    { id: 'cape', slot: 'back', name: '獨行披風', how: '拿到成就「獨行俠」', need: { ach: 'solo' } },
    { id: 'sparkler', slot: 'hand', name: '仙女棒', how: '拿到成就「煙火大會」', need: { ach: 'firework' } },
    { id: 'quill', slot: 'hand', name: '羽毛筆', how: '拿到成就「手札完成」', need: { ach: 'book' } },
    { id: 'bouquet', slot: 'hand', name: '花束', how: '拿到成就「完美伴侶」', need: { ach: 'couple' } },
    { id: 'softcream', slot: 'hand', name: '抹茶霜淇淋', how: '拿到成就「甜點胃」', need: { ach: 'sweet' } },
    // 全身套裝拆開的每一件：條件跟整套一樣，所以會一次拿到
    { id: 'ninjahood', slot: 'hat', name: '忍者頭巾', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 } },
    { id: 'ninjasuit', slot: 'body', name: '忍者服', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 } },
    { id: 'katana', slot: 'back', name: '忍者刀', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 } },
    { id: 'shuriken', slot: 'hand', name: '手裏劍', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 } },
    { id: 'tabi', slot: 'feet', name: '忍者足袋', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 } },
    { id: 'dinohood', slot: 'hat', name: '恐龍頭套', how: '去過 3 間博物館', need: { kind: 'museum', n: 3 } },
    { id: 'dinosuit', slot: 'body', name: '恐龍裝', how: '去過 3 間博物館', need: { kind: 'museum', n: 3 } },
    { id: 'dinotail', slot: 'back', name: '恐龍尾巴', how: '去過 3 間博物館', need: { kind: 'museum', n: 3 } },
    { id: 'dinofeet', slot: 'feet', name: '恐龍腳', how: '去過 3 間博物館', need: { kind: 'museum', n: 3 } },
    { id: 'helmet', slot: 'hat', name: '太空頭盔', how: '去過 10 座城市', need: { cities: 10 } },
    { id: 'spacesuit', slot: 'body', name: '太空衣', how: '去過 10 座城市', need: { cities: 10 } },
    { id: 'lifepack', slot: 'back', name: '氧氣背包', how: '去過 10 座城市', need: { cities: 10 } },
    { id: 'starflag', slot: 'hand', name: '星星旗', how: '去過 10 座城市', need: { cities: 10 } },
    { id: 'moonboots', slot: 'feet', name: '月球靴', how: '去過 10 座城市', need: { cities: 10 } },
    { id: 'wizhat', slot: 'hat', name: '魔法帽', how: '去過 3 座遊樂園', need: { kind: 'park', n: 3 } },
    { id: 'robe', slot: 'body', name: '魔法長袍', how: '去過 3 座遊樂園', need: { kind: 'park', n: 3 } },
    { id: 'wand', slot: 'hand', name: '魔法棒', how: '去過 3 座遊樂園', need: { kind: 'park', n: 3 } },
    { id: 'curlshoes', slot: 'feet', name: '翹翹鞋', how: '去過 3 座遊樂園', need: { kind: 'park', n: 3 } },
    { id: 'gat', slot: 'hat', name: '韓式紗帽', how: '去過首爾', need: { city: '首爾' } },
    { id: 'hanbok', slot: 'body', name: '韓服長袍', how: '去過首爾', need: { city: '首爾' } },
    { id: 'fan', slot: 'hand', name: '花扇', how: '去過首爾', need: { city: '首爾' } },
    { id: 'kkotsin', slot: 'feet', name: '花鞋', how: '去過首爾', need: { city: '首爾' } },
    { id: 'lionhead', slot: 'hat', name: '獅頭', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 } },
    { id: 'lionsuit', slot: 'body', name: '獅身', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 } },
    { id: 'liontail', slot: 'back', name: '獅尾', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 } },
    { id: 'silkball', slot: 'hand', name: '繡球', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 } },
    { id: 'lionfeet', slot: 'feet', name: '獅腳', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 } },
    // 生活服裝：用點數換
    { id: 'cap', slot: 'hat', name: '棒球帽', how: '15 點', cost: 15 },
    { id: 'beret', slot: 'hat', name: '貝雷帽', how: '15 點', cost: 15 },
    { id: 'bucket', slot: 'hat', name: '漁夫帽', how: '10 點', cost: 10 },
    { id: 'phones', slot: 'hat', name: '耳罩耳機', how: '30 點', cost: 30 },
    { id: 'round', slot: 'face', name: '圓框眼鏡', how: '10 點', cost: 10 },
    { id: 'heart', slot: 'face', name: '愛心墨鏡', how: '20 點', cost: 20 },
    { id: 'bow', slot: 'neck', name: '點點領結', how: '10 點', cost: 10 },
    { id: 'bandana', slot: 'neck', name: '綠領巾', how: '10 點', cost: 10 },
    { id: 'stripe', slot: 'body', name: '條紋上衣', how: '10 點', cost: 10 },
    { id: 'plaid', slot: 'body', name: '格子襯衫', how: '20 點', cost: 20 },
    { id: 'aloha', slot: 'body', name: '花襯衫', how: '20 點', cost: 20 },
    { id: 'sweater', slot: 'body', name: '針織毛衣', how: '20 點', cost: 20 },
    { id: 'hoodie', slot: 'body', name: '連帽上衣', how: '25 點', cost: 25 },
    { id: 'raincoat', slot: 'body', name: '黃色雨衣', how: '25 點', cost: 25 },
    { id: 'overalls', slot: 'body', name: '吊帶褲', how: '25 點', cost: 25 },
    { id: 'denim', slot: 'body', name: '牛仔外套', how: '30 點', cost: 30 },
    { id: 'puffer', slot: 'body', name: '羽絨外套', how: '35 點', cost: 35 },
    { id: 'daypack', slot: 'back', name: '小綠背包', how: '20 點', cost: 20 },
    { id: 'boba', slot: 'hand', name: '珍珠奶茶', how: '10 點', cost: 10 },
    { id: 'trolley', slot: 'hand', name: '行李箱', how: '30 點', cost: 30 },
    { id: 'socks', slot: 'feet', name: '條紋襪', how: '10 點', cost: 10 },
    { id: 'sneaker', slot: 'feet', name: '紅布鞋', how: '15 點', cost: 15 },
    { id: 'bunny', slot: 'feet', name: '兔兔拖鞋', how: '20 點', cost: 20 },
]

/** 全身套裝：一次穿上好幾件。每一件都在 WEARS 裡，也能拆開跟別的搭 */
export interface WearSet extends Gear { on: Partial<Record<Slot, string>> }
export const SETS: WearSet[] = [
    { id: 'ninja', name: '忍者套裝', how: '去過 5 座城堡', need: { kind: 'castle', n: 5 }, on: { hat: 'ninjahood', body: 'ninjasuit', back: 'katana', hand: 'shuriken', feet: 'tabi' } },
    { id: 'dino', name: '恐龍套裝', how: '去過 3 間博物館', need: { kind: 'museum', n: 3 }, on: { hat: 'dinohood', body: 'dinosuit', back: 'dinotail', feet: 'dinofeet' } },
    { id: 'space', name: '太空人套裝', how: '去過 10 座城市', need: { cities: 10 }, on: { hat: 'helmet', body: 'spacesuit', back: 'lifepack', hand: 'starflag', feet: 'moonboots' } },
    { id: 'wizard', name: '魔法師套裝', how: '去過 3 座遊樂園', need: { kind: 'park', n: 3 }, on: { hat: 'wizhat', body: 'robe', hand: 'wand', feet: 'curlshoes' } },
    { id: 'hanbok', name: '韓服套裝', how: '去過首爾', need: { city: '首爾' }, on: { hat: 'gat', body: 'hanbok', hand: 'fan', feet: 'kkotsin' } },
    { id: 'lion', name: '醒獅套裝', how: '去過 5 間寺廟', need: { kind: 'temple', n: 5 }, on: { hat: 'lionhead', body: 'lionsuit', back: 'liontail', hand: 'silkball', feet: 'lionfeet' } },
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
