/**
 * Vlog Studio 共用詞彙：風格、器材、景別、角度、運鏡、動機
 * 所有 UI、模板、AI 輸出驗證都使用同一組列舉值
 */
import type { Event, VlogAngle, VlogArc, VlogGear, VlogLength, VlogMotive, VlogMove, VlogShotSize, VlogShotType, VlogStyle } from '../../stores/trip'

export const VLOG_STYLES: Record<VlogStyle, { name: string; emoji: string; desc: string; pace: string; music: string; color: string }> = {
    cinematic: { name: '電影感', emoji: '🎬', desc: '慢節奏、寬景、留白', pace: '慢 · 平均 4 秒一顆', music: 'Ambient / Piano · 70–90 BPM', color: 'Teal & Orange 低飽和' },
    cozy: { name: 'Cozy 日常', emoji: '☕', desc: '生活感、近景細節多', pace: '中 · 平均 3 秒一顆', music: 'Lo-fi · 80–95 BPM', color: '暖色、柔光' },
    reels: { name: '快節奏 Reels', emoji: '⚡', desc: '卡點、轉場密集', pace: '快 · 平均 1 秒一顆', music: 'Trending · 120–128 BPM', color: '高對比、高飽和' },
    food: { name: '美食探店', emoji: '🍜', desc: '特寫、聲音、反應', pace: '中快 · 平均 2 秒一顆', music: 'Jazz / Funk · 100 BPM', color: '暖調、提亮' },
    couple: { name: '情侶旅行', emoji: '💞', desc: '互動、背影、牽手', pace: '中 · 平均 3 秒一顆', music: 'Indie Pop · 90–110 BPM', color: '柔和粉橘' },
    family: { name: '親子', emoji: '👨‍👩‍👧', desc: '孩子視角、真實反應', pace: '中 · 平均 3 秒一顆', music: 'Acoustic · 100 BPM', color: '明亮自然' },
}

export const VLOG_LENGTHS: Record<VlogLength, { label: string; sub: string; sec: number; scenes: [number, number]; defaultName: string }> = {
    '60s': { label: '60 秒', sub: 'Reels / Shorts', sec: 60, scenes: [4, 6], defaultName: '60 秒 Reels' },
    '3m': { label: '3 分鐘', sub: '精華 Vlog', sec: 180, scenes: [6, 10], defaultName: '3 分鐘精華' },
    '8m': { label: '8 分鐘+', sub: 'YouTube', sec: 480, scenes: [10, 20], defaultName: 'YouTube 完整版' },
}

export const VLOG_GEAR: Record<VlogGear, { name: string; icon: string; placeholder: string; desc: string; role: string }> = {
    phone: { name: '手機', icon: '📱', placeholder: '例：Pixel 10、iPhone 17', desc: '多焦段、微距、隨手拍', role: '構圖、細節、口播' },
    cam360: { name: '360 相機', icon: '🔮', placeholder: '例：Insta360 X6', desc: '後製取景、隱形自拍桿', role: '穿梭、跟拍、視差' },
    action: { name: '運動相機', icon: '🪖', placeholder: '例：GoPro、DJI Osmo Action', desc: '超廣角、防震、可固定', role: '第一人稱、移動' },
    camera: { name: '相機', icon: '📷', placeholder: '例：Sony ZV-E10', desc: '大感光元件、淺景深', role: '人像、夜景、質感' },
}
/** 沒有指定器材時，依序找使用者擁有的替代器材 */
export const GEAR_FALLBACK: VlogGear[] = ['phone', 'camera', 'action', 'cam360']

export const VLOG_ARC: Record<VlogArc, { label: string; color: string; hint: string }> = {
    hook: { label: '開場', color: '#f43f5e', hint: '前 3 秒留住人' },
    setup: { label: '出發', color: '#f59e0b', hint: '交代要去哪' },
    peak: { label: '高潮', color: '#0ea5e9', hint: '最精彩的一刻' },
    ending: { label: '收尾', color: '#8b5cf6', hint: '留下餘韻' },
}

export const SHOT_SIZE: Record<Exclude<VlogShotSize, '-'>, { name: string; why: string }> = {
    ELS: { name: '大遠景', why: '人與環境的關係' },
    LS: { name: '遠景', why: '交代空間' },
    MS: { name: '中景', why: '動作與互動' },
    CU: { name: '特寫', why: '引導共情' },
    ECU: { name: '大特寫', why: '讓觀眾「感覺到」細節' },
}
export const sizeName = (s: VlogShotSize) => (s === '-' ? '環境音' : SHOT_SIZE[s].name)

export const SHOT_ANGLE: Record<Exclude<VlogAngle, '-'>, string> = {
    eye: '平視',
    low: '仰角（賦予力量）',
    high: '俯角（呈現全貌）',
    ground: '低角度（貼近地面）',
}

export const SHOT_TYPE_LABEL: Record<VlogShotType, string> = {
    WIDE: '遠景', MED: '中景', CU: '特寫', BROLL: 'B-roll', AROLL: '口播', SOUND: '環境音',
}

export const MOTIVES: Record<VlogMotive, { name: string; cls: string; desc: string }> = {
    reveal: { name: '揭示', cls: 'bg-rose-100 text-rose-700', desc: '先遮住、再露出，製造「哇」的瞬間' },
    parallax: { name: '視差', cls: 'bg-sky-100 text-sky-700', desc: '前景和背景移動速度不同，讓平面變立體' },
    follow: { name: '跟隨', cls: 'bg-emerald-100 text-emerald-700', desc: '跟著主體走，觀眾有同行感' },
    calm: { name: '靜觀', cls: 'bg-zinc-100 text-zinc-600', desc: '鏡頭不動，讓觀眾靜靜看' },
    detail: { name: '細節', cls: 'bg-amber-100 text-amber-700', desc: '用特寫讓觀眾「感覺到」質地、味道' },
    transition: { name: '轉場', cls: 'bg-fuchsia-100 text-fuchsia-700', desc: '這顆是用來接到下一個場景的' },
    sound: { name: '聲音', cls: 'bg-indigo-100 text-indigo-700', desc: '這顆主要是錄聲音' },
    moment: { name: '瞬間', cls: 'bg-orange-100 text-orange-700', desc: '等到對的瞬間再錄（反應、光線、路人）' },
}

export const MOVES: Record<VlogMove, { name: string; how: string; tip: string; relation: string }> = {
    static: { name: '固定', how: '手肘夾緊或靠牆，讓「主體」動，不是鏡頭動。', tip: '至少 5 秒，剪輯才有空間', relation: '相機不動 → 主體在畫面裡移動，距離不變' },
    pan: { name: '水平搖', how: '雙腳固定、轉動腰部，3 秒轉 45°。', tip: '起幅、落幅各停 1 秒', relation: '相機原地左右轉 → 主體大小不變，背景橫向掃過' },
    tilt: { name: '上下搖', how: '由下往上揭露，速度比直覺再慢一半。', tip: '仰角揭露建築 = 力量感', relation: '相機原地上下轉 → 由下往上揭露高處' },
    dolly: { name: '推進', how: '屈膝「忍者步」往前走，手機貼胸。', tip: '0.5x + 推進，前景越近越有電影感', relation: '相機走向主體 → 主體變大，前景、背景移動速度不同（視差）' },
    orbit: { name: '環繞', how: '主體保持在中央，自己沿弧線側移。', tip: '前景物體會產生視差', relation: '相機繞著主體走 → 主體留在中央，背景旋轉，畫面變立體' },
    whip: { name: '甩鏡', how: '快速甩向一側結束，下一顆從同方向甩入。', tip: '要成對拍', relation: '相機急速轉向 → 畫面糊掉，下一顆從同方向甩進來接上' },
    pov: { name: '第一人稱', how: '手機在眼睛高度，拍「你看到的」。', tip: '讓觀眾有代入感', relation: '相機 = 你的眼睛 → 觀眾跟著你往前走' },
}

export const EVENT_CAT_LABEL: Record<Event['category'], string> = {
    fun: '🎡 景點', food: '🍜 美食', shop: '🛍️ 購物', stay: '🏨 住宿', transport: '🚆 交通', flight: '✈️ 航班',
}

export const NOTE_TAGS = ['💡 靈感', '🗣️ 金句', '🔊 環境音', '⏳ 決定性瞬間', '⚠️ 待補拍']

/** 剪輯時下刀前的六個檢查（整理自 Walter Murch《眨眼之間》的剪輯六準則） */
export const RULE_OF_SIX: [string, string, string][] = [
    ['情緒', '51%', '這一刀有沒有維持或加深這場的情緒？'],
    ['故事', '23%', '有沒有推進故事？刪掉會看不懂嗎？'],
    ['節奏', '10%', '切點落在音樂拍點或呼吸點上嗎？'],
    ['視線', '7%', '上一顆的焦點，能順到下一顆的焦點嗎？'],
    ['方向', '5%', '畫面中的移動方向一致嗎（左→右）？'],
    ['空間', '4%', '觀眾知道人在哪、往哪走嗎？'],
]

export const enumKeys = {
    sizes: ['ELS', 'LS', 'MS', 'CU', 'ECU', '-'] as VlogShotSize[],
    angles: ['eye', 'low', 'high', 'ground', '-'] as VlogAngle[],
    moves: Object.keys(MOVES) as VlogMove[],
    motives: Object.keys(MOTIVES) as VlogMotive[],
    types: Object.keys(SHOT_TYPE_LABEL) as VlogShotType[],
    gear: Object.keys(VLOG_GEAR) as VlogGear[],
}
