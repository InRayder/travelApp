/**
 * 內建鏡頭模板：不需要 API Key、可離線使用
 * 每種景點類別一組鏡頭（遠 → 中 → 近 → 聲音），欄位與 AI 輸出完全相同
 */
import type { Event, VlogAngle, VlogGear, VlogMotive, VlogMove, VlogShotSize, VlogShotType } from '../../stores/trip'

export interface TemplateShot {
    type: VlogShotType
    size: VlogShotSize
    angle: VlogAngle
    device: VlogGear
    lens: string
    move: VlogMove
    motive: VlogMotive
    /** 秒數權重：實際秒數 = 主感覺建議秒數 × 權重（聲音固定 5 秒） */
    w: number
    priority: 1 | 2 | 3
    desc: (t: string) => string
    alt?: (t: string) => string
    layers: [string, string, string]
    geom: string
    why: string
    moment?: string
    /** 需要人入鏡的鏡頭（主角是「風景」時會換成空鏡） */
    person?: boolean
}

const T = (o: TemplateShot) => o

export const SHOT_TEMPLATES: Record<Event['category'], TemplateShot[]> = {
    fun: [
        T({ type: 'WIDE', size: 'ELS', angle: 'low', device: 'cam360', lens: '360 取景', move: 'dolly', motive: 'reveal', w: 1.1, priority: 3,
            desc: t => `從前景遮擋物後推進，揭露${t}全景`, alt: t => `手機 0.5x，從欄杆或樹枝後方慢慢往前推，揭露${t}`,
            layers: ['欄杆 / 樹枝', '步道', '建築主體'], geom: '地平線放在下 1/3 → 天空開闊、自由', why: '先遮住再露出，製造「哇」的瞬間' }),
        T({ type: 'MED', size: 'MS', angle: 'eye', device: 'phone', lens: '1x', move: 'orbit', motive: 'parallax', w: 1, priority: 2, person: true,
            desc: t => `主角走進${t}的背影，自己沿弧線側移`, layers: ['路人 / 招牌', '主角', '景點'], geom: '人在上 1/3 的格線上 → 輕盈、期待', why: '前景產生視差，畫面更立體' }),
        T({ type: 'CU', size: 'ECU', angle: 'eye', device: 'phone', lens: '微距', move: 'static', motive: 'detail', w: 0.6, priority: 1,
            desc: t => `${t}最有代表性的細節（紋理、招牌、葉子）`, layers: ['—', '細節', '虛化'], geom: '主體放在三分點', why: '細節讓觀眾感覺到現場' }),
        T({ type: 'SOUND', size: '-', angle: '-', device: 'phone', lens: '—', move: 'static', motive: 'sound', w: 0, priority: 2,
            desc: t => `錄 10 秒${t}的環境音（不要說話）`, layers: ['—', '—', '—'], geom: '—', why: '聲音是最便宜的質感' }),
    ],
    food: [
        T({ type: 'SOUND', size: '-', angle: '-', device: 'phone', lens: '—', move: 'static', motive: 'sound', w: 0, priority: 2,
            desc: t => `${t}：料理的聲音 10 秒（滋滋聲、刀工，不說話）`, layers: ['—', '—', '—'], geom: '—', why: '聲音比畫面早半秒進場（J-cut），情緒更快到位' }),
        T({ type: 'CU', size: 'CU', angle: 'high', device: 'phone', lens: '2x', move: 'orbit', motive: 'parallax', w: 0.8, priority: 2,
            desc: () => '餐點上桌，繞盤半圈', layers: ['杯緣', '主菜', '店內虛化'], geom: '俯角 45° 呈現擺盤', why: '環繞讓餐點變立體' }),
        T({ type: 'MED', size: 'MS', angle: 'eye', device: 'phone', lens: '1x', move: 'static', motive: 'moment', w: 0.6, priority: 3, person: true,
            desc: () => '第一口的真實反應（只有一次機會）', layers: ['—', '主角表情', '店內'], geom: '臉在上 1/3、頭頂留少', why: '真實反應勝過完美畫面',
            moment: '不要喊「開拍」，提前開始錄，等對方自然吃第一口' }),
        T({ type: 'WIDE', size: 'LS', angle: 'eye', device: 'phone', lens: '0.5x', move: 'static', motive: 'calm', w: 0.8, priority: 1,
            desc: t => `${t}店面外觀`, layers: ['暖簾', '入口', '街道'], geom: '門框形成框中框', why: '交代地點' }),
    ],
    shop: [
        T({ type: 'WIDE', size: 'LS', angle: 'low', device: 'phone', lens: '0.5x', move: 'tilt', motive: 'reveal', w: 0.9, priority: 2,
            desc: t => `${t}街道，由下往上揭露`, layers: ['石階 / 地面', '行人', '街道縱深'], geom: '引導線帶向深處', why: '仰角讓建築有力量' }),
        T({ type: 'MED', size: 'MS', angle: 'eye', device: 'cam360', lens: '360 取景', move: 'dolly', motive: 'parallax', w: 0.9, priority: 2, person: true,
            desc: () => '跟著主角穿過商品、暖簾', alt: () => '手機從暖簾後方側移，主角在中景', layers: ['商品 / 暖簾', '主角', '店內'], geom: '前景遮擋製造層次', why: '視差讓平面變立體' }),
        T({ type: 'CU', size: 'ECU', angle: 'high', device: 'phone', lens: '微距', move: 'static', motive: 'detail', w: 0.6, priority: 1,
            desc: () => '商品或包裝的細節', layers: ['—', '商品', '虛化'], geom: '主體在三分點', why: '細節讓人想買' }),
    ],
    stay: [
        T({ type: 'MED', size: 'MS', angle: 'eye', device: 'phone', lens: '0.5x', move: 'pov', motive: 'follow', w: 0.8, priority: 2,
            desc: t => `推開${t}房門的第一人稱`, layers: ['門把', '房間', '窗戶'], geom: '門框形成框中框', why: '第一人稱讓觀眾一起入住' }),
        T({ type: 'WIDE', size: 'LS', angle: 'eye', device: 'phone', lens: '1x', move: 'static', motive: 'calm', w: 1, priority: 1,
            desc: () => '窗外的景色', layers: ['窗框', '—', '城市'], geom: '框中框', why: '空鏡讓觀眾呼吸' }),
    ],
    transport: [
        T({ type: 'BROLL', size: 'CU', angle: 'ground', device: 'phone', lens: '0.5x', move: 'pov', motive: 'follow', w: 0.6, priority: 2,
            desc: () => '腳步或行李箱輪子的低角度特寫', layers: ['輪子', '腳步', '月台線條'], geom: '斜線帶出動感', why: '用物件交代「出發」，比自拍更有質感' }),
        T({ type: 'WIDE', size: 'LS', angle: 'eye', device: 'phone', lens: '1x', move: 'static', motive: 'calm', w: 0.8, priority: 1,
            desc: () => '車窗外流動的風景，玻璃倒影帶到自己', layers: ['窗框', '倒影', '風景'], geom: '框中框', why: '一個畫面同時交代人與移動' }),
    ],
    flight: [],
}
SHOT_TEMPLATES.flight = SHOT_TEMPLATES.transport

/** 最期待的那一刻：額外多拍的鏡頭 */
export const PEAK_EXTRA: TemplateShot[] = [
    T({ type: 'WIDE', size: 'ELS', angle: 'eye', device: 'phone', lens: '0.5x', move: 'static', motive: 'moment', w: 1.2, priority: 3,
        desc: t => `${t}最美的那一刻，固定機位多錄 10 秒`, layers: ['—', '主體', '天空'], geom: '大量留白 → 讓觀眾停下來看', why: '高潮要給足時間，剪輯時也能當開場預告',
        moment: '等光線最好、或人潮散開的那一刻再按' }),
    T({ type: 'AROLL', size: 'MS', angle: 'eye', device: 'phone', lens: '1x', move: 'static', motive: 'calm', w: 1.3, priority: 2, person: true,
        desc: () => '對鏡頭說一句當下的感受（不用背稿）', layers: ['—', '主角（右 1/3）', '景點虛化'], geom: '人在右、朝左留白', why: '一句真心話比十句介紹有力' }),
]
