/**
 * 範例行程的一分鐘日記：前三天各有自己和旅伴寫的，讓新使用者看得到「今天」頁的日記長怎樣。
 * 讚／雷用行程標題對應（範例行程的 id 是載入時才產生的）。
 */
import type { DiaryEntry, Rating } from '../services/diary'

interface ExampleDiary {
    date: string
    uid: string
    name: string
    text: string
    mood: string
    photos: string[]
    ratings: Record<string, Rating>
}

export const EXAMPLE_DIARY: ExampleDiary[] = [
    { date: '2027-01-04', uid: 'me', name: '我', mood: 'great', text: '一下飛機就衝一蘭，晚上在中洲屋台跟老闆聊到忘記冷，關東煮的蘿蔔好入味。',
        photos: ['/example/diary-yatai.svg'], ratings: { '一蘭拉麵 總本店': 'up', '中洲屋台': 'up', '天神地下街': 'down' } },
    { date: '2027-01-04', uid: 'ex_mei', name: '小美', mood: 'good', text: '運河城的噴水秀比想像中可愛，天神地下街人好多，下次平日再來。',
        photos: [], ratings: { '博多運河城': 'up', '天神地下街': 'down' } },
    { date: '2027-01-05', uid: 'me', name: '我', mood: 'calm', text: '金鱗湖的晨霧真的有出現！泡完溫泉在回程的由布院之森上睡死。',
        photos: ['/example/diary-kinrinko.svg'], ratings: { '金鱗湖': 'up', '日歸溫泉': 'up', '湯之坪街道午餐': 'down' } },
    { date: '2027-01-05', uid: 'ex_kai', name: '阿凱', mood: 'tired', text: '湯之坪街道排隊排到腿軟，不過牛腸鍋救回一切。',
        photos: [], ratings: { '湯之坪街道午餐': 'down', '晚餐：牛腸鍋': 'up' } },
    { date: '2027-01-06', uid: 'me', name: '我', mood: 'great', text: '自駕糸島超舒服，牡蠣小屋烤到噴汁，夫婦岩配夕陽是這趟最美的畫面。',
        photos: ['/example/diary-kaki.svg'], ratings: { '櫻井二見浦夫婦岩': 'up', '牡蠣小屋': 'up', 'LaLaport 福岡': 'down' } },
]

/** 依目前行程的標題找出 id，組成日記（找不到的標題就略過） */
export function buildExampleDiary(days: Array<{ events?: Array<{ id?: string; title: string }> }>): Record<string, DiaryEntry> {
    const idOf = new Map<string, string>()
    days.forEach(d => (d.events || []).forEach(e => { if (e.id && !idOf.has(e.title)) idOf.set(e.title, e.id) }))
    const out: Record<string, DiaryEntry> = {}
    EXAMPLE_DIARY.forEach((d, i) => {
        const ratings: Record<string, Rating> = {}
        Object.entries(d.ratings).forEach(([title, r]) => { const id = idOf.get(title); if (id) ratings[id] = r })
        out[`${d.date}_${d.uid}`] = {
            date: d.date, uid: d.uid, name: d.name, text: d.text, mood: d.mood, ratings,
            photos: d.photos.map(url => ({ url })),
            updatedAt: `${d.date}T2${i % 3}:30:00.000Z`,
        }
    })
    return out
}
