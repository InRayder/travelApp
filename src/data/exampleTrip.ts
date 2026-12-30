/**
 * 範例行程：九州冬季 6 天（福岡出發，含由布院、糸島、北九州）
 *
 * 目的：新使用者打開就能看到每個功能都有資料。之後每加一個功能，這裡也要跟著補，
 * 也當作手動測試的劇本。涵蓋：
 * - 行程：6 種類別、7 種交通方式（步行、大眾運輸、特急／新幹線、船、計程車、自駕、飛機）、
 *   多段轉乘、班次表、周遊券、住宿資訊、訂房／門票連結、優惠券、景點導覽連結、備案、
 *   預訂狀態（機票已訂、飯店已訂附免費取消期限、牛腸鍋待訂附截止日）
 * - 排順路：1/8 福岡市區的順序故意來回繞，行程上面會出現「看順序」
 * - 攻略：想去／已排程／已去過三種狀態（還沒排進行程的「想去」會出現在旅程回顧的「下次還想去」）
 * - 記帳：日圓與台幣、均分與自訂分攤、三位旅伴（會產生結算建議）
 * - 清單：冬季行李與行前待辦，部分已勾選；共用物品指定誰帶（一項還沒指定）
 * - 目的地：日本・福岡（會話、AI、幣別跟著目的地）
 * - 行前預算：總預算＋各類別（交通超支、餐飲快用完）
 * - 想去池：旅伴的想去／一定要與留言（data/examplePool.ts，第一次打開範例才放）
 * - 一分鐘日記：六天都有自己與旅伴的示範（data/exampleDiary.ts，第一次打開範例才放）
 *
 * 範例行程本身不能有時間衝突（TimeAdjustmentUtil.test.ts 會檢查）。
 * 班次與票價為示意，實際以官網為準。
 */
import type { TripState, Event, Guide, Expense, ChecklistCategory } from '../stores/types'
import { DEFAULT_GUIDES } from './defaultGuides'

/**
 * 舊版範例的指紋：讓裝置上還沒改過的舊範例仍被認成範例，不會被上傳到雲端
 * - 日本九州自由行（2025/9）
 * - 九州冬季 5 天、記帳 8 筆（v0.8 補記帳之前）
 */
export const LEGACY_EXAMPLE_FINGERPRINTS = [
    { title: '日本九州自由行', eventsHash: '1slwm4pm2v1:hb', expenses: 0 },
    { title: '九州冬季 5 天', eventsHash: '1ybs0tj2a1b:jd', expenses: 8 },
    // 補交通費用之前
    { title: '九州冬季 5 天', eventsHash: '1ybs0tj2a1b:jd', expenses: 22 },
    // 機票換算匯率修正之前
    { title: '九州冬季 5 天', eventsHash: '1kaz70hyrfa:jo', expenses: 22 },
    // 加福岡市區那天之前
    { title: '九州冬季 5 天', eventsHash: 'de71fjd6wk:jo', expenses: 22 },
]

const TRAVELERS = ['我', '小美', '阿凱']

const EXTRA_GUIDES: Record<string, Guide> = {
    '由布院': {
        id: 'guide_yufuin',
        color: 'from-emerald-500 to-teal-600',
        icon: 'fa-solid fa-hot-tub-person',
        desc: '位在由布岳山腳的溫泉小鎮，冬天清晨的金鱗湖會冒出白色霧氣。湯之坪街道兩旁是雜貨、甜點與美術館，適合慢慢散步。',
        tags: ['溫泉', '散步', '冬季限定'],
        highlights: ['金鱗湖晨霧：氣溫低的早晨最明顯', '湯之坪街道：B-speak 蛋糕捲、金賞可樂餅', '日歸溫泉：不住宿也能泡湯'],
        tips: '由布院之森是全車指定席，持北九州周遊券也要先劃位；冬天傍晚很冷，記得帶手套。',
        original_url: 'https://www.welcome-yufuin.com/',
        media_type: 'web',
        location: { name: '大分・由布院', coordinates: [33.2665, 131.3690] },
        user_notes: '想泡露天溫泉',
        status: 'planned'
    },
    '糸島': {
        id: 'guide_itoshima',
        color: 'from-sky-400 to-blue-600',
        icon: 'fa-solid fa-umbrella-beach',
        desc: '福岡市西邊的海岸線，有海中鳥居「櫻井二見浦夫婦岩」、海景咖啡廳與牡蠣小屋。大眾運輸不方便，最適合租車自駕一天。',
        tags: ['自駕', '海景', '牡蠣小屋'],
        highlights: ['二見浦夫婦岩與白色鳥居', '冬季限定牡蠣小屋（約 10 月底到 3 月）', '海邊咖啡廳看夕陽'],
        tips: '台灣駕照需要日文譯本；牡蠣小屋假日排隊很長，平日中午前到比較好。',
        media_type: 'web',
        location: { name: '福岡・糸島', coordinates: [33.6447, 130.1997] },
        user_notes: '',
        status: 'want_to_go'
    },
    '柳川': {
        id: 'guide_yanagawa',
        color: 'from-cyan-500 to-sky-600',
        icon: 'fa-solid fa-sailboat',
        desc: '福岡南邊的水鄉，船夫撐竿帶你穿過柳樹與石橋。冬天有暖桌船（こたつ舟），邊坐船邊取暖，再吃一份蒸籠鰻魚飯。',
        tags: ['遊船', '冬季限定', '鰻魚飯'],
        highlights: ['暖桌船（約 12 月到 2 月）', '蒸籠鰻魚飯', '御花・松濤園'],
        tips: '西鐵有「太宰府・柳川觀光套票」，車票加遊船比分開買便宜。',
        media_type: 'web',
        location: { name: '福岡・柳川', coordinates: [33.1630, 130.4058] },
        user_notes: '這次排不進去，下次一定',
        status: 'want_to_go'
    },
    '別府地獄巡禮': {
        id: 'guide_beppu',
        color: 'from-rose-500 to-red-600',
        icon: 'fa-solid fa-fire',
        desc: '別府溫泉的七個「地獄」：鈷藍色的海地獄、赤紅的血池地獄，還有會定時噴發的龍卷地獄。離由布院不遠，可以排成一天。',
        tags: ['溫泉', '景點', '大分'],
        highlights: ['海地獄的鈷藍色泉水', '地獄蒸工房自己蒸食物', '溫泉布丁'],
        tips: '七個地獄有共通券；從由布院搭巴士約 1 小時。',
        media_type: 'web',
        location: { name: '大分・別府', coordinates: [33.3157, 131.4744] },
        user_notes: '',
        status: 'want_to_go'
    },
    '小倉城': {
        id: 'guide_kokura',
        color: 'from-amber-500 to-orange-600',
        icon: 'fa-solid fa-chess-rook',
        desc: '北九州的代表城堡，天守閣內有互動式展示，頂樓可以眺望小倉市區。旁邊的小倉城庭園與旦過市場步行可到。',
        tags: ['城堡', '北九州'],
        highlights: ['天守閣頂樓展望', '小倉城庭園', '旦過市場的大學丼'],
        tips: '可以和門司港排在同一天，JR 小倉站步行約 15 分鐘。',
        media_type: 'web',
        location: { name: '北九州・小倉', coordinates: [33.8845, 130.8745] },
        user_notes: '',
        status: 'visited'
    },
}

const EXPENSES: Expense[] = [
    { id: 'ex_flight', title: '來回機票（3 人）', amount: 27600, currency: 'TWD', category: 'flight', date: '1/4', payer: '小美', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_pass', title: 'JR 北九州周遊券 3 日 ×3', amount: 45000, currency: 'JPY', category: 'transport', date: '1/4', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_ramen', title: '一蘭拉麵', amount: 3960, currency: 'JPY', category: 'food', date: '1/4', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_yatai', title: '中洲屋台', amount: 7500, currency: 'JPY', category: 'food', date: '1/4', payer: '阿凱', split: [], splitMethod: 'custom', customShares: { '我': 2000, '小美': 2000, '阿凱': 3500 } },
    { id: 'ex_onsen', title: '由布院日歸溫泉', amount: 3000, currency: 'JPY', category: 'fun', date: '1/5', payer: '小美', split: [], splitMethod: 'average', involved: ['我', '小美'] },
    { id: 'ex_car', title: '租車一日＋油錢', amount: 12800, currency: 'JPY', category: 'transport', date: '1/6', payer: '阿凱', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_kaki', title: '牡蠣小屋', amount: 9000, currency: 'JPY', category: 'food', date: '1/6', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_canal', title: '運河城扭蛋與零食', amount: 2400, currency: 'JPY', category: 'shop', date: '1/4', payer: '小美', split: [], splitMethod: 'average', involved: ['小美', '阿凱'] },
    { id: 'ex_yufuin_lunch', title: '豐後牛丼', amount: 6600, currency: 'JPY', category: 'food', date: '1/5', payer: '阿凱', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_bspeak', title: 'B-speak 蛋糕捲', amount: 1650, currency: 'JPY', category: 'food', date: '1/5', payer: '小美', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_motsunabe', title: '前田屋牛腸鍋', amount: 10500, currency: 'JPY', category: 'food', date: '1/5', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_taxi1', title: '計程車（回飯店）', amount: 1200, currency: 'JPY', category: 'transport', date: '1/5', payer: '阿凱', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_cafe', title: '海景咖啡廳', amount: 3600, currency: 'JPY', category: 'food', date: '1/6', payer: '小美', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_gundam', title: '鋼彈模型', amount: 4800, currency: 'JPY', category: 'shop', date: '1/6', payer: '阿凱', split: [], splitMethod: 'custom', customShares: { '我': 0, '小美': 0, '阿凱': 4800 } },
    { id: 'ex_curry', title: '門司港燒咖哩', amount: 4500, currency: 'JPY', category: 'food', date: '1/7', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_ferry', title: '關門聯絡船', amount: 1200, currency: 'JPY', category: 'transport', date: '1/7', payer: '小美', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_castle', title: '小倉城門票', amount: 1050, currency: 'JPY', category: 'fun', date: '1/7', payer: '阿凱', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_tanga', title: '旦過市場大學丼', amount: 3000, currency: 'JPY', category: 'food', date: '1/7', payer: '阿凱', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_umegae', title: '梅枝餅 ×3', amount: 450, currency: 'JPY', category: 'food', date: '1/9', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_starbucks', title: '星巴克 太宰府', amount: 2100, currency: 'JPY', category: 'food', date: '1/9', payer: '小美', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_taxi2', title: '計程車（太宰府 → 博多）', amount: 6500, currency: 'JPY', category: 'transport', date: '1/9', payer: '我', split: [], splitMethod: 'average', involved: [...TRAVELERS] },
    { id: 'ex_souvenir', title: '明太子伴手禮', amount: 1200, currency: 'TWD', category: 'shop', date: '1/9', payer: '小美', split: [], splitMethod: 'custom', customShares: { '我': 0, '小美': 600, '阿凱': 600 } },
]

const CHECKLISTS: ChecklistCategory[] = [
    {
        id: 'pre-trip',
        name: '行前準備',
        mine: true,
        items: [
            { id: 'p1', text: '檢查護照有效期（6 個月以上）', checked: true },
            { id: 'p2', text: '填寫 Visit Japan Web', checked: false },
            { id: 'p4', text: '駕照日文譯本（糸島自駕）', checked: true },
            { id: 'p5', text: '網卡／eSIM', checked: false },
            { id: 'p6', text: '換日幣、帶信用卡', checked: true },
        ]
    },
    {
        id: 'luggage',
        name: '冬季行李',
        mine: true,
        items: [
            { id: 'l1', text: '發熱衣 ×2', checked: false },
            { id: 'l2', text: '羽絨外套、圍巾、手套', checked: false },
            { id: 'l3', text: '暖暖包', checked: false },
            { id: 'l4', text: '護唇膏、乳液（很乾）', checked: false },
            { id: 'l5', text: '泡湯用小毛巾', checked: false },
        ]
    },
    {
        id: 'shared-prep',
        name: '共同準備',
        shared: true,
        items: [
            { id: 'g1', text: '訂好機票與住宿', checked: true },
            { id: 'p3', text: '劃位：由布院之森（全車指定席）', checked: false },
            { id: 'g2', text: '租車加保全險、確認 ETC 卡', checked: true },
            { id: 'g3', text: '確認餐廳、門票的預約時間', checked: false },
        ]
    },
    {
        id: 'shared',
        name: '共用物品（誰帶）',
        items: [
            { id: 's1', text: '萬用轉接頭（日本 A 型插頭）', checked: true, owner: '我' },
            { id: 's2', text: '延長線', checked: false, owner: '阿凱' },
            { id: 's3', text: '行動 Wi-Fi 分享器', checked: false, owner: '小美' },
            { id: 's4', text: '常備藥（感冒、腸胃、OK 繃）', checked: false, owner: '小美' },
            { id: 's5', text: '摺疊傘', checked: false },
        ]
    },
    {
        id: 'checkout',
        name: '退房前準備',
        mine: true,
        items: [
            { id: 'c1', text: '護照、機票、周遊券', checked: false },
            { id: 'c2', text: '充電器、行動電源', checked: false },
            { id: 'c3', text: '冰箱裡的明太子別忘了', checked: false },
            { id: 'c4', text: '歸還房卡', checked: false },
        ]
    },
]

export const EXAMPLE_TRIP: Partial<TripState> = {
    title: '九州冬季 6 天',
    startDate: '2027-01-04',
    travelers: [...TRAVELERS],
    settings: {
        currency: 'JPY',
        timeFormat: '24h',
        destination: { id: 'jp', country: '日本', city: '福岡', language: 'ja-JP', languageName: '日語' },
        // 行前預算：交通已經超支、餐飲快用完，示範記帳頁的提醒
        budget: { currency: 'JPY', total: 300000, categories: { flight: 140000, transport: 45000, food: 55000, fun: 15000, shop: 15000 } },
    },
    expenses: EXPENSES,
    checklists: CHECKLISTS,
    attractionGuides: { ...DEFAULT_GUIDES, ...EXTRA_GUIDES },
    passes: [
        { id: 'pass_jr_kyushu', name: 'JR 九州鐵路周遊券（北九州 3 日）', imageUrl: '/example/pass-jr-kyushu.svg', price: 15000, currency: 'JPY', days: 3, covers: 'JR九州 北九州區域（博多－小倉的新幹線不能搭）', conditions: '限短期觀光的外國旅客，指定席最多劃 6 次', source: 'https://www.jrkyushu.co.jp/chinese/railpass/railpass.html', checkedAt: '2026-12-22' },
        { id: 'pass_subway', name: '福岡市地鐵一日券', imageUrl: '/example/pass-fukuoka-subway.svg', price: 640, currency: 'JPY', days: 1, covers: '福岡市地鐵', source: 'https://subway.city.fukuoka.lg.jp/cha_trad/fare/one/', checkedAt: '2026-12-22' }
    ],
    backups: [
        { title: 'teamLab 森林', location: '福岡 BOSS E・ZO', category: 'fun', time: '14:00', notes: '下雨或太冷時的室內備案', cost: 2400, lat: 33.5952, lng: 130.3617, ticketLink: 'https://www.teamlab.art/e/forest/' },
        { title: '福岡塔夜景', location: '福岡タワー', category: 'fun', time: '19:00', notes: '晚上有空再去', cost: 1000, lat: 33.5933, lng: 130.3515 },
        { title: '柳川遊船', location: '柳川川下り', category: 'fun', time: '10:00', notes: '冬季有暖桌船（こたつ舟）', cost: 1800, lat: 33.1630, lng: 130.4058 },
        { title: '因幡烏龍麵', location: '博多駅', category: 'food', time: '18:30', notes: '麵很軟，配牛蒡天婦羅', cost: 800, lat: 33.5898, lng: 130.4212 },
        { title: '華味鳥 水炊鍋', location: '中洲', category: 'food', time: '18:30', notes: '人多時吃雞肉鍋', cost: 4500, lat: 33.5938, lng: 130.4057 },
        { title: '鈴懸 甜點', location: '鈴懸 本店', category: 'food', time: '15:00', notes: '和菓子和草莓聖代', cost: 1200, lat: 33.5946, lng: 130.4084 }
    ] as Event[],
    days: [
        {
            dateStr: '1/4 (Mon)',
            lastTrain: { time: '23:42', line: '機場線', from: '中洲川端', note: '這是範例的時間，出發前要自己再查一次' },
            events: [
                { title: '抵達福岡機場 (FUK)', location: 'Fukuoka Airport', category: 'flight', time: '08:00', endTime: '11:30', notes: 'IT720 TPE → FUK，入境約 40 分鐘', booking: { status: 'booked', code: 'TW7Q2K' }, cost: 20900, lat: 33.5859, lng: 130.4506, transports: [{ type: 'flight', flightNo: 'IT720', depAirport: 'TPE', arrAirport: 'FUK', dep: '08:00', arr: '11:15', duration: 135, cost: 20900 }] },
                { title: 'Hotel Hakata（寄放行李）', location: '博多駅東', category: 'stay', time: '12:00', notes: '先寄放行李，15:00 後入住', booking: { status: 'booked', code: 'HKT-0104', freeCancelUntil: '2027-01-01', note: '訂在 Booking.com，三人房' }, cost: 0, lat: 33.5902, lng: 130.4284, bookingLink: 'https://www.booking.com/', stayInfo: { startDate: '2027-01-04', endDate: '2027-01-09', checkIn: '15:00', checkOut: '11:00', notes: '訂房代號 HKT-0104，三人房' }, transports: [{ type: 'public', company: '福岡市地鐵', line: '機場線', direction: '姪濱', dep: '11:40', arr: '11:46', cost: 0, fare: 260, platform: '1', note: '福岡空港 → 博多，2 站', duration: 6, passId: 'pass_subway' }, { type: 'walk', dep: '11:46', arr: '11:55', duration: 9, note: '博多口出站往東' }] },
                { title: '一蘭拉麵 總本店', local: { name: '一蘭 本社総本店', addr: '福岡県福岡市博多区中洲5-3-2' }, location: '中洲', category: 'food', time: '13:00', notes: '一蘭大樓 2 樓味集中座位', cost: 1320, link: 'https://tabelog.com/fukuoka/A4001/A400102/40000130/', lat: 33.5931, lng: 130.4045, linkedGuide: '一蘭', transports: [{ type: 'public', company: '福岡市地鐵', line: '機場線', direction: '姪濱', dep: '12:40', arr: '12:45', cost: 0, fare: 210, note: '博多 → 中洲川端', duration: 5, passId: 'pass_subway' }] },
                { title: '博多運河城', location: 'キャナルシティ博多', category: 'shop', time: '14:30', notes: '噴水秀每 30 分鐘一次', cost: 0, lat: 33.5896, lng: 130.4109, discounts: [{ name: '外國旅客優惠券', url: 'https://canalcity.co.jp/ch_t/' }], transports: [{ type: 'walk', dep: '14:15', arr: '14:28', duration: 13 }] },
                { title: '天神地下街', location: '天神地下街', category: 'shop', time: '16:30', notes: '冬季折扣季', cost: 5000, lat: 33.5900, lng: 130.4000, linkedGuide: '天神', transports: [{ type: 'public', company: '西鐵巴士', line: '100 円循環巴士', direction: '天神', dep: '16:00', arr: '16:15', cost: 150, duration: 15 }] },
                { title: '中洲屋台', location: '中洲屋台街', category: 'food', time: '19:00', notes: '冬天吃關東煮配熱燒酎', cost: 2500, lat: 33.5925, lng: 130.4050, linkedGuide: '屋台', transports: [{ type: 'walk', dep: '18:40', arr: '18:55', duration: 15 }] }
            ]
        },
        {
            dateStr: '1/5 (Tue)',
            events: [
                { title: '特急 由布院之森', location: '博多駅', category: 'transport', time: '09:17', notes: '全車指定席，車內有販賣部', cost: 0, lat: 33.5897, lng: 130.4207, transports: [{ type: 'express', company: 'JR九州', line: '特急 由布院之森 1 號', trainNumber: '1號', car: '3 號車', direction: '由布院', platform: '3', dep: '09:17', arr: '11:31', cost: 0, fare: 6130, note: '周遊券可搭，需先劃位', duration: 134, passId: 'pass_jr_kyushu', schedules: [{ dep: '07:47', arr: '10:28', note: '特急 Yufu 1 號（備案）' }, { dep: '10:11', arr: '12:24', note: '由布院之森 3 號' }] }] },
                { title: '金鱗湖', location: '金鱗湖', category: 'fun', time: '12:00', notes: '冬天湖面冒霧', cost: 0, lat: 33.2665, lng: 131.3690, linkedGuide: '由布院', transports: [{ type: 'walk', dep: '11:35', arr: '11:58', duration: 23, note: '沿湯之坪街道散步過去' }] },
                { title: '湯之坪街道午餐', location: '湯の坪街道', category: 'food', time: '12:45', notes: '豐後牛丼', cost: 2200, lat: 33.2655, lng: 131.3620 },
                { title: '日歸溫泉', location: '由布院', category: 'fun', time: '14:30', endTime: '16:00', notes: '露天風呂，自備小毛巾', cost: 1500, lat: 33.2630, lng: 131.3580 },
                { title: '特急 由布院之森（回程）', location: '由布院駅', category: 'transport', time: '16:30', cost: 0, lat: 33.2626, lng: 131.3560, transports: [{ type: 'express', company: 'JR九州', line: '特急 由布院之森 6 號', direction: '博多', dep: '16:30', arr: '18:43', cost: 0, fare: 6130, duration: 133, passId: 'pass_jr_kyushu' }] },
                { title: '晚餐：牛腸鍋', location: '博多', category: 'food', time: '19:30', notes: '前田屋，建議先訂位', booking: { status: 'todo', deadline: '2026-12-28', note: '前田屋官網兩週前開放訂位' }, cost: 3500, lat: 33.5902, lng: 130.4207, transports: [{ type: 'taxi', dep: '19:05', arr: '19:15', cost: 400, duration: 10, note: '冷就搭計程車，整台 ¥1,200 三人分攤' }] }
            ]
        },
        {
            dateStr: '1/6 (Wed)',
            events: [
                { title: '取車：博多站前租車', location: '博多駅', category: 'transport', time: '09:00', notes: '帶護照、台灣駕照、日文譯本。租車一日＋油錢 ¥12,800，三人分攤', cost: 4270, lat: 33.5897, lng: 130.4207 },
                { title: '櫻井二見浦夫婦岩', location: '桜井二見ヶ浦 夫婦岩', category: 'fun', time: '10:00', notes: '海中白色鳥居', cost: 0, lat: 33.6447, lng: 130.1997, linkedGuide: '糸島', transports: [{ type: 'drive', dep: '09:15', arr: '09:55', duration: 40, cost: 260, note: '都市高速 → 西九州道，過路費 ¥780 三人分攤' }] },
                { title: '牡蠣小屋', location: '岐志漁港 牡蠣小屋', category: 'food', time: '11:30', notes: '冬季限定，自己烤', cost: 3000, lat: 33.6050, lng: 130.1850, transports: [{ type: 'drive', dep: '11:00', arr: '11:20', duration: 20, cost: 0, note: '一般道路，不用過路費' }] },
                { title: '海景咖啡廳', location: '糸島', category: 'food', time: '14:00', notes: '看海發呆', cost: 1200, lat: 33.6320, lng: 130.1900, transports: [{ type: 'drive', dep: '13:40', arr: '13:55', duration: 15, cost: 0, note: '一般道路，不用過路費' }] },
                { title: 'LaLaport 福岡', location: 'ららぽーと福岡', category: 'shop', time: '16:30', notes: '實物大 ν 鋼彈，還車前逛', cost: 0, lat: 33.5654, lng: 130.4428, linkedGuide: 'LaLaport', discounts: [{ name: '外國人 5% OFF', url: 'https://mitsui-shopping-park.com/lalaport/fukuoka/tw/coupon/' }], transports: [{ type: 'drive', dep: '15:30', arr: '16:20', duration: 50, cost: 260, note: '西九州道 → 都市高速，過路費 ¥780 三人分攤' }] },
                { title: '還車', location: '博多駅', category: 'transport', time: '19:00', notes: '加滿油再還', cost: 0, lat: 33.5897, lng: 130.4207, transports: [{ type: 'drive', dep: '18:40', arr: '18:55', duration: 15, cost: 0, note: '一般道路，不用過路費' }] }
            ]
        },
        {
            dateStr: '1/7 (Thu)',
            events: [
                { title: '門司港懷舊區', location: '門司港レトロ', category: 'fun', time: '10:00', notes: '舊門司三井俱樂部、燒咖哩', cost: 0, lat: 33.9443, lng: 130.9575, linkedGuide: '門司港', transports: [{ type: 'express', company: 'JR九州', line: '特急 Sonic', direction: '小倉', dep: '08:30', arr: '09:12', cost: 0, fare: 2110, duration: 42, note: '自由席（周遊券不能搭博多－小倉的新幹線）', passId: 'pass_jr_kyushu' }, { type: 'public', company: 'JR九州', line: '鹿兒島本線', direction: '門司港', dep: '09:20', arr: '09:35', cost: 0, fare: 340, duration: 15, passId: 'pass_jr_kyushu' }] },
                { title: '燒咖哩午餐', location: '門司港 焼きカレー', category: 'food', time: '11:30', cost: 1500, lat: 33.9450, lng: 130.9600 },
                { title: '關門海峽渡輪 → 唐戶市場', location: '唐戸市場', category: 'food', time: '13:00', notes: '平日攤位較少', cost: 2000, lat: 33.9575, lng: 130.9416, linkedGuide: '唐戶', transports: [{ type: 'ferry', company: '關門汽船', line: '關門聯絡船', direction: '唐戶', dep: '12:40', arr: '12:45', cost: 400, duration: 5, schedules: [{ dep: '12:20', note: '前一班' }, { dep: '13:00', note: '後一班' }] }] },
                { title: '小倉城', location: '小倉城', category: 'fun', time: '15:30', notes: '天守閣展望', cost: 350, lat: 33.8845, lng: 130.8745, linkedGuide: '小倉城', ticketLink: 'https://www.kokura-castle.jp/', transports: [{ type: 'public', company: 'JR', line: '山陽本線', direction: '小倉', dep: '14:40', arr: '14:55', cost: 280, duration: 15, note: '下關 → 小倉' }, { type: 'walk', dep: '15:00', arr: '15:15', duration: 15 }] },
                { title: '旦過市場', location: '旦過市場', category: 'food', time: '17:00', notes: '大學丼', cost: 1000, lat: 33.8820, lng: 130.8780 },
                { title: '回程：小倉 → 博多', location: '小倉駅', category: 'transport', time: '18:30', cost: 0, lat: 33.8872, lng: 130.8817, transports: [{ type: 'express', company: 'JR九州', line: '特急 Sonic', direction: '博多', dep: '18:39', arr: '19:21', cost: 0, fare: 2110, duration: 42, passId: 'pass_jr_kyushu' }] }
            ]
        },
        {
            // 順序故意來回繞：示範「一鍵排順路」
            dateStr: '1/8 (Fri)',
            events: [
                { title: '櫛田神社', local: { name: '櫛田神社', addr: '福岡県福岡市博多区上川端町1-41' }, location: '博多', category: 'fun', time: '09:30', endTime: '10:15', notes: '博多的總鎮守，看飾山笠', cost: 0, lat: 33.5930, lng: 130.4105 },
                { title: '福岡市博物館', local: { name: '福岡市博物館', addr: '福岡県福岡市早良区百道浜3-1-1' }, location: '百道濱', category: 'fun', time: '11:00', endTime: '12:00', notes: '國寶金印', cost: 200, lat: 33.5898, lng: 130.3531, transports: [{ type: 'public', company: '福岡市地鐵', line: '機場線', direction: '姪濱', dep: '10:25', arr: '10:40', cost: 260, duration: 15, note: '祇園 → 西新，下車走 15 分鐘' }] },
                { title: '午餐：博多烏龍麵', location: '博多駅', category: 'food', time: '12:45', endTime: '13:30', notes: '牛蒡天婦羅烏龍麵', cost: 800, lat: 33.5905, lng: 130.4190 },
                { title: '大濠公園', location: '大濠公園', category: 'fun', time: '14:05', endTime: '15:00', notes: '沿著湖走一圈', cost: 0, lat: 33.5860, lng: 130.3763 },
                { title: '東長寺', local: { name: '東長寺', addr: '福岡県福岡市博多区御供所町2-4' }, location: '博多', category: 'fun', time: '15:30', endTime: '16:10', notes: '木造福岡大佛', cost: 0, lat: 33.5952, lng: 130.4141 },
                { title: '晚餐：水炊鍋', location: '中洲川端', category: 'food', time: '18:30', endTime: '20:00', notes: '雞湯鍋，最後加飯煮雜炊', cost: 4000, lat: 33.5940, lng: 130.4070 }
            ]
        },
        {
            dateStr: '1/9 (Sat)',
            events: [
                { title: '退房', location: 'Hotel Hakata', category: 'stay', time: '08:30', notes: '行李寄放櫃台', cost: 0, lat: 33.5902, lng: 130.4284 },
                { title: '太宰府天滿宮', location: '太宰府天満宮', category: 'fun', time: '10:00', notes: '摸御神牛、梅枝餅', cost: 150, lat: 33.5196, lng: 130.5338, linkedGuide: '太宰府', transports: [{ type: 'public', company: '西鐵', line: '天神大牟田線 → 太宰府線', direction: '太宰府', dep: '09:05', arr: '09:45', cost: 420, duration: 40, note: '西鐵福岡（天神）出發，二日市轉車' }] },
                { title: '星巴克 太宰府表參道店', location: 'スターバックスコーヒー 太宰府天満宮表参道店', category: 'food', time: '11:15', notes: '隈研吾設計', cost: 700, lat: 33.5185, lng: 130.5320 },
                { title: '取行李、最後採購', location: '博多駅', category: 'shop', time: '13:00', notes: '博多阪急地下美食街、明太子', cost: 6000, lat: 33.5897, lng: 130.4207, transports: [{ type: 'taxi', dep: '12:10', arr: '12:45', cost: 2170, duration: 35, note: '整台 ¥6,500 三人分攤，比電車方便' }] },
                { title: '搭機返台 (TPE)', location: 'Fukuoka Airport', category: 'flight', time: '15:00', endTime: '17:30', notes: 'IT721 FUK → TPE', cost: 21160, lat: 33.5859, lng: 130.4506, transports: [{ type: 'public', company: '福岡市地鐵', line: '機場線', direction: '福岡空港', dep: '14:30', arr: '14:36', cost: 260, duration: 6 }, { type: 'flight', flightNo: 'IT721', depAirport: 'FUK', arrAirport: 'TPE', dep: '16:10', arr: '17:30', duration: 140, cost: 20900 }] }
            ]
        }
    ]
}
