/**
 * 五步規劃用的熱門景點：先做福岡、大阪、東京。直接放在 App 裡，沒網路也能挑。
 *
 * 座標（2026-12-25 查證）：逐筆和 Overture Maps Places 2026-12-16 版比對過，誤差在同一個園區內。
 * 公休日與開關門時間（2026-12-25 查證）：各館官網、文化廳／museum.or.jp、福岡縣觀光網 crossroadfukuoka.jp、
 *   東京觀光網 gotokyo.org。只寫查得到的；沒寫的就不提醒，不亂猜。
 *   關門時間寫平日、冬季較早的那個；遇到日本國定假日通常會開，改隔天休。
 * 建議停留時間是一般走法的估計，使用者在第 4 步可以改。
 */
import type { Event } from '../stores/types'

export interface Spot {
    id: string
    name: string
    /** 當地文字，給地圖和店名搜尋用 */
    local: string
    lat: number
    lng: number
    area: string
    /** 建議停留（分鐘） */
    min: number
    category: Extract<Event['category'], 'fun' | 'food' | 'shop'>
    /** 固定公休：0 是星期日 */
    closed?: number[]
    /** 開門、關門的時間（小時，9.5 是 9:30） */
    open?: number
    close?: number
    /** 本來就是吃東西的地方，算一餐 */
    eat?: boolean
    /** 要排一整天的（樂園） */
    allDay?: boolean
    note?: string
}
export interface SpotCity { id: string; name: string; lat: number; lng: number; /** 還沒填住宿時，先從這裡出發 */ base: string; areas: { id: string; name: string }[]; spots: Spot[] }

export const SPOT_CITIES: SpotCity[] = [
    {
        id: 'fukuoka', name: '福岡', lat: 33.5902, lng: 130.4207, base: '博多車站',
        areas: [
            { id: 'hakata', name: '博多、中洲' },
            { id: 'tenjin', name: '天神' },
            { id: 'momochi', name: '大濠、百道' },
            { id: 'dazaifu', name: '太宰府' },
            { id: 'umi', name: '海之中道、能古島' },
            { id: 'itoshima', name: '糸島' },
            { id: 'mojiko', name: '門司港、小倉' },
            { id: 'yanagawa', name: '柳川' },
        ],
        spots: [
            { id: 'f-hakata1', name: '博多運河城', local: 'キャナルシティ博多', lat: 33.5897, lng: 130.4111, area: 'hakata', min: 90, category: 'shop' },
            { id: 'f-hakata2', name: '櫛田神社', local: '櫛田神社', lat: 33.593, lng: 130.4106, area: 'hakata', min: 40, category: 'fun' },
            { id: 'f-hakata3', name: '東長寺', local: '東長寺', lat: 33.5953, lng: 130.4141, area: 'hakata', min: 40, category: 'fun' },
            { id: 'f-hakata4', name: '博多町家故鄉館', local: '博多町家ふるさと館', lat: 33.5933, lng: 130.4116, area: 'hakata', min: 40, category: 'fun', open: 10, close: 18, note: '每月第四個星期一公休' },
            { id: 'f-hakata5', name: '樂水園', local: '楽水園', lat: 33.587, lng: 130.4134, area: 'hakata', min: 40, category: 'fun', closed: [2], open: 9, close: 17 },
            { id: 'f-hakata6', name: '博多車站購物（JR博多城）', local: 'JR博多シティ', lat: 33.5897, lng: 130.4207, area: 'hakata', min: 90, category: 'shop' },
            { id: 'f-hakata7', name: '住吉神社', local: '住吉神社', lat: 33.586, lng: 130.4138, area: 'hakata', min: 30, category: 'fun' },
            { id: 'f-hakata8', name: '中洲屋台街', local: '中洲屋台', lat: 33.5915, lng: 130.4075, area: 'hakata', min: 60, category: 'food', eat: true, open: 18, note: '傍晚才開' },
            { id: 'f-tenjin1', name: '天神地下街', local: '天神地下街', lat: 33.5905, lng: 130.399, area: 'tenjin', min: 60, category: 'shop' },
            { id: 'f-tenjin2', name: '警固神社', local: '警固神社', lat: 33.5882, lng: 130.3995, area: 'tenjin', min: 20, category: 'fun' },
            { id: 'f-tenjin3', name: '福岡市赤煉瓦文化館', local: '福岡市赤煉瓦文化館', lat: 33.5934, lng: 130.4017, area: 'tenjin', min: 30, category: 'fun', closed: [1], open: 9, close: 21 },
            { id: 'f-tenjin4', name: '柳橋連合市場', local: '柳橋連合市場', lat: 33.5832, lng: 130.409, area: 'tenjin', min: 40, category: 'food', eat: true, closed: [0] },
            { id: 'f-momochi1', name: '大濠公園', local: '大濠公園', lat: 33.5861, lng: 130.3764, area: 'momochi', min: 60, category: 'fun' },
            { id: 'f-momochi2', name: '福岡城跡（舞鶴公園）', local: '福岡城跡', lat: 33.5845, lng: 130.3831, area: 'momochi', min: 50, category: 'fun' },
            { id: 'f-momochi3', name: '福岡市美術館', local: '福岡市美術館', lat: 33.5849, lng: 130.3787, area: 'momochi', min: 90, category: 'fun', closed: [1], open: 9.5, close: 17.5 },
            { id: 'f-momochi4', name: '福岡市博物館', local: '福岡市博物館', lat: 33.5899, lng: 130.3533, area: 'momochi', min: 90, category: 'fun', closed: [1], open: 9.5, close: 17.5 },
            { id: 'f-momochi5', name: '福岡塔', local: '福岡タワー', lat: 33.5933, lng: 130.3515, area: 'momochi', min: 60, category: 'fun', open: 9.5, close: 22 },
            { id: 'f-momochi6', name: '百道海濱海灘', local: 'シーサイドももち海浜公園', lat: 33.595, lng: 130.351, area: 'momochi', min: 40, category: 'fun' },
            { id: 'f-momochi7', name: 'teamLab Forest 福岡', local: 'チームラボフォレスト', lat: 33.5953, lng: 130.362, area: 'momochi', min: 90, category: 'fun', open: 11, close: 19, note: '週末 10 點開' },
            { id: 'f-dazaifu1', name: '太宰府天滿宮', local: '太宰府天満宮', lat: 33.5215, lng: 130.5349, area: 'dazaifu', min: 90, category: 'fun' },
            { id: 'f-dazaifu2', name: '九州國立博物館', local: '九州国立博物館', lat: 33.5185, lng: 130.5387, area: 'dazaifu', min: 90, category: 'fun', closed: [1], open: 9.5, close: 17 },
            { id: 'f-dazaifu3', name: '寶滿宮竈門神社', local: '竈門神社', lat: 33.5292, lng: 130.5522, area: 'dazaifu', min: 50, category: 'fun' },
            { id: 'f-dazaifu4', name: '觀世音寺', local: '観世音寺', lat: 33.515, lng: 130.5215, area: 'dazaifu', min: 30, category: 'fun' },
            { id: 'f-umi1', name: '海洋世界海之中道', local: 'マリンワールド海の中道', lat: 33.6609, lng: 130.3634, area: 'umi', min: 120, category: 'fun', open: 10, close: 17, note: '1 月第三週休館 4 天' },
            { id: 'f-umi2', name: '海之中道海濱公園', local: '海の中道海浜公園', lat: 33.6598, lng: 130.3576, area: 'umi', min: 120, category: 'fun', open: 9.5, close: 17, note: '冬天部分星期二休園' },
            { id: 'f-umi3', name: '能古島海島公園', local: 'のこのしまアイランドパーク', lat: 33.6315, lng: 130.3018, area: 'umi', min: 120, category: 'fun', open: 9, close: 17.5 },
            { id: 'f-itoshima1', name: '櫻井二見浦', local: '桜井二見浦', lat: 33.6394, lng: 130.1971, area: 'itoshima', min: 40, category: 'fun' },
            { id: 'f-itoshima2', name: '櫻井神社', local: '桜井神社', lat: 33.6282, lng: 130.1923, area: 'itoshima', min: 40, category: 'fun' },
            { id: 'f-mojiko1', name: '門司港懷舊區', local: '門司港レトロ', lat: 33.9465, lng: 130.9625, area: 'mojiko', min: 120, category: 'fun' },
            { id: 'f-mojiko2', name: '唐戶市場', local: '唐戸市場', lat: 33.9567, lng: 130.9456, area: 'mojiko', min: 60, category: 'food', eat: true, close: 15 },
            { id: 'f-mojiko3', name: '海響館', local: '海響館', lat: 33.9551, lng: 130.9425, area: 'mojiko', min: 100, category: 'fun' },
            { id: 'f-mojiko4', name: '赤間神宮', local: '赤間神宮', lat: 33.9596, lng: 130.9486, area: 'mojiko', min: 40, category: 'fun' },
            { id: 'f-mojiko5', name: '小倉城', local: '小倉城', lat: 33.8843, lng: 130.8742, area: 'mojiko', min: 80, category: 'fun', open: 9, close: 18 },
            { id: 'f-mojiko6', name: '旦過市場', local: '旦過市場', lat: 33.8811, lng: 130.8795, area: 'mojiko', min: 40, category: 'food', eat: true },
            { id: 'f-yanagawa1', name: '柳川遊船', local: '柳川観光開発', lat: 33.165, lng: 130.416, area: 'yanagawa', min: 90, category: 'fun', open: 9, close: 16.5, note: '最後一班約 14:40' },
            { id: 'f-yanagawa2', name: '柳川藩主立花邸 御花', local: '御花', lat: 33.1583, lng: 130.3985, area: 'yanagawa', min: 60, category: 'fun' },
        ],
    },
    {
        id: 'osaka', name: '大阪', lat: 34.7025, lng: 135.4959, base: '大阪車站',
        areas: [
            { id: 'minami', name: '難波、心齋橋' },
            { id: 'tennoji', name: '天王寺、住吉' },
            { id: 'castle', name: '大阪城' },
            { id: 'umeda', name: '梅田、中之島' },
            { id: 'bay', name: '大阪港、環球影城' },
            { id: 'expo', name: '萬博、北大阪' },
            { id: 'nara', name: '奈良' },
            { id: 'kyoto', name: '京都' },
            { id: 'kobe', name: '神戶' },
        ],
        spots: [
            { id: 'o-minami1', name: '道頓堀', local: '道頓堀', lat: 34.6687, lng: 135.5013, area: 'minami', min: 60, category: 'fun' },
            { id: 'o-minami2', name: '心齋橋筋商店街', local: '心斎橋筋商店街', lat: 34.6728, lng: 135.5013, area: 'minami', min: 60, category: 'shop' },
            { id: 'o-minami3', name: '黑門市場', local: '黒門市場', lat: 34.6654, lng: 135.5065, area: 'minami', min: 60, category: 'food', eat: true },
            { id: 'o-minami4', name: '法善寺橫丁', local: '法善寺横丁', lat: 34.668, lng: 135.5026, area: 'minami', min: 20, category: 'fun' },
            { id: 'o-minami5', name: '難波八阪神社', local: '難波八阪神社', lat: 34.6615, lng: 135.4966, area: 'minami', min: 20, category: 'fun' },
            { id: 'o-minami6', name: '美國村', local: 'アメリカ村', lat: 34.6723, lng: 135.4983, area: 'minami', min: 40, category: 'shop' },
            { id: 'o-minami7', name: '千日前道具屋筋', local: '千日前道具屋筋商店街', lat: 34.6643, lng: 135.503, area: 'minami', min: 40, category: 'shop' },
            { id: 'o-tennoji1', name: '通天閣、新世界', local: '通天閣', lat: 34.6525, lng: 135.5063, area: 'tennoji', min: 80, category: 'fun' },
            { id: 'o-tennoji2', name: '四天王寺', local: '四天王寺', lat: 34.6538, lng: 135.5165, area: 'tennoji', min: 50, category: 'fun' },
            { id: 'o-tennoji3', name: '阿倍野 HARUKAS 展望台', local: 'ハルカス300', lat: 34.6458, lng: 135.514, area: 'tennoji', min: 60, category: 'fun' },
            { id: 'o-tennoji4', name: '天王寺動物園', local: '天王寺動物園', lat: 34.6514, lng: 135.5104, area: 'tennoji', min: 120, category: 'fun', closed: [1], open: 9.5, close: 17 },
            { id: 'o-tennoji5', name: '大阪市立美術館', local: '大阪市立美術館', lat: 34.6507, lng: 135.5109, area: 'tennoji', min: 90, category: 'fun', closed: [1], open: 9.5, close: 17 },
            { id: 'o-tennoji6', name: '住吉大社', local: '住吉大社', lat: 34.6125, lng: 135.4929, area: 'tennoji', min: 50, category: 'fun' },
            { id: 'o-castle1', name: '大阪城天守閣', local: '大阪城天守閣', lat: 34.6873, lng: 135.5259, area: 'castle', min: 90, category: 'fun', open: 9, close: 17 },
            { id: 'o-castle2', name: '大阪歷史博物館', local: '大阪歴史博物館', lat: 34.6826, lng: 135.5207, area: 'castle', min: 80, category: 'fun', closed: [2], open: 9.5, close: 17 },
            { id: 'o-castle3', name: '造幣博物館', local: '造幣博物館', lat: 34.6968, lng: 135.5211, area: 'castle', min: 50, category: 'fun', closed: [3], open: 9, close: 16.75 },
            { id: 'o-umeda1', name: '梅田藍天大廈空中庭園', local: '空中庭園展望台', lat: 34.7053, lng: 135.4903, area: 'umeda', min: 60, category: 'fun' },
            { id: 'o-umeda2', name: '大阪車站購物（Grand Front）', local: 'グランフロント大阪', lat: 34.705, lng: 135.4945, area: 'umeda', min: 90, category: 'shop' },
            { id: 'o-umeda3', name: '大阪中之島美術館', local: '大阪中之島美術館', lat: 34.692, lng: 135.4915, area: 'umeda', min: 90, category: 'fun', closed: [1], open: 10, close: 17 },
            { id: 'o-umeda4', name: '國立國際美術館', local: '国立国際美術館', lat: 34.6917, lng: 135.4921, area: 'umeda', min: 80, category: 'fun', closed: [1], open: 10, close: 17 },
            { id: 'o-umeda5', name: '大阪市中央公會堂', local: '大阪市中央公会堂', lat: 34.6936, lng: 135.5037, area: 'umeda', min: 30, category: 'fun' },
            { id: 'o-umeda6', name: '天神橋筋商店街', local: '天神橋筋商店街', lat: 34.704, lng: 135.512, area: 'umeda', min: 60, category: 'shop' },
            { id: 'o-umeda7', name: '大阪天滿宮', local: '大阪天満宮', lat: 34.696, lng: 135.5127, area: 'umeda', min: 30, category: 'fun' },
            { id: 'o-bay1', name: '海遊館', local: '海遊館', lat: 34.6545, lng: 135.4289, area: 'bay', min: 150, category: 'fun' },
            { id: 'o-bay2', name: '天保山大摩天輪', local: '天保山大観覧車', lat: 34.6561, lng: 135.431, area: 'bay', min: 30, category: 'fun' },
            { id: 'o-bay3', name: '日本環球影城', local: 'ユニバーサル・スタジオ・ジャパン', lat: 34.6654, lng: 135.4323, area: 'bay', min: 540, category: 'fun', allDay: true, eat: true, note: '排一整天' },
            { id: 'o-expo1', name: '萬博紀念公園（太陽之塔）', local: '太陽の塔', lat: 34.8096, lng: 135.5324, area: 'expo', min: 90, category: 'fun', closed: [3], open: 9.5, close: 17 },
            { id: 'o-expo2', name: 'NIFREL', local: 'ニフレル', lat: 34.8063, lng: 135.5337, area: 'expo', min: 90, category: 'fun' },
            { id: 'o-expo3', name: '杯麵博物館 大阪池田', local: 'カップヌードルミュージアム 大阪池田', lat: 34.8181, lng: 135.4267, area: 'expo', min: 90, category: 'fun', closed: [2], open: 9.5, close: 16.5 },
            { id: 'o-expo4', name: '箕面瀑布', local: '箕面大滝', lat: 34.8535, lng: 135.4718, area: 'expo', min: 120, category: 'fun' },
            { id: 'o-nara1', name: '奈良公園', local: '奈良公園', lat: 34.685, lng: 135.843, area: 'nara', min: 60, category: 'fun' },
            { id: 'o-nara2', name: '東大寺大佛殿', local: '東大寺', lat: 34.689, lng: 135.8398, area: 'nara', min: 60, category: 'fun' },
            { id: 'o-nara3', name: '春日大社', local: '春日大社', lat: 34.6814, lng: 135.8484, area: 'nara', min: 50, category: 'fun' },
            { id: 'o-nara4', name: '奈良町', local: 'ならまち', lat: 34.678, lng: 135.83, area: 'nara', min: 50, category: 'fun' },
            { id: 'o-kyoto1', name: '伏見稻荷大社', local: '伏見稲荷大社', lat: 34.9671, lng: 135.7727, area: 'kyoto', min: 90, category: 'fun' },
            { id: 'o-kyoto2', name: '清水寺', local: '清水寺', lat: 34.9949, lng: 135.785, area: 'kyoto', min: 80, category: 'fun' },
            { id: 'o-kyoto3', name: '錦市場', local: '錦市場', lat: 35.005, lng: 135.7647, area: 'kyoto', min: 50, category: 'food', eat: true },
            { id: 'o-kobe1', name: '南京町', local: '南京町', lat: 34.6882, lng: 135.1879, area: 'kobe', min: 50, category: 'food', eat: true },
            { id: 'o-kobe2', name: '北野異人館街', local: '北野異人館', lat: 34.701, lng: 135.19, area: 'kobe', min: 70, category: 'fun' },
            { id: 'o-kobe3', name: '神戶港塔', local: '神戸ポートタワー', lat: 34.6826, lng: 135.1867, area: 'kobe', min: 50, category: 'fun' },
        ],
    },
    {
        id: 'tokyo', name: '東京', lat: 35.6812, lng: 139.7671, base: '東京車站',
        areas: [
            { id: 'asakusa', name: '淺草、晴空塔' },
            { id: 'ueno', name: '上野、谷中' },
            { id: 'akiba', name: '秋葉原' },
            { id: 'ginza', name: '東京車站、銀座、築地' },
            { id: 'toyosu', name: '豐洲、台場' },
            { id: 'shibuya', name: '澀谷、原宿' },
            { id: 'shinjuku', name: '新宿' },
            { id: 'roppongi', name: '六本木、東京鐵塔' },
            { id: 'ikebukuro', name: '池袋' },
            { id: 'kichijoji', name: '吉祥寺、三鷹' },
            { id: 'maihama', name: '舞濱' },
            { id: 'kamakura', name: '鎌倉、江之島' },
        ],
        spots: [
            { id: 't-asakusa1', name: '淺草寺、雷門', local: '浅草寺', lat: 35.7148, lng: 139.7967, area: 'asakusa', min: 70, category: 'fun' },
            { id: 't-asakusa2', name: '東京晴空塔', local: '東京スカイツリー', lat: 35.7101, lng: 139.8107, area: 'asakusa', min: 90, category: 'fun' },
            { id: 't-asakusa3', name: '墨田水族館', local: 'すみだ水族館', lat: 35.7101, lng: 139.8096, area: 'asakusa', min: 80, category: 'fun' },
            { id: 't-asakusa4', name: '合羽橋道具街', local: 'かっぱ橋道具街', lat: 35.714, lng: 139.7885, area: 'asakusa', min: 50, category: 'shop' },
            { id: 't-ueno1', name: '上野公園', local: '上野恩賜公園', lat: 35.715, lng: 139.774, area: 'ueno', min: 40, category: 'fun' },
            { id: 't-ueno2', name: '東京國立博物館', local: '東京国立博物館', lat: 35.7188, lng: 139.7765, area: 'ueno', min: 120, category: 'fun', closed: [1], open: 9.5, close: 17 },
            { id: 't-ueno3', name: '上野動物園', local: '上野動物園', lat: 35.7165, lng: 139.7713, area: 'ueno', min: 120, category: 'fun', closed: [1], open: 9.5, close: 17 },
            { id: 't-ueno4', name: '國立科學博物館', local: '国立科学博物館', lat: 35.7163, lng: 139.7764, area: 'ueno', min: 120, category: 'fun', closed: [1], open: 9, close: 17 },
            { id: 't-ueno5', name: '國立西洋美術館', local: '国立西洋美術館', lat: 35.7154, lng: 139.7758, area: 'ueno', min: 90, category: 'fun', closed: [1], open: 9.5, close: 17.5 },
            { id: 't-ueno6', name: '阿美橫丁', local: 'アメヤ横丁', lat: 35.7098, lng: 139.7745, area: 'ueno', min: 50, category: 'shop' },
            { id: 't-ueno7', name: '谷中銀座', local: '谷中銀座商店街', lat: 35.7277, lng: 139.765, area: 'ueno', min: 50, category: 'shop' },
            { id: 't-ueno8', name: '根津神社', local: '根津神社', lat: 35.7202, lng: 139.7607, area: 'ueno', min: 40, category: 'fun' },
            { id: 't-akiba1', name: '秋葉原電器街', local: '秋葉原電気街', lat: 35.6997, lng: 139.7714, area: 'akiba', min: 90, category: 'shop' },
            { id: 't-akiba2', name: '神田明神', local: '神田明神', lat: 35.702, lng: 139.7679, area: 'akiba', min: 30, category: 'fun' },
            { id: 't-ginza1', name: '皇居東御苑', local: '皇居東御苑', lat: 35.686, lng: 139.756, area: 'ginza', min: 60, category: 'fun', closed: [1, 5], open: 9, close: 16 },
            { id: 't-ginza2', name: '東京車站丸之內站房', local: '東京駅', lat: 35.6812, lng: 139.7671, area: 'ginza', min: 40, category: 'fun' },
            { id: 't-ginza3', name: '銀座', local: 'GINZA SIX', lat: 35.6696, lng: 139.764, area: 'ginza', min: 90, category: 'shop' },
            { id: 't-ginza4', name: '築地場外市場', local: '築地場外市場', lat: 35.6652, lng: 139.7702, area: 'ginza', min: 60, category: 'food', eat: true },
            { id: 't-ginza5', name: '濱離宮恩賜庭園', local: '浜離宮恩賜庭園', lat: 35.6597, lng: 139.7634, area: 'ginza', min: 60, category: 'fun', open: 9, close: 17 },
            { id: 't-toyosu1', name: 'teamLab Planets 豐洲', local: 'チームラボプラネッツ', lat: 35.649, lng: 139.7899, area: 'toyosu', min: 100, category: 'fun', open: 8, close: 22 },
            { id: 't-toyosu2', name: '豐洲千客萬來', local: '豊洲 千客万来', lat: 35.646, lng: 139.785, area: 'toyosu', min: 70, category: 'food', eat: true },
            { id: 't-toyosu3', name: '台場海濱公園', local: 'お台場海浜公園', lat: 35.63, lng: 139.776, area: 'toyosu', min: 40, category: 'fun' },
            { id: 't-toyosu4', name: '日本科學未來館', local: '日本科学未来館', lat: 35.6193, lng: 139.7765, area: 'toyosu', min: 120, category: 'fun', closed: [2], open: 10, close: 17 },
            { id: 't-toyosu5', name: 'DiverCity 鋼彈', local: 'ダイバーシティ東京', lat: 35.6253, lng: 139.7756, area: 'toyosu', min: 50, category: 'shop' },
            { id: 't-shibuya1', name: '明治神宮', local: '明治神宮', lat: 35.6764, lng: 139.6993, area: 'shibuya', min: 60, category: 'fun' },
            { id: 't-shibuya2', name: '竹下通', local: '竹下通り', lat: 35.671, lng: 139.705, area: 'shibuya', min: 40, category: 'shop' },
            { id: 't-shibuya3', name: '表參道', local: '表参道ヒルズ', lat: 35.6672, lng: 139.709, area: 'shibuya', min: 60, category: 'shop' },
            { id: 't-shibuya4', name: 'SHIBUYA SKY', local: 'SHIBUYA SKY', lat: 35.6585, lng: 139.7022, area: 'shibuya', min: 60, category: 'fun' },
            { id: 't-shibuya5', name: '澀谷站前十字路口、八公像', local: 'ハチ公', lat: 35.659, lng: 139.7006, area: 'shibuya', min: 30, category: 'fun' },
            { id: 't-shibuya6', name: '代官山 蔦屋書店', local: '代官山 蔦屋書店', lat: 35.6488, lng: 139.6997, area: 'shibuya', min: 50, category: 'shop' },
            { id: 't-shinjuku1', name: '新宿御苑', local: '新宿御苑', lat: 35.6852, lng: 139.7101, area: 'shinjuku', min: 80, category: 'fun', closed: [1] },
            { id: 't-shinjuku2', name: '東京都廳展望室', local: '東京都庁', lat: 35.6896, lng: 139.6921, area: 'shinjuku', min: 50, category: 'fun' },
            { id: 't-shinjuku3', name: '歌舞伎町', local: '歌舞伎町', lat: 35.695, lng: 139.703, area: 'shinjuku', min: 50, category: 'fun' },
            { id: 't-roppongi1', name: '東京鐵塔', local: '東京タワー', lat: 35.6586, lng: 139.7454, area: 'roppongi', min: 60, category: 'fun' },
            { id: 't-roppongi2', name: '增上寺', local: '増上寺', lat: 35.6574, lng: 139.7483, area: 'roppongi', min: 30, category: 'fun' },
            { id: 't-roppongi3', name: '森美術館', local: '森美術館', lat: 35.6605, lng: 139.7292, area: 'roppongi', min: 90, category: 'fun' },
            { id: 't-roppongi4', name: 'teamLab Borderless 麻布台', local: 'チームラボボーダレス', lat: 35.6621, lng: 139.7433, area: 'roppongi', min: 120, category: 'fun', open: 8.5, close: 21 },
            { id: 't-roppongi5', name: '國立新美術館', local: '国立新美術館', lat: 35.6653, lng: 139.7264, area: 'roppongi', min: 80, category: 'fun', closed: [2], open: 10, close: 18 },
            { id: 't-ikebukuro1', name: '陽光水族館', local: 'サンシャイン水族館', lat: 35.729, lng: 139.72, area: 'ikebukuro', min: 80, category: 'fun' },
            { id: 't-kichijoji1', name: '三鷹之森吉卜力美術館', local: '三鷹の森ジブリ美術館', lat: 35.6962, lng: 139.5704, area: 'kichijoji', min: 120, category: 'fun', closed: [2], open: 10, close: 18, note: '要先買預約票' },
            { id: 't-kichijoji2', name: '井之頭恩賜公園', local: '井の頭恩賜公園', lat: 35.7, lng: 139.574, area: 'kichijoji', min: 50, category: 'fun' },
            { id: 't-maihama1', name: '東京迪士尼樂園', local: '東京ディズニーランド', lat: 35.6329, lng: 139.8804, area: 'maihama', min: 660, category: 'fun', allDay: true, eat: true, note: '排一整天' },
            { id: 't-maihama2', name: '東京迪士尼海洋', local: '東京ディズニーシー', lat: 35.6267, lng: 139.8851, area: 'maihama', min: 660, category: 'fun', allDay: true, eat: true, note: '排一整天' },
            { id: 't-kamakura1', name: '鶴岡八幡宮', local: '鶴岡八幡宮', lat: 35.3258, lng: 139.5566, area: 'kamakura', min: 50, category: 'fun' },
            { id: 't-kamakura2', name: '鎌倉大佛', local: '鎌倉大仏', lat: 35.3168, lng: 139.5358, area: 'kamakura', min: 40, category: 'fun' },
            { id: 't-kamakura3', name: '江之島', local: '江の島', lat: 35.2997, lng: 139.4803, area: 'kamakura', min: 120, category: 'fun' },
        ],
    },
]

export const findSpotCity = (name: string): SpotCity | undefined => SPOT_CITIES.find(c => c.name === name.trim() || c.id === name.trim().toLowerCase())
