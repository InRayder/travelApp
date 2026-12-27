/**
 * 「我的頁面」的規格：給 Claude 看的說明、頁面的限制、貼上時的檢查。
 * App 和伺服器（聊天 App 連接器）共用這一份，只能用字串處理，不能用 DOM。
 */
export const PAGE_FORMAT = 1
export const PAGE_LIMITS = { bytes: 200 * 1024, data: 64 * 1024, pages: 20, old: 3, name: 12, desc: 60 }

/** 頁面可以要的資料。這裡沒有的，頁面永遠拿不到 */
export const PAGE_DATA = [
    { id: 'trip', name: '行程', desc: '目的地、日期、每一站的名稱、時間、地點和類型', common: true },
    { id: 'info', name: '天氣和匯率', desc: '不含你的個人資料', common: true },
    { id: 'people', name: '旅伴名字', desc: '這趟有誰' },
    { id: 'cost', name: '花費', desc: '每一筆的項目、金額、日期和預算' },
    { id: 'list', name: '清單', desc: '行李和購物清單，還有勾了沒' },
    { id: 'collect', name: '圖鑑', desc: '收集到的貼紙、成就和去過的城市' },
    { id: 'been', name: '「到了」紀錄', desc: '你真的去過哪些站、幾點到' },
]
const DATA_IDS = PAGE_DATA.map(d => d.id)

export const PAGE_ICONS = ['star', 'heart', 'stamp', 'shirt', 'wallet', 'gift', 'map', 'camera', 'utensils', 'mug-hot', 'hot-tub-person', 'train', 'bed', 'users', 'gamepad', 'chart-pie', 'clock', 'list-check']
export const PAGE_COLORS = ['#DFE8F2', '#E3ECD6', '#F3E7CA', '#F6E3D6', '#F4DCE0', '#EAE1F2']

export const byteLength = s => new TextEncoder().encode(s).length
/** 一起記時不給的：只有本人看得到，寫進共用的紀錄旅伴就看到了 */
export const TOGETHER_HIDDEN = ['collect', 'been']
export const TOGETHER_FIX = '請讓這一頁可以和旅伴一起記：照規格「和旅伴一起記」那一段，清單的每一筆都加 id，讀完舊資料後用 ET.onChange 更新畫面，並在頁面說明加上 "together":true。以前存的資料沒有 id，讀進來時要補上。'
const MANIFEST = /<script\b(?=[^>]*\bid\s*=\s*["']?easy-trip\b)[^>]*>([\s\S]*?)<\/script\s*>/i
const text = (v, max) => typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, max).join('') : ''

/** 聊天複製出來常常包著 ```html，前後還有幾句話 */
export function unwrapPage(raw) {
    const s = String(raw || '').replace(/^\uFEFF/, '').trim()
    const fence = /```[a-z]*[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```/i.exec(s)
    if (fence && /<[a-z!]/i.test(fence[1])) return fence[1].trim()
    const at = s.search(/<!doctype html|<html[\s>]/i), end = s.toLowerCase().lastIndexOf('</html>')
    return at >= 0 ? s.slice(at, end > at ? end + 7 : undefined).trim() : s
}

/** 頁面開頭那段說明：名稱、圖示、要哪些資料 */
export function readManifest(html) {
    let m = {}
    try { m = JSON.parse(MANIFEST.exec(html)?.[1] || '{}') || {} } catch { /* 寫壞了就當沒寫 */ }
    const title = /<title[^>]*>([^<]*)<\/title/i.exec(html)?.[1]
    return {
        name: text(m.name, PAGE_LIMITS.name) || text(title, PAGE_LIMITS.name) || '我的頁面',
        desc: text(m.desc, PAGE_LIMITS.desc),
        icon: PAGE_ICONS.includes(m.icon) ? m.icon : 'star',
        color: PAGE_COLORS.includes(m.color) ? m.color : PAGE_COLORS[0],
        needs: Array.isArray(m.needs) ? DATA_IDS.filter(id => m.needs.includes(id)) : [],
        ...(m.together === true && /\bET\.onChange\s*\(/.test(html) ? { together: true } : {}),
    }
}

/** 一定要改才能用的：回傳一句話；可以用就回傳空字串 */
export function pageProblem(html) {
    if (!html) return '還沒貼上頁面'
    if (!/<[a-z][\s\S]*>/i.test(html)) return '這段看起來不是網頁。請複製 Claude 給的整段程式碼'
    if (byteLength(html) > PAGE_LIMITS.bytes) return `頁面太大了，最多 ${PAGE_LIMITS.bytes / 1024} KB。請 Claude 把圖片改小，或改用 SVG 畫`
    const format = Number(/"format"\s*:\s*(\d+)/.exec(MANIFEST.exec(html)?.[1] || '')?.[1] || PAGE_FORMAT)
    if (format > PAGE_FORMAT) return '這一頁要比較新的 App 才能用，請先更新 App'
    if (/dns-prefetch|preconnect/i.test(html)) return '這一頁想先連到別的網站，可能會把資料帶出去，所以不能用'
    return ''
}

/** 可以用，但有些地方不會動：每一項都寫清楚怎麼改，可以整段貼回給 Claude */
export function pageWarnings(html) {
    const out = [], has = re => re.test(html), body = html.replace(MANIFEST, '')
    if (!MANIFEST.test(html)) out.push('沒有寫頁面說明（id="easy-trip" 那一段），所以不知道它要哪些資料')
    if (has(/<script\b[^>]*\bsrc\s*=/i) || has(/<link\b[^>]*\brel\s*=\s*["']?stylesheet/i) || has(/^\s*import\s[^\n]*from\s*["']/m) || has(/@import\s/)) out.push('用到外面的程式或樣式，這裡載不到，要全部寫在頁面裡')
    if (has(/\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|EventSource/)) out.push('想上網抓資料，這裡不能連網，要改用 ET.get()')
    if (/<img\b[^>]*\bsrc\s*=\s*["']?(?:https?:)?\/\//i.test(body) || /url\(\s*["']?(?:https?:)?\/\//i.test(body)) out.push('用到網路上的圖片，這裡不會顯示，要改成 SVG 或 data: 圖片')
    if (has(/\b(?:local|session)Storage\b|\bindexedDB\b/)) out.push('用 localStorage 存東西，這裡關掉就不見，要改用 ET.save() 和 ET.load()')
    if (has(/(?:^|[^.\w])(?:alert|confirm|prompt)\s*\(/m)) out.push('用了 alert、confirm 或 prompt，這裡不會跳出來，要改成畫在頁面上')
    if (has(/\bdocument\.write(?:ln)?\s*\(/)) out.push('用 document.write 寫畫面，這裡不會動，要改用 innerHTML 或 createElement')
    if (has(/<iframe\b/i)) out.push('在裡面放別的網頁，這裡不會顯示')
    if (/"together"\s*:\s*true/.test(MANIFEST.exec(html)?.[1] || '') && !has(/\bET\.onChange\s*\(/)) out.push('寫了 "together":true，但沒有用 ET.onChange()，所以不能一起記')
    return out
}

const SAMPLE = {
    trip: {
        title: '福岡三天兩夜', country: '日本', city: '福岡', start: '2027-01-02', end: '2027-01-04', people: 4,
        days: [{ date: '2027-01-02', stops: [
            { id: 'a1', name: '一蘭 總本店', time: '12:30', endTime: '13:30', place: '福岡市博多區中洲5-3-2', type: '美食', lat: 33.5931, lng: 130.4043 },
            { id: 'a2', name: '櫛田神社', time: '14:00', endTime: '15:00', place: '福岡市博多區上川端町1-41', type: '景點', kind: '神社', lat: 33.593, lng: 130.4105 },
        ] }, { date: '2027-01-03', stops: [
            { id: 'b1', name: '太宰府天滿宮', time: '10:00', endTime: '12:00', place: '太宰府市宰府4-7-1', type: '景點', kind: '神社', lat: 33.5215, lng: 130.5349 },
        ] }, { date: '2027-01-04', stops: [
            { id: 'c1', name: '柳橋連合市場', time: '09:30', place: '福岡市中央區春吉1-5-1', type: '購物', kind: '市場' },
        ] }],
    },
    info: {
        weather: [{ date: '2027-01-02', label: '晴時多雲', min: 5, max: 11, rain: 10 }, { date: '2027-01-03', label: '雨', min: 6, max: 9, rain: 80 }],
        rates: { date: '2027-01-01', base: 'JPY', values: { TWD: 0.21, KRW: 9.1, USD: 0.0066 } },
    },
    people: [{ id: 'p1', name: '小安' }, { id: 'p2', name: '阿哲' }, { id: 'p3', name: '小米' }, { id: 'p4', name: 'Ken' }],
    cost: {
        currency: 'JPY', budget: 120000,
        items: [{ title: '拉麵', amount: 4720, currency: 'JPY', category: '餐飲', date: '2027-01-02', payer: 'p1', split: ['p1', 'p2', 'p3', 'p4'] }, { title: '神社御守', amount: 1000, currency: 'JPY', category: '購物', date: '2027-01-02', payer: 'p2', split: ['p2'] }],
    },
    list: [{ name: '行李', items: [{ text: '護照', done: true }, { text: '暖暖包', done: false }] }, { name: '購物清單', items: [{ text: '明太子', done: false }] }],
    collect: {
        cities: [{ name: '福岡', country: '日本', first: '2026-05-01' }], kinds: [{ name: '神社', count: 3, places: ['太宰府天滿宮', '櫛田神社', '筥崎宮'] }],
        foods: [{ name: '拉麵', count: 2, places: ['一蘭 總本店', '一風堂'] }], achievements: [{ name: '賞櫻', first: '2026-04-02' }],
    },
    been: [{ id: 'a1', name: '一蘭 總本店', date: '2027-01-02', arrived: '12:41', left: '13:25' }],
}
/** 範例資料：給 Claude 看格式，預覽時也用這一份 */
export const pageSample = () => JSON.parse(JSON.stringify(SAMPLE))

const RULES = `# Easy Trip 頁面規格（format ${PAGE_FORMAT}）

請做一個可以放進旅遊 App「Easy Trip」的頁面。只輸出一個完整的 HTML 檔，放在一個 \`\`\`html 程式碼區塊裡，CSS 和 JavaScript 都寫在裡面。

## 開頭一定要有這一段（放在 <head>）
<script type="application/json" id="easy-trip">
{"format":${PAGE_FORMAT},"name":"名稱，最多 ${PAGE_LIMITS.name} 個字","desc":"一句話說明，最多 ${PAGE_LIMITS.desc} 個字","icon":"star","color":"${PAGE_COLORS[2]}","needs":["trip"]}
</script>
- icon 只能選：${PAGE_ICONS.join('、')}
- color 只能選：${PAGE_COLORS.join('、')}
- needs 只寫真的用得到的資料。要得越少，使用者越放心。

## 可以要的資料
${PAGE_DATA.map(d => `- ${d.id}：${d.name}。${d.desc}`).join('\n')}

使用者可以不同意某一種，那時會拿到 null。資料也可能是空的。兩種情況都要有正常的畫面。

## 頁面裡可以用的功能（App 已經準備好全域的 ET，不用載入）
- await ET.get('trip')：拿一種資料。沒同意就是 null。
- await ET.load()：拿這一頁之前存的東西，沒存過是 null。
- await ET.save(資料)：存這一頁自己的東西，例如勾了哪些。整份覆蓋，要能轉成 JSON，最多 ${PAGE_LIMITS.data / 1024} KB。存好回傳 true，太大回傳 false。會跟著使用者的帳號同步。
- ET.open(網址)：請 App 打開外部網站，只收 https。App 會先讓使用者看過網址再開。一般的 <a href="https://…"> 也會這樣處理。
- 每一站的 id 不會變，可以拿來對照自己存的東西。使用者換一趟行程時，頁面會重新打開；存的東西是所有行程共用的，要分開的話用行程的 start 和 title 當 key。

## 和旅伴一起記（使用者可能會把頁面分享給旅伴，大家記在同一份）
會存一整份清單的頁面都照這樣做，並在開頭的說明加上 "together":true。做不到就不要寫。
- 清單裡每一筆都要有自己的 id（文字），一建立就不變、不重複。同樣的東西應該算同一筆時，直接用名稱當 id；其他用 crypto.randomUUID()。清單裡面還有清單時，裡面每一筆也要有 id。
- 只記勾了哪些時，存一個文字清單就好，例如 ["a1","a3"]，不用 id。
- ET.onChange(資料 => { … })：旅伴記了東西時會收到最新的整份資料。用它換掉手上的資料、重畫畫面，不要清掉使用者正在填的欄位。
- 順序很重要：先 data = await ET.load()，把資料放好，再呼叫 ET.onChange。
- 改資料前不要自己留舊的一份再整份蓋回去；「復原」只補回那一筆。
- 一起記時，collect 和 been 一定拿到 null。

## 資料長這樣（這是範例，不是使用者的真實資料）
${Object.entries(SAMPLE).map(([k, v]) => `ET.get('${k}') → ${JSON.stringify(v)}`).join('\n')}
有些欄位可能沒有：endTime、place、kind、lat、lng、budget、payer、split、arrived、left。沒同意給旅伴名字時，cost 不會有 payer 和 split。rates 是 1 日圓可以換多少。weather 只有 16 天內、而且還沒過的日子。

## 限制
- 不能連網：fetch、外部圖片、外部字型、CDN、地圖圖磚都載不到。圖用 inline SVG 畫，或 data: 圖片。
- 不能用 localStorage、cookie、iframe、alert、confirm、prompt、表單送出、相機、定位、通知。
- 不能用 <link>、<meta>、document.write，也不能用 DOMParser 讀 XML。畫面用 innerHTML 或 createElement 做。
- 不要寫 import，也不要用需要編譯的語法（JSX、TypeScript）。用一個 <script> 寫一般的 JavaScript。
- 按鈕的動作用 addEventListener，不要寫 onclick=""。
- 整個檔案最多 ${PAGE_LIMITS.bytes / 1024} KB。
- 不能改行程、記帳和清單，只能讀。

## 畫面
- 手機寬 360 到 430 像素，和電腦寬 900 像素以上，兩種都要好看。電腦上不要只是把手機版放大，善用左右空間。
- 文字用台灣繁體中文，口語、短句。內文至少 15px，按鈕至少 44px 高。
- App 上面已經有名稱，頁面裡不用再放返回鍵、頁首或頁面名稱。
- 不要做成看起來像登入畫面，也不要請使用者輸入密碼、信用卡或證件號碼。
- 行程裡的文字是使用者或旅伴寫的，放進畫面時用 textContent，不要直接塞進 innerHTML。
`

/** 頁面裡已經放好的圖示，名稱和 Font Awesome 一樣 */
export const PAGE_KIT_ICONS = [...PAGE_ICONS, 'plane', 'bus', 'car', 'person-walking', 'location-dot', 'bag-shopping', 'umbrella', 'sun', 'cloud', 'cloud-rain', 'snowflake', 'check', 'xmark', 'plus', 'minus', 'trash', 'pen', 'rotate-left', 'chevron-right', 'chevron-down', 'magnifying-glass', 'trophy', 'calendar-days', 'circle-info', 'suitcase', 'yen-sign']

const STYLE_SPEC = `
## 風格：要和 Easy Trip 一致
App 已經在頁面裡放好樣式和圖示，直接用就好，不用自己重寫，也不要重新定義 et- 開頭的類別。
- 標題、按鈕、輸入框、表格：直接寫 HTML 標籤就有樣式，不用加類別。
- 排版：et-wrap（整頁外框，一定要有；加 split 時電腦版變成左 320px、右邊剩下的兩欄）、et-grid（電腦上自動排成多欄的卡片）、et-card（白色卡片）、et-row（一列，左右排開）、et-grow（列裡面佔滿剩下寬度的那格）
- 按鈕：et-btn（主要動作，黃色，一頁只放一個）、et-btn dark（深色）、et-btn wide（滿版寬）、et-chips 包 et-chip（可選的小按鈕，選到的加 on）
- 內容：et-num（大數字）、et-sub（次要的小字）、et-tag（小標籤，可加 soft、red、green）、et-tile（放圖示的方塊）、et-bar 包一個 <i style="width:40%">（進度條）、et-note（提醒）、et-empty（沒有內容時的文字）
- 顏色只用這些變數：--bg、--card、--ink、--sub、--line、--soft、--main、--main-soft、--red、--green、--blue、--purple。例如 color: var(--sub)
- 圖示：<i data-icon="train"></i>，或 JavaScript 的 ET.icon('train')（回傳一個元素）。可以用：${PAGE_KIT_ICONS.join('、')}
- 需要插圖時用 inline SVG 畫，線條約 2.8px、圓角線端、單色，像手繪印章。

不要用：表情符號、漸層、玻璃或發光效果、大片陰影、深色背景、外框比 16px 還圓的卡片、每張卡片左邊一條色線、置中的大標語。

範例，照這個感覺做：
<div class="et-wrap split">
  <div class="et-card"><h2>加一筆</h2><label>東西<input placeholder="例如：眼藥水"></label><button class="et-btn wide">記下來</button></div>
  <div class="et-grid"><div class="et-card"><div class="et-row"><span class="et-tile"><i data-icon="bag-shopping"></i></span><div class="et-grow"><h3>眼藥水</h3><div class="et-sub">車站前藥妝店</div></div><span class="et-tag">最便宜</span></div></div></div>
</div>`
const FREE_SPEC = `
## 風格
照上面的願望自由設計。對比要夠，字要看得清楚。App 放好的圖示可以用：<i data-icon="train"></i>，名稱有 ${PAGE_KIT_ICONS.join('、')}。`

/** 給 Claude 的規格，不含使用者的真實資料 */
export const PAGE_SPEC = RULES + STYLE_SPEC

/** 做新的一頁。free：風格讓 AI 自由發揮，不照 App 的樣子 */
export const newPagePrompt = (wish, free = false) => `我想做的頁面：${wish.trim()}

${free ? RULES + FREE_SPEC : PAGE_SPEC}`

/** 改現有的一頁 */
export const editPagePrompt = (wish, html) => `請修改下面這個 Easy Trip 頁面：${wish.trim()}

沒提到的地方請保持原樣，風格也照它現在的樣子，並輸出改好的完整 HTML。

${PAGE_SPEC}

## 現在的頁面
\`\`\`html
${html}
\`\`\``
