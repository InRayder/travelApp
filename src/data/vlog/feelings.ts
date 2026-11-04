/**
 * 新手引導：把「先決定感覺」翻譯成看得懂的拍法
 * - 主感覺（整部片一個）：決定音樂、色調、節奏、鏡頭比例
 * - 段落感覺（每個場景一個）：有高有低，組成情緒曲線
 */
import type { Event, VlogFeel, VlogMood, VlogStyle, VlogWho } from '../../stores/trip'

export interface FeelDef {
    emoji: string
    say: string
    peakMood: VlogMood
    sideMood: VlogMood
    style: VlogStyle
    color: string
    think: string
    how: [string, string][]
    /** 遠 / 中 / 近 / 聲音 比例（百分比） */
    mix: { wide: number; mid: number; close: number; sound: number }
    /** 每顆鏡頭的建議秒數 */
    sec: number
    examples: string[]
}

export const FEELS: Record<VlogFeel, FeelDef> = {
    yearn: { emoji: '😍', say: '「好想去！」', peakMood: '驚嘆', sideMood: '好奇', style: 'cinematic', color: '#f97316', sec: 4.5,
        think: '讓人想立刻訂機票：重點是「美」和「大」',
        how: [['景別', '遠景、大遠景多（約 5 成），讓景色撐滿畫面'], ['運鏡', '慢慢推進、上下搖，把美景「揭開」'], ['每顆', '4–5 秒，慢慢看'], ['時間', '盡量在黃金時段拍'], ['聲音', '大自然的聲音 + 空靈的音樂']],
        mix: { wide: 50, mid: 25, close: 15, sound: 10 }, examples: ['從鳥居後慢慢推出整片楓葉', '由下往上揭露五重塔', '人很小、站在大風景裡的背影'] },
    calm: { emoji: '😌', say: '「好療癒～」', peakMood: '寧靜', sideMood: '放鬆', style: 'cozy', color: '#10b981', sec: 5.5,
        think: '讓人看了放鬆：重點是「慢」和「靜」',
        how: [['景別', '空鏡、特寫細節多'], ['運鏡', '大部分固定不動，讓風、水、光自己動'], ['每顆', '5–6 秒，留時間呼吸'], ['聲音', '一定要錄環境音：風、雨、水、腳步聲'], ['節奏', '不急著說話，少字幕']],
        mix: { wide: 30, mid: 15, close: 30, sound: 25 }, examples: ['風吹竹葉的固定鏡頭', '咖啡冒煙的特寫', '雨滴打在石階上'] },
    joy: { emoji: '😂', say: '「笑死，好好玩」', peakMood: '開心', sideMood: '興奮', style: 'reels', color: '#eab308', sec: 1.5,
        think: '讓人跟著笑：重點是「人」和「反應」',
        how: [['景別', '中景、特寫多，拍到臉和表情'], ['運鏡', '第一人稱、跟拍、甩鏡轉場'], ['每顆', '1–2 秒，快快剪'], ['重點', '真實反應：吃到好吃的、被嚇到、笑出來'], ['聲音', '保留現場的笑聲和對話']],
        mix: { wide: 15, mid: 45, close: 30, sound: 10 }, examples: ['朋友第一口的表情', '拿手機跟著跑的第一人稱', '甩鏡接到下一個地方'] },
    warm: { emoji: '🥹', say: '「好感動」', peakMood: '感動', sideMood: '寧靜', style: 'couple', color: '#ec4899', sec: 3.5,
        think: '讓人感受到你們的關係：重點是「互動」和「細節」',
        how: [['景別', '特寫多：牽手、眼神、背影'], ['運鏡', '環繞、慢慢跟在後面'], ['每顆', '3–4 秒'], ['重點', '不擺拍，等自然的一瞬間'], ['聲音', '加一段自己的旁白或心裡話']],
        mix: { wide: 20, mid: 30, close: 40, sound: 10 }, examples: ['牽手走過鳥居的背影', '孩子抬頭看塔的表情', '夕陽下兩個人的影子'] },
    yum: { emoji: '🤤', say: '「看餓了」', peakMood: '滿足', sideMood: '開心', style: 'food', color: '#ef4444', sec: 2.5,
        think: '讓人肚子餓：重點是「近」和「聲音」',
        how: [['景別', '大特寫：油亮、冒煙、拉絲'], ['運鏡', '環繞餐點、慢動作'], ['每顆', '2–3 秒'], ['聲音', '滋滋聲、咬下去的聲音最重要'], ['重點', '第一口的反應']],
        mix: { wide: 10, mid: 20, close: 50, sound: 20 }, examples: ['燒烤滋滋作響的大特寫', '筷子夾起拉麵的慢動作', '咬下去那一刻的表情'] },
    thrill: { emoji: '🤩', say: '「好刺激！」', peakMood: '興奮', sideMood: '開心', style: 'reels', color: '#8b5cf6', sec: 1,
        think: '讓人心跳加速：重點是「動」和「快」',
        how: [['景別', '第一人稱、超廣角'], ['運鏡', '跟拍、甩鏡、快速移動'], ['每顆', '0.5–1 秒，跟著節拍剪'], ['器材', '運動相機、360 相機最適合'], ['聲音', '節奏感強的音樂、尖叫聲']],
        mix: { wide: 30, mid: 30, close: 20, sound: 20 }, examples: ['雲霄飛車的第一人稱', '騎車穿過街道的跟拍', '跳進海裡的瞬間'] },
}

export const WHO: Record<VlogWho, { emoji: string; name: string; tip: string }> = {
    me: { emoji: '🙋', name: '我自己', tip: '多拍你看到的（第一人稱）和你的背影' },
    pair: { emoji: '💑', name: '另一半', tip: '多拍兩個人的互動、牽手、背影' },
    family: { emoji: '👨‍👩‍👧', name: '家人／孩子', tip: '用孩子的高度拍，多等真實反應' },
    friends: { emoji: '🧑‍🤝‍🧑', name: '朋友們', tip: '多拍反應和團體畫面' },
    scenery: { emoji: '🏞️', name: '風景', tip: '不用露臉，景色就是主角' },
}

export const STORY_PATTERN: [string, string][] = [
    ['開場（前 3 秒）', '先放最美、最好笑或最好吃的一個畫面，讓人想繼續看'],
    ['出發', '交代要去哪：車票、行李、窗外'],
    ['最精彩的一刻', '你最期待的地方，花最多時間拍'],
    ['收尾', '安靜一點的畫面＋一句心得，讓人有餘韻'],
]

/** 段落感覺：emoji 與情緒高低（1–5） */
export const MOODS: Record<VlogMood, { emoji: string; level: number }> = {
    期待: { emoji: '🧳', level: 2 }, 好奇: { emoji: '👀', level: 3 }, 驚嘆: { emoji: '🤩', level: 5 }, 開心: { emoji: '😄', level: 4 },
    滿足: { emoji: '😋', level: 4 }, 寧靜: { emoji: '🍃', level: 3 }, 感動: { emoji: '🥹', level: 5 }, 興奮: { emoji: '⚡', level: 5 },
    放鬆: { emoji: '☕', level: 2 }, 不捨: { emoji: '🌅', level: 4 },
}

/** 拍攝前，依段落感覺問自己的一句話 */
export const SCENE_ASK: Record<VlogMood, string> = {
    驚嘆: '第一眼看到時，哪裡讓你「哇」了一聲？先拍那裡',
    期待: '出發前最興奮的是什麼？拍那個小東西（車票、行李）',
    好奇: '哪個東西讓你想湊近看？拍它的特寫',
    開心: '誰笑得最開心？鏡頭對準他',
    滿足: '吃第一口時你的表情是什麼？請同伴幫你拍下來',
    寧靜: '閉上眼 10 秒，你聽到什麼？先把那個聲音錄起來',
    感動: '哪一刻讓你鼻子一酸？那就是要等的瞬間',
    興奮: '心跳最快的是哪一秒？用第一人稱拍下來',
    放鬆: '哪個角落讓你最想坐下來？',
    不捨: '如果只能留一個畫面，你會選哪個？',
}

export interface MoodSource { id: string; category: Event['category']; star?: 'hook' | 'ending' }

/** 依景點類型、位置與最期待的那一刻，自動建議每段的小感覺 */
export function suggestMoods(feel: VlogFeel, items: MoodSource[], peakId?: string): Record<string, VlogMood> {
    const f = FEELS[feel]
    const out: Record<string, VlogMood> = {}
    items.forEach((e, i) => {
        let m: VlogMood
        if (e.id === peakId) m = f.peakMood
        else if (i === 0) m = e.star === 'hook' ? '驚嘆' : e.category === 'food' ? '滿足' : '期待'
        else if (i === items.length - 1) m = feel === 'joy' || feel === 'thrill' ? '開心' : '不捨'
        else if (e.category === 'food') m = '滿足'
        else if (e.category === 'shop') m = '好奇'
        else if (e.category === 'stay') m = '放鬆'
        else if (e.category === 'transport' || e.category === 'flight') m = '期待'
        else m = f.sideMood
        out[e.id] = m
    })
    return out
}

/** 情緒高低：最期待的那一刻永遠是最高點 */
export function moodLevel(mood: VlogMood, isPeak: boolean) {
    return isPeak ? 5 : MOODS[mood].level
}
