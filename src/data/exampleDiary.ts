/**
 * 範例行程的一分鐘日記：六天都有自己和旅伴寫的，讓新使用者看得到「今天」頁的日記長怎樣。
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
    // 1/4 福岡市區
    { date: '2027-01-04', uid: 'me', name: '我', mood: 'great', text: '一下飛機就衝一蘭，晚上在中洲屋台跟老闆聊到忘記冷，關東煮的蘿蔔好入味。',
        photos: ['/example/diary-ramen.jpg', '/example/diary-yatai.jpg'], ratings: { '一蘭拉麵 總本店': 'up', '中洲屋台': 'up', '天神地下街': 'down' } },
    { date: '2027-01-04', uid: 'ex_mei', name: '小美', mood: 'good', text: '運河城的噴水秀比想像中可愛，天神地下街人好多，下次平日再來。',
        photos: [], ratings: { '博多運河城': 'up', '天神地下街': 'down' } },
    { date: '2027-01-04', uid: 'ex_kai', name: '阿凱', mood: 'great', text: '屋台的明太子玉子燒必點！老闆說我們是今晚第一組台灣客人，還送了一串雞皮。',
        photos: [], ratings: { '中洲屋台': 'up', '一蘭拉麵 總本店': 'up' } },
    // 1/5 由布院
    { date: '2027-01-05', uid: 'me', name: '我', mood: 'calm', text: '金鱗湖的晨霧真的有出現！泡完溫泉在回程的由布院之森上睡死。',
        photos: ['/example/diary-kinrinko.jpg'], ratings: { '金鱗湖': 'up', '日歸溫泉': 'up', '湯之坪街道午餐': 'down' } },
    { date: '2027-01-05', uid: 'ex_kai', name: '阿凱', mood: 'tired', text: '湯之坪街道排隊排到腿軟，不過牛腸鍋救回一切。',
        photos: [], ratings: { '湯之坪街道午餐': 'down', '晚餐：牛腸鍋': 'up' } },
    { date: '2027-01-05', uid: 'ex_mei', name: '小美', mood: 'great', text: '露天風呂邊泡邊看由布岳，雪剛好飄下來，這輩子最浪漫的泡湯。',
        photos: [], ratings: { '日歸溫泉': 'up', '特急 由布院之森': 'up' } },
    // 1/6 糸島自駕
    { date: '2027-01-06', uid: 'me', name: '我', mood: 'great', text: '自駕糸島超舒服，牡蠣小屋烤到噴汁，夫婦岩配夕陽是這趟最美的畫面。',
        photos: [], ratings: { '櫻井二見浦夫婦岩': 'up', '牡蠣小屋': 'up', 'LaLaport 福岡': 'down' } },
    { date: '2027-01-06', uid: 'ex_mei', name: '小美', mood: 'good', text: '我負責開車！左駕第一次開日本沒想像中可怕，海景咖啡廳的布丁超濃。',
        photos: [], ratings: { '海景咖啡廳': 'up', '櫻井二見浦夫婦岩': 'up' } },
    { date: '2027-01-06', uid: 'ex_kai', name: '阿凱', mood: 'good', text: '實物大鋼彈好帥，可是 LaLaport 逛起來跟台灣差不多，時間可以留給糸島。',
        photos: [], ratings: { 'LaLaport 福岡': 'down', '牡蠣小屋': 'up' } },
    // 1/7 北九州
    { date: '2027-01-07', uid: 'me', name: '我', mood: 'good', text: '門司港的燒咖哩焦香很夠味，搭五分鐘渡輪就到另一個縣，好神奇。唐戶市場平日真的沒什麼攤位。',
        photos: [], ratings: { '燒咖哩午餐': 'up', '門司港懷舊區': 'up', '關門海峽渡輪 → 唐戶市場': 'down' } },
    { date: '2027-01-07', uid: 'ex_kai', name: '阿凱', mood: 'meh', text: '早就說唐戶要週末去……不過旦過市場的大學丼自己配料很好玩，算扯平。',
        photos: [], ratings: { '關門海峽渡輪 → 唐戶市場': 'down', '旦過市場': 'up' } },
    { date: '2027-01-07', uid: 'ex_mei', name: '小美', mood: 'calm', text: '小倉城頂樓吹風看市區，旁邊庭園好安靜，是今天最喜歡的一段。',
        photos: [], ratings: { '小倉城': 'up' } },
    // 1/8 福岡市區
    { date: '2027-01-08', uid: 'me', name: '我', mood: 'calm', text: '最後一個整天留給福岡市區。大濠公園沿著湖走一圈，風很冷但很放鬆，晚上水炊鍋的湯喝到見底。',
        photos: [], ratings: { '大濠公園': 'up', '晚餐：水炊鍋': 'up' } },
    { date: '2027-01-08', uid: 'ex_kai', name: '阿凱', mood: 'tired', text: '博多和百道濱來回跑了兩趟，下次先排順路再出門。金印比想像中小很多。',
        photos: [], ratings: { '福岡市博物館': 'up', '東長寺': 'up' } },
    // 1/9 回家
    { date: '2027-01-09', uid: 'me', name: '我', mood: 'tired', text: '最後一天腳好痠。太宰府的梅枝餅剛烤好最好吃，計程車三人分攤其實很划算。',
        photos: [], ratings: { '太宰府天滿宮': 'up', '取行李、最後採購': 'down' } },
    { date: '2027-01-09', uid: 'ex_mei', name: '小美', mood: 'good', text: '隈研吾的星巴克木頭好美，買了明太子當伴手禮，下次想去柳川坐暖桌船。',
        photos: [], ratings: { '星巴克 太宰府表參道店': 'up', '太宰府天滿宮': 'up' } },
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
