/**
 * 判斷一站是哪種地點（水族館、神社、港口…）。
 * 只看文字，不連網路、不用 AI；使用者或 AI 指定過的（event.kind）優先。
 */
import type { Event } from '../stores/types'
import { PLACE_KINDS, type PlaceKind } from '../data/placeKinds'

type Stop = Pick<Event, 'title' | 'category'> & Partial<Pick<Event, 'location' | 'kind'>>

const IDS = new Set<string>(PLACE_KINDS.map(k => k.id))
export const isPlaceKind = (v: unknown): v is PlaceKind => typeof v === 'string' && IDS.has(v)

/** 名字裡有這些字，但不是那種地方：先拿掉再比對 */
const NOISE = new RegExp([
    // 城：商場和地名
    '(?:購物|運河|海港|遊戲|美食|書|不夜|娛樂|電玩|運動|電器|宮|茨|結|新|京|傾)城', '(?:^|[^球])影城', '城(?:市|鎮|鄉|崎|區|区)', '宮城',
    // 港：地名和機場
    '香港(?!.*(?:碼頭|漁港))', '空港', '港(?:區|区|式|島|鐵|點)', '航空港',
    // 站：不是車站的站
    '道の駅', '(?:休息|加油|服務|充電|公車|巴士|客運|轉運|計程車|觀測)站',
    // 寺、神宮：地名和旁邊的設施
    '(?:吉祥|高圓|高円|國分|国分|善福)寺', '寺(?:町|通|前)', '神宮(?:外苑|球場|前)', '神社前',
    // 塔、市場、花園
    '塔(?:可|吉|羅|位)', '超(?:級)?市場', 'super\\s?market', '市場(?:調查|行銷)', '花園(?:酒店|飯店)', '(?:church|temple|castle|market|garden|port|beach) (?:st|street|road|ave)\\b',
].join('|'), 'gi')

/** 前面的優先：例如「門司港駅」是車站，「神戶港塔」是展望台，「燈塔」不是塔 */
const RULES: [PlaceKind, RegExp][] = [
    ['aquarium', /水族[館馆园園]|海遊館|海響館|海生館|美ら海|マリンワールド|aquarium|sea life|xpark|수족관|아쿠아리움/i],
    ['zoo', /動物園|动物园|動物公園|動植物園|野生動物|サファリ|safari|\bzoo\b|동물원/i],
    ['station', /(?:駅|驛|車站|车站|火車站|捷運站|[^\s]站|\bstation|역)$/i],
    ['light', /燈塔|灯塔|灯台|lighthouse|등대/i],
    ['market', /市場|市场|市集|夜市|朝市|魚市|マーケット|\bmarket\b|시장/i],
    ['heritage', /世界(?:文化|自然)?遺[產産]|world heritage|白川鄉|白川郷|合掌村|軍艦島|萬里長城|八達嶺|兵馬俑|吳哥窟|angkor|馬丘比丘|machu picchu|金字塔|羅馬競技場|colosseum/i],
    ['park', /遊樂園|游乐园|主題樂園|遊園地|環球影城|迪士尼|ディズニー|disney(?:land|sea|world)?|universal studios|\busj\b|豪斯登堡|ハウステンボス|legoland|樂高樂園|富士急|樂天世界|lotte world|愛寶樂園|everland|놀이공원|에버랜드|롯데월드|樂園$/i],
    ['art', /美術館|美术馆|美術園區|藝術館|teamlab|louvre|羅浮宮|\bart (?:museum|gallery)|museum of (?:modern |contemporary |fine )?arts?\b|미술관/i],
    ['museum', /博物[館馆院]|故宮|[記紀]念館|記念館|資料館|科學館|科学館|文學館|文学館|museum|박물관/i],
    ['shrine', /神社|神宮|天[滿満]宮|大社|八幡宮|東照宮|香椎宮|筥崎宮|伏見稻荷|伏見稲荷|jinja|\bshrine\b|신사/i],
    ['church', /教堂|教會|教会|天主堂|大聖堂|聖母院|聖家堂|カテドラル|cathedral|basilica|\bchurch\b|sagrada|성당|교회/i],
    ['temple', /五重塔|[^\s]寺|寺廟|[^\s]廟|天后宮|平等院|三千院|知恩院|三十三間堂|\btemple\b|\bwat [a-z]|불국사|용궁사|사찰/i],
    ['castle', /城堡|城跡|城址|天守|(?:^|[^古])城(?:$|[^\u4e00-\u9fff]|公園|門票|夜|賞|登|本丸|周邊|參觀|御|與|和)|\bcastle\b|schloss|ch[aâ]teau/i],
    ['view', /展望|瞭望|觀景|观景|夜景|百萬夜景|鐵塔|铁塔|晴空塔|スカイツリー|[^\s]塔|タワー|\btower\b|observatory|skytree|sky deck|전망대|타워/i],
    ['garden', /庭園|庭园|植物園|植物园|花園|花海|兼六園|[後后]樂園|後楽園|偕樂園|偕楽園|御苑|botanic|\bgardens?\b|정원|수목원/i],
    ['nature', /[國国][家立定]公[園园]|[國国]家森林|national park|太魯閣|阿蘇火山|阿蘇火口|阿蘇山|草千里|국립공원/i],
    ['onsen', /[溫温]泉|錢湯|銭湯|足湯|泡湯|湯めぐり|露天風呂|地獄(?:巡|めぐり)|onsen|hot springs?\b|온천/i],
    ['beach', /海灘|海滩|沙灘|海水浴場|砂浜|ビーチ|\bbeach\b|해수욕장|해변/i],
    ['port', /[^\s]港|港口|碼頭|码头|埠頭|フェリーターミナル|みなとみらい|\bharbou?r\b|\bport\b|\bpier\b|\bwharf\b|항$/i],
    ['oldtown', /老街|古鎮|古镇|古城|舊城區|旧市街|舊市街|懷舊區|懷舊街|町並|古い町|美觀地區|美観地区|二年坂|二寧坂|三年坂|產寧坂|産寧坂|花見小路|old town|한옥마을/i],
]

/** 吃的、買的、住的只認這幾種，「神社前拉麵」不是神社 */
const ONLY: Partial<Record<Event['category'], PlaceKind[]>> = {
    food: ['market'],
    shop: ['market', 'oldtown', 'station'],
    stay: ['onsen'],
}
/** 地址常帶到旁邊的地標，所以只有這幾種、而且寫在最後面才算 */
const FROM_LOCATION = /(?:水族館|動物園|博物館|美術館|神社|神宮|天[滿満]宮|教堂|燈塔|灯台|aquarium|zoo|museum|shrine|lighthouse)$/i

export const canHaveKind = (category: Event['category']) => category !== 'transport' && category !== 'flight'

function match(text: string, only?: PlaceKind[]): PlaceKind | null {
    const t = text.normalize('NFKC').replace(NOISE, ' ').trim()
    if (!t) return null
    // 「門司港懷舊區（門司港駅）」：先看括號外面，沒有再看裡面
    const outside = t.replace(/[(（【\[][^)）】\]]*[)）】\]]?/g, ' ').trim()
    for (const part of outside && outside !== t ? [outside, t] : [t]) {
        for (const [kind, re] of RULES) if ((!only || only.includes(kind)) && re.test(part)) return kind
    }
    return null
}

/** 照名稱猜，不看 event.kind */
export function guessKind(e: Omit<Stop, 'kind'>): PlaceKind | null {
    if (!canHaveKind(e.category)) return null
    const only = ONLY[e.category]
    const byTitle = match(e.title || '', only)
    if (byTitle || only) return byTitle
    const loc = (e.location || '').trim()
    return FROM_LOCATION.test(loc) ? match(loc.split(/[,，、\s]+/).pop() || '') : null
}

/** 這一站的類型；沒有就是 null */
export function kindOf(e: Stop): PlaceKind | null {
    if (!canHaveKind(e.category) || e.kind === 'none') return null
    return isPlaceKind(e.kind) ? e.kind : guessKind(e)
}

/** AI 給的類型：和自動判斷一樣就不用存，亂填的不收 */
export function aiKind(raw: unknown, e: Omit<Stop, 'kind'>): Pick<Event, 'kind'> {
    return canHaveKind(e.category) && isPlaceKind(raw) && raw !== guessKind(e) ? { kind: raw } : {}
}
/** 給 AI 看的類型清單 */
export const KIND_ENUM: string[] = PLACE_KINDS.map(k => k.id)
export const KIND_HINT = `這站「本身」是哪種地點才填，都不是就留空：${PLACE_KINDS.map(k => `${k.id}=${k.name}`).join('、')}`
