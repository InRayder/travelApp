/**
 * 範例行程的實際紀錄：讓新使用者在旅程回顧看得到「計畫和實際」長怎樣。
 * 用行程標題對應（範例行程的 id 是載入時才產生的），對不到的略過。
 * 數字是示範用的，不是真的旅程。
 */
import type { Day } from '../stores/types'
import type { ActualStops } from '../utils/actual'
import { dayIsoDate } from '../utils/today'
import { addMinutes } from '../utils/time'

/** 標題 → [晚幾分鐘到, 待幾分鐘（0 是沒記離開）] */
const RECORDS: Record<string, [number, number]> = {
    // 1/4 福岡市區
    '抵達福岡機場 (FUK)': [5, 220], 'Hotel Hakata（寄放行李）': [10, 25], '一蘭拉麵 總本店': [25, 80], '博多運河城': [30, 75], '天神地下街': [5, 125], '中洲屋台': [5, 115],
    // 1/5 由布院
    '特急 由布院之森': [0, 134], '金鱗湖': [-5, 50], '湯之坪街道午餐': [10, 80], '日歸溫泉': [0, 95], '特急 由布院之森（回程）': [0, 133], '晚餐：牛腸鍋': [15, 100],
    // 1/6 糸島自駕
    '取車：博多站前租車': [20, 25], '櫻井二見浦夫婦岩': [35, 45], '牡蠣小屋': [20, 115], '海景咖啡廳': [5, 100], 'LaLaport 福岡': [10, 115], '還車': [-10, 15],
    // 1/7 北九州
    '門司港懷舊區': [5, 80], '燒咖哩午餐': [0, 60], '關門海峽渡輪 → 唐戶市場': [-10, 70], '小倉城': [-15, 60], '旦過市場': [-25, 50], '回程：小倉 → 博多': [0, 51],
    // 1/8 福岡市區
    '櫛田神社': [5, 45], '福岡市博物館': [10, 70], '午餐：博多烏龍麵': [15, 45], '大濠公園': [15, 60], '東長寺': [15, 40], '晚餐：水炊鍋': [0, 100],
    // 1/9 回家
    '退房': [10, 15], '太宰府天滿宮': [-5, 85], '星巴克 太宰府表參道店': [10, 40], '取行李、最後採購': [-5, 75], '搭機返台 (TPE)': [-15, 0],
}

export function buildExampleActual(days: Day[], startDate: string): ActualStops {
    const out: ActualStops = {}
    days.forEach((d, i) => (d.events || []).forEach(e => {
        const r = RECORDS[e.title]
        if (!r || !e.id) return
        const a = addMinutes(e.time, r[0])
        out[e.id] = {
            s: 'visited', a, ...(r[1] ? { l: addMinutes(a, r[1]) } : {}), by: 'manual',
            d: dayIsoDate(startDate, i), p: e.time, t: e.title, c: e.category, at: '2027-01-09T12:00:00.000Z',
        }
    }))
    if (days[2]) out.x_example = { s: 'visited', a: '15:50', l: '16:00', by: 'manual', d: dayIsoDate(startDate, 2), t: '路邊的草莓攤', x: true, at: '2027-01-09T12:00:00.000Z' }
    return out
}
