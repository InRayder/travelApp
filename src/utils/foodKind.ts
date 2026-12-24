/** 判斷一站吃的是哪一種（拉麵、燒肉、海鮮…）。只看店名，不連網路、不用 AI；自己選過的（event.dish）優先 */
import type { Event } from '../stores/types'
import { FOOD_KINDS, type FoodKind } from '../data/foodKinds'

type Stop = Pick<Event, 'title' | 'category'> & Partial<Pick<Event, 'dish'>>

const IDS = new Set<string>(FOOD_KINDS.map(k => k.id))
export const isFoodKind = (v: unknown): v is FoodKind => typeof v === 'string' && IDS.has(v)

/** 前面的優先：「海鮮火鍋」是火鍋，「咖哩烏龍麵」是麵食 */
const RULES: [FoodKind, RegExp][] = [
    ['hotpot', /涮涮|しゃぶ|壽喜燒|寿喜焼|すき焼|(?<!石)鍋(?!貼|巴|燒|焼|粑|餅)|hot\s?pot|sukiyaki|shabu|전골|찌개|샤브/i],
    ['ramen', /拉[麵面麺]|ラーメン|らーめん|ramen|沾麵|つけ麺|中華そば|豚骨|一蘭|一風堂|라멘/i],
    ['sushi', /[壽寿]司|鮨|すし|スシ|sushi|스시|초밥/i],
    ['seafood', /海[鮮産]|生蠔|牡蠣|烤蚵|螃?蟹|龍蝦|刺身|生魚片|河豚|ふぐ|活魚|鮮魚|貝料理|seafood|oyster|\bcrab|lobster|해산물|횟집|조개|게장|대게/i],
    ['noodle', /烏龍|うどん|udon|蕎麥|そば|soba|[麵麺](?!包|粉)|米線|米粉|河粉|冬粉|\bpho\b|국수|냉면/i],
    ['yakiniku', /[燒焼烧]き?肉(?![飯丼])|烤肉(?!飯)|ホルモン|成吉思汗|ジンギスカン|yakiniku|\bbbq\b|barbecue|갈비|삼겹|고기/i],
    ['fried', /炸|天[婦麩]羅|天ぷら|てんぷら|[豬猪]排|とんかつ|[豚牛]カツ|トンカツ|唐揚|串揚|串カツ|可樂餅|コロッケ|鹽酥雞|雞排|fried|tempura|tonkatsu|치킨|돈까스/i],
    ['izakaya', /居酒屋|酒場|酒吧|串[燒焼]|[燒焼]き?鳥|やきとり|熱炒|啤酒|ビール|\bbeer\b|\bbar\b|\bpub\b|izakaya|yakitori|포차/i],
    ['street', /小吃|章魚燒|たこ焼|大阪燒|廣島燒|お好み焼|文字燒|もんじゃ|屋台|路邊攤|小籠包|餃|鍋貼|包子|飯[糰団]|蚵仔煎|滷味|肉圓|碗粿|[刈割]包|年糕|夜市|street food|떡볶이|김밥|분식/i],
    ['rice', /丼|咖哩|咖喱|カレー|curry|(?<![早午晚吃用])飯(?!店|後)|定食|食堂|鰻|うなぎ|ひつまぶし|オムライス|비빔밥|국밥|덮밥/i],
    ['cafe', /咖啡|珈琲|喫茶|caf[eé]|coffee|星巴克|starbucks|茶[屋房寮]|카페|커피/i],
    ['sweet', /甜[點品]|蛋糕|鬆餅|泡芙|可麗[露餅]|甜甜圈|[冰霜]淇淋|刨冰|剉冰|聖代|パフェ|豆花|下午茶|抹茶|布丁|プリン|大福|菓子|鯛魚燒|銅鑼燒|麵包|パン屋|patisserie|bakery|dessert|빙수/i],
]

/** 照名稱猜，不看 event.dish */
export function guessFood(e: Omit<Stop, 'dish'>): FoodKind | null {
    if (e.category !== 'food') return null
    const t = (e.title || '').normalize('NFKC')
    return RULES.find(([, re]) => re.test(t))?.[0] || null
}

/** 這一站吃的類型；不是餐廳、看不出來、選了「都不是」都是 null */
export function foodOf(e: Stop): FoodKind | null {
    if (e.category !== 'food' || e.dish === 'none') return null
    return isFoodKind(e.dish) ? e.dish : guessFood(e)
}
