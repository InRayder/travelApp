/**
 * 匯入 Google 地圖清單時，照店名分成景點、吃、逛街。Google 的匯出檔只有名稱，沒有類型。
 * 不連網路、不用 AI；看不出來的會說不確定（sure: false），讓使用者一次改或請 AI 分。
 */
import { guessListKind, type ListKind } from './listPaste'
import { guessFood } from './foodKind'
import { guessKind } from './placeKind'

/** 連鎖店和商場：名字裡沒有「吃」或「買」的字，只能用認的 */
const SHOP = new RegExp([
    // 商場、百貨
    '百貨|デパート|モール|アウトレット|outlet|ショッピング|shopping|\\bmall\\b|department|プラザ|plaza|商店街|地下街|キャナルシティ|運河城|マリノア|ららぽーと|lalaport|アミュ|\\bamu\\b|イオン(?:モール|スタイル)|(?:^|\\s)イオン|\\baeon\\b|パルコ|parco|ルミネ|lumine|ソラリア|\\bginza six\\b|ラシック|丸井|マルイ|\\bmarui\\b|三越|伊勢丹|isetan|高島屋|takashimaya|大丸|daimaru|松屋銀座|阪急|阪神|hankyu|岩田屋|髙島屋|小田急|京王|東急|sogo|そごう|西武|微風|誠品|hyundai seoul|롯데|신세계|현대백화점|lotte department|shinsegae|starfield|centralworld|siam paragon|iconsiam',
    // 藥妝、雜貨、電器
    'ドラッグ|薬局|藥局|藥妝|drug ?store|pharmacy|マツモトキヨシ|マツキヨ|matsumoto ?kiyoshi|ココカラ|サンドラッグ|スギ薬|ウエルシア|ツルハ|olive young|올리브영|ドン・?キホーテ|ドンキ|唐吉|donki|don quijote|mega ドン|ダイソー|daiso|大創|セリア|\\bseria\\b|3coins|スリーコインズ|無印良品|\\bmuji\\b|ロフト|\\bloft\\b|ハンズ|\\bhands\\b|ニトリ|\\bnitori\\b|フランフラン|francfranc|ヨドバシ|yodobashi|ビックカメラ|bic ?camera|ヤマダ電|エディオン|カメラ',
    // 衣服、鞋、玩具、書
    'ユニクロ|uniqlo|\\bgu\\b|ジーユー|\\bzara\\b|h&m|beams|ビームス|united arrows|ユナイテッドアローズ|ジャーナル|\\bships\\b|onitsuka|オニツカ|\\bnike\\b|adidas|new balance|abc.?mart|zoff|\\bjins\\b|supreme|human made|porter|吉田カバン|gentle monster|古着|vintage|2nd street|セカンドストリート|ブックオフ|book ?off|まんだらけ|mandarake|アニメイト|animate|ポケモンセンター|ポケセン|pok[eé]mon (?:center|store)|nintendo (?:tokyo|osaka|kyoto|store)|ジャンプショップ|jump shop|キディランド|kiddy ?land|トイザらス|どんぐり共和国|レゴストア|書店|書局|\\bbooks?(?:tore)?\\b|文具|文房具|stationery|雑貨|雜貨|商店|\\bshop\\b|\\bstore\\b|\\bboutique\\b|スーパー|supermarket|超市|セブン|ファミリーマート|ローソン|7-eleven|lawson|familymart|お土産|伴手禮|免税|免稅|duty free',
].join('|'), 'i')

const FOOD = new RegExp([
    // 日文的店
    'らぁ?めん|[麺麵]|拉面|めん(?:たい|処|屋)|うどん|蕎麦|そば|餃子|ギョーザ|お好み|たこ|焼[きぎ]?(?:肉|鳥|とり|鳥|魚|き|そば)|やき(?:とり|にく)|ねぎ焼|鉄板|炉端|ろばた|炭火|串|すし|寿司|鮨|スシ|うなぎ|鰻|もつ|水炊|鍋|しゃぶ|すき焼|とんかつ|かつ(?:$|も|や|丼|どん)|カツ|牛かつ|天ぷら|天麩羅|かに|蟹|カニ|海鮮|魚(?:屋|介|料理)|食堂|料理|料亭|割烹|懐石|会席|定食|弁当|便當|おにぎり|飯|めし|丼|重$|カレー|洋食|グリル|キッチン|ビストロ|ダイニング|レストラン|バル(?:$|\\s)|酒(?:場|屋|処|菜|$|\\s)|居酒|バー(?:$|\\s)|ビール|ブルワリー|ワイン|とり[^\\s]?[田屋]|かわ屋|肉|豚|鶏|牛(?!込|久|津)|挽肉|と米',
    '珈琲|コーヒー|喫茶|カフェ|ベーカリー|パン(?:屋|$|\\s|と)|パティスリー|スイーツ|ケーキ|チョコ|ショコラ|アイス|ジェラート|パフェ|菓子|菓|餅|もち|団子|だんご|まんじゅう|饅頭|大福|どら焼|茶(?:屋|寮|房|舗|と|$|\\s)|甘味|フレンチ|イタリアン|ピザ|ピッツァ|バーガー|ステーキ|サンド|クレープ|フルーツ|きんぐ',
    // 英文
    'restaurant|\\bcaf[eé]|coffee|espresso|roast(?:er|ery)|\\bbar\\b|\\bpub\\b|brewery|brewing|bistro|brasserie|trattoria|osteria|ristorante|pizz|burger|steak|grill|kitchen|diner|dining|eatery|bakery|bakes?\\b|boulangerie|p[aâ]tisserie|dessert|gelato|ice cream|chocolate|donuts?|doughnut|pancake|\\btea\\b|ramen|udon|soba|sushi|yakitori|yakiniku|tempura|tonkatsu|izakaya|noodle|dumpling|chicken|\\bbbq\\b|seafood|\\bfoods?\\b|\\bwine\\b|\\bsake\\b|arabica',
    // 中文、韓文
    '餐|小吃|早點|豆漿|咖啡|冰(?:品|店|室|果)|牛肉|雞|鴨|鵝|羊肉|滷|粥|粉(?:$|店)|羹|湯(?!布|池|屋|田|河)|包子|燒臘|火鍋|麻辣|熱炒|海產|甜點|蛋糕|奶茶|茶飲|手搖|豆花|餅|麵|식당|맛집|국밥|냉면|칼국수|갈비|삼겹|고기|치킨|카페|커피|베이커리|떡볶이|김밥|회(?:$|\\s|집)|족발|만두|횟집|육회|순대|곱창',
    // 連鎖與常見名店
    '一蘭|一風堂|一双|元祖|総本家|スシロー|くら寿司|はま寿司|鳥貴族|ひらお|ウエスト|吉野家|すき家|松屋(?!銀座)|サイゼリヤ|ガスト|デニーズ|ジョナサン|ロイヤルホスト|マクドナルド|mcdonald|\\bkfc\\b|モスバーガー|shake shack|スターバックス|starbucks|星巴克|ドトール|タリーズ|コメダ|星乃|叙々苑|今半|くくる|道楽|551|蓬莱|afuri|fuglen|blue bottle|\\bbills\\b|full full|鼎泰|度小月|春水堂|辻利|中村藤吉|明月堂|如水庵|鈴懸|不二家|六花亭|ルタオ|letao|北菓楼|ロイズ|royce|虎屋|とらや|ミスタードーナツ|俺の',
].join('|'), 'i')

/** placeKind 沒收的景點 */
const SIGHT = /公[園园]|パーク|\bpark\b|[^\s]橋$|大橋|\bbridge\b|[滝瀑]|瀑布|\bfalls?\b|湖(?:$|[^\u4e00-\u9fff])|[^\s]池$|\blake\b|峡|峽|渓谷|溪谷|岬|海岸|二見浦|[^\s]島$|\bisland\b|[^\s]山$|火口|火山|\b(?:mt|mount)\b|高原|平原|草原|平尾台|湿原|鍾乳洞|洞窟|洞$|\bcave\b|森林|竹林|小径|步道|歩道|展望|\bview ?point|\bsky\b|スカイ|城跡|宮(?:$|殿)|[^\s]院$|\bpalace\b|-(?:ji|jinja|dera|jingu)\b|\bvillage\b|한옥|궁$|遺跡|史跡|旧居|旧宅|故居|記念|レトロ|チームラボ|teamlab|ドーム|\bdome\b|スタジアム|stadium|球場|競技場|劇場|theater|theatre|交差点|広場|廣場|square$|トンネル人道|並木|藤園|花畑|農園|牧場|\bfarm\b|ロープウェイ|ropeway|ケーブルカー|観覧車|遊覧船|クルーズ|cruise|ジブリ|\bghibli\b|\busj\b|道頓堀$|棚田|海中道路|ベイサイドプレイス/i

/** 名字最後是地點本身：「ラーメン博物館」是博物館，不是拉麵店 */
const ENDS_SIGHT = /(?:神社|神宮|天[満滿]宮|大社|寺|博物[館馆]|美術館|水族館|動物園|記念館|公園|庭園|展望台|museum|shrine|temple|park|castle)$/i
/** 「○○店」「本店」一定是店，不會是景點 */
const IS_STORE = /[^\s](?:店|支店|本舗|本铺|屋)$|号館$/

export type SpotKind = 'fun' | 'food' | 'shop'
export interface PlaceGuess { kind: SpotKind; /** 看得出來才是 true */ sure: boolean; /** 不是要去玩的站 */ other?: Extract<ListKind, 'stay' | 'transport'> }

export function guessPlace(name: string, listName = ''): PlaceGuess {
    const t = name.normalize('NFKC').trim()
    const kind = (k: SpotKind): PlaceGuess => ({ kind: k, sure: true })
    // 先看括號外面：「門司港（駅前食堂）」
    const base = t.replace(/[(（【\[][^)）】\]]*[)）】\]]?/g, ' ').trim() || t
    if (ENDS_SIGHT.test(base)) return kind('fun')
    const rough = guessListKind(base)
    // 「飯店」的飯不是吃的
    const eats = base.replace(/飯店|酒店/g, ' ')
    const food = FOOD.test(eats) || !!guessFood({ title: eats, category: 'food' }), shop = SHOP.test(base)
    if ((rough === 'stay' || rough === 'transport') && !food && !shop) return { kind: 'fun', sure: true, other: rough }
    if (shop && !food) return kind('shop')
    if (food && !shop) return kind('food')
    // 兩邊都像：連鎖賣場裡的餐廳，或名字有「商店」的店。寫在前面的才是店名
    if (food && shop) return kind(base.search(FOOD) >= 0 && base.search(FOOD) < base.search(SHOP) ? 'food' : 'shop')
    const store = IS_STORE.test(base)
    if (!store && (SIGHT.test(base) || guessKind({ title: base, category: 'fun' }))) return kind('fun')
    if (rough === 'food' || rough === 'shop') return kind(rough)
    // 名字看不出來，才看清單叫什麼
    const list = listName.normalize('NFKC')
    if (/美食|吃|餐|食|咖啡|甜點|カフェ|グルメ|\bfoods?\b|\beat|restaurant|cafe|coffee|맛집/i.test(list)) return kind('food')
    if (/買|購物|逛街|商店|藥妝|伴手禮|shop|쇼핑/i.test(list)) return kind('shop')
    if (/景點|觀光|神社|寺|sight|attraction/i.test(list) && !store) return kind('fun')
    return { kind: store ? 'food' : 'fun', sure: false }
}
