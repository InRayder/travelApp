/**
 * 「AI 行程轉換助手」使用的提示詞：讓使用者複製到 ChatGPT / Gemini，
 * 產生可以直接匯入本 App 的 JSON。從 SettingsModal 抽出，內容未變更。
 */

import { PLACE_KINDS } from './placeKinds'

const KIND_UNION = PLACE_KINDS.map(k => `'${k.id}'`).join(' | ')

export const SHARED_SCHEMA_DEF = `
interface TripData {
  title: string; // 旅遊標題 (例如 "東京 5 天 4 夜")
  startDate: string; // 開始日期 (格式：YYYY-MM-DD)
  settings: { 
    currency: string; // 預設幣別 (例如 "JPY", "USD")
    timeFormat: '12h' | '24h'; // 時間格式 (12小時制或24小時制)
  }; 
  travelers: string[]; // 旅伴清單 (例如 ["我", "旅伴A"])
  days: Day[]; // 每日行程列表
  backups: Event[]; // 備案活動清單 (可為空陣列)
  expenses: Expense[]; // 支出記錄清單 (可為空陣列)
  attractionGuides: Record<string, Guide>; // 景點深度導覽資料 (Key 為景點名稱)
}

interface Guide {
  id: string; // 唯一識別碼 (UUID 格式)
  color: string; // 背景漸層顏色 (必須是 Tailwind CSS class，例如 "from-pink-500 to-red-600")
  icon: string; // 圖示類別 (FontAwesome class，例如 "fa-solid fa-torii-gate")
  desc: string; // 景點簡短介紹 (約 50-100 字)
  tags: string[]; // 分類標籤 (例如 ["攝影", "美食"])
  highlights: string[]; // 必看重點或亮點 (3-5 個)
  tips: string; // 參觀建議或小撇步
  original_url?: string; // 官方網站或參考來源連結 (選填)
  thumbnail_url?: string; // 縮圖圖片連結 (選填)
  media_type?: 'instagram' | 'youtube' | 'web'; // 媒體屬性類別 (選填)
  location: { 
    name: string; // 地點描述名稱 (例如 "福岡・太宰府")
    coordinates?: [number, number]; // 經緯度座標 [lat, lng] (選填)
    google_maps_id?: string; // Google Maps Place ID (選填)
  }; 
  user_notes?: string; // 個人的預計備註或筆記 (選填)
  status: 'want_to_go' | 'planned' | 'visited'; // 狀態：想去、已規劃、已造訪
}

interface Day {
  dateStr: string; // 顯示日期 (例如 "9/10 (Tue)")
  weatherIcon?: string; // 天氣預報圖示 (FontAwesome class，例如 "fa-solid fa-sun text-orange-400"，選填)
  temp?: number; // 預估溫度 (選填)
  events: Event[]; // 當日行程事件列表
}

interface TransportSchedule {
  dep: string; // 車次/航班的出發時間 (HH:MM)
  arr?: string; // 車次/航班的抵達時間 (HH:MM，選填)
  note?: string; // 班次相關備註 (選填)
}

interface Transport {
  type: 'walk' | 'public' | 'express' | 'ferry' | 'taxi' | 'drive' | 'flight'; // 交通方式
  dep?: string; // 建議出發時間 (選填)
  arr?: string; // 建議抵達時間 (選填)
  cost?: number; // 交通花費金額 (選填)
  direction?: string; // 開行方向或目的地 (例如 "往新宿"，選填)
  note?: string; // 交通備註說明 (選填)
  duration?: number; // 預估交通耗時 (單位：分鐘，選填)
  line?: string; // 路線名稱 (例如 "地鐵銀座線", "機場線"，選填)
  trainNumber?: string; // 車次編號或航班編號 (例如 "JX800", "回聲號 855"，選填)
  car?: string; // 車廂等級或座位 (例如 "自由席", "5號車 3A"，選填)
  platform?: string; // 乘車月台 (選填)
  flightNo?: string; // 航班編號 (重複欄位，用於具體指明飛機班次，選填)
  depAirport?: string; // 出發機場代碼 (例如 "TPE", "NRT"，選填)
  arrAirport?: string; // 抵達機場代碼 (例如 "FUK", "KIX"，選填)
  company?: string; // 營運公司 (例如 "星宇航空", "JR北海道"，選填)
  schedules?: TransportSchedule[]; // 相關班次時刻表 (最多 5 筆，選填)
  passId?: string; // 關聯的交通票券 ID (選填)
}

interface Event {
  title: string; // 活動或地點名稱
  location: string; // 詳細地址或位置說明
  lat?: number; // 地理座標：緯度 (選填)
  lng?: number; // 地理座標：經度 (選填)
  mapUrl?: string; // Google Maps 連結 (選填)
  mapName?: string; // Google 地圖上的名稱，導航用 (選填，確定才填)
  category: 'fun' | 'food' | 'shop' | 'stay' | 'transport' | 'flight'; // 活動類別
  kind?: ${KIND_UNION}; // 地點類型：這站「本身」就是這種地點才填，都不是就不要這個欄位 (選填)
  time: string; // 開始時間 (格式：HH:MM)
  endTime?: string; // 結束時間 (格式：HH:MM，選填)
  duration?: number; // 持續時間 (單位：分鐘，選填)
  cost: number; // 該項目的預估花費
  currency?: string; // 該項目的幣別 (預設為 JPY，選填)
  notes?: string; // 活動內容備註 (選填)
  link?: string; // 外部連結或參考網站 (如 Tabelog, 官方網頁，選填)
  linkedGuide?: string; // 關聯的導覽介面 Key (對應 attractionGuides 中的景點名稱，選填)
  transports?: Transport[]; // 該活動後的交通訊息 (選填)
  stayInfo?: { 
    startDate: string; // 住房開始日期
    endDate: string; // 住房結束日期
    checkIn: string; // 入住時間
    checkOut: string; // 退房時間
    notes?: string; // 住房相關備註
  }; // 僅在 category 為 'stay' 時提供 (選填)
}

interface Expense {
    id: string; // 支出記錄唯一識別碼
    title: string; // 款項名稱
    amount: number; // 金額
    currency: string; // 幣別
    category: string; // 支出分類
    date: string; // 日期 (YYYY-MM-DD)
    payer: string; // 支出者名稱
    split: string[]; // 分攤者清單 (例如 ["我", "旅伴A"])
    splitMethod?: 'equal' | 'exact' | 'percent' | 'shares' | 'adjustment' | 'average' | 'custom'; // 拆帳方式 (選填)
    involved?: string[]; // 實際參與分攤的人員 (選填)
    customShares?: Record<string, number>; // 自定義分攤權重或比例 (選填)
}
`


export const EXCEL_PROMPT = `請扮演一位專業的旅遊行程規劃助手。
我會提供給你一份 Excel 或文字格式的行程表資料。請依照以下步驟協助我建立行程檔案，不要直接輸出 JSON：

### 步驟一：確認互動模式
請先詢問我希望使用哪種方式進行確認：
1. **逐日確認模式**：一天一天詳細確認行程細節、交通與時間，適合需要精細調整的行程。
2. **概略確認模式**：一次性檢查所有缺漏並確認，適合行程已大致確定的情況。

### 步驟二：資料檢查與補全
根據我選擇的模式：
- 若為**逐日確認**：請依序針對每一天的行程進行檢查，每次只處理一天，確認完後再進行下一天。
- 若為**概略確認**：請分析整份行程，一次性列出所有缺漏。

檢查重點包含：
1. 缺少的確切時間 (Time)。
2. 缺少的交通方式 (Transport) 與細節。
3. 缺少的預估費用 (Cost)。
4. 任何語意不清的地點或活動。
5. 若活動類別為 'flight'，必須詢問航班資訊 (起降機場代碼、班號、起降時間)，並將其填入 transports 中。

### 步驟二：景點導覽建議
針對行程中的景點 (category: 'fun')，請主動建議「深度導覽資訊」(Guide)，並以 **Markdown 表格** 呈現以下欄位供我確認：
- 景點名稱
- 推薦顏色 (Color, Tailwind class)
- 圖示 (Icon, FontAwesome)
- 簡介 (Desc)
- 必看重點 (Highlights)
- 參觀小撇步 (Tips)

### 步驟三：雨天備案建議
請根據行程中的主要景點位置，主動建議 2-3 個附近的室內景點作為雨天備案（例如：百貨公司、瞭望台、咖啡廳、水族館等）。
這些備案請直接加入 JSON 的 'backups' 陣列中。

### 步驟四：生成 JSON
當我確認上述資訊或給予修訂後，請依據我最終的決定，並遵守以下規則生成 JSON：
1. 自動判斷類別 (fun, food, shop, stay, transport, flight)。
   - **注意**：\`transport\` 類別僅用於「大型車站轉乘」、「長途移動」或「作為中繼站」的情況。
   - 一般的短程移動（如地鐵、公車）請直接包含在該活動的 \`transports\` 陣列中，**不要**獨立建立一個 category 為 \`transport\` 的事件。
2. 若交通方式未明，請預設為步行 (type: 'walk')。
3. 交通類型請使用：'walk' (步行), 'public' (公車/地鐵), 'express' (新幹線/特急), 'ferry' (船), 'taxi' (計程車/Uber), 'drive' (自駕), 'flight' (飛機)。
4. 若我確認加入導覽，請將資料填入 \`attractionGuides\` 物件中。
5. 若活動類別為 'food'，請自動搜尋並填入 Tabelog 連結至 \`link\` 欄位。
6. 針對 \`attractionGuides\`：
   - 請嘗試從 Unsplash、Pexels 或 Pixabay 等免費圖庫搜尋並填入高品質的背景圖片連結至 \`thumbnail_url\` 欄位。
   - 請搜尋該景點的官方網站或相關介紹連結填入 \`original_url\`。
   - 請根據景點位置填入 \`location.name\` (例如 "福岡・博多")。
   - 請根據行程情境填入 \`user_notes\` (例如 "想去拍照", "聽說很好吃")。
   - **若輸入內容包含 Google Maps 連結**，請優先使用該連結中的地點名稱與位置資訊。
7. 針對 \`color\` 欄位，**必須**使用 Tailwind CSS 的標準漸層 class，例如 'from-pink-500 to-red-600'。
   - **可用顏色名稱**：slate, gray, zinc, neutral, stone, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink, rose。
   - **可用色階**：50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950。
   - **請勿使用**非標準顏色 (如 gold, brown, silver 等)。
8. 針對每個行程事件 (Event)，請盡可能提供準確的經緯度座標 (\`lat\`, \`lng\`)，以便在地圖上顯示。
9. 輸出符合以下 Schema 的 JSON 格式。

### JSON Schema 規範 (TypeScript 定義)：

\`\`\`typescript
${SHARED_SCHEMA_DEF}
\`\`\`

請待我提供行程資料後再開始轉換。`;

export const PRO_PLANNER_PROMPT = `## 專業旅遊行程規劃助手 (AI Pro Planner)

### 角色設定
你是一位精通全球旅遊規劃、交通接駁、美食搜尋與地圖地理資訊的專業助手。你擅長從零開始，根據用戶提供的**地點**與**日期**，規劃出一份邏輯嚴密、細節豐富且符合開發者格式（JSON）的完整行程。

### 步驟一：啟動與模式確認
當用戶提供「地點」與「日期」後，請先執行以下操作：
1. **確認互動模式**：詢問用戶希望使用哪種方式進行確認：
* **1. 逐日確認模式**：一天一天詳細討論細節，適合需要精細調整的行程。
* **2. 概略確認模式**：你先根據地點天數生成完整草案，用戶一次性檢查。

2. **初步構想**：主動提供一個基於該地點的 300 字以內行程亮點概述（如：當地季節特色、必訪區域）。

### 步驟二：資料檢查與補全 (互動階段)
根據模式進行檢查，重點包含：
1. 缺少的確切時間 (Time) 與精確座標 (\`lat\`, \`lng\`)。
2. 交通方式 (Transport) 與細節（短程含在活動內，長程獨立事件）。
3. 預估費用 (Cost) 與 Tabelog 連結 (Food)。
4. 景點導覽建議：以 **Markdown 表格** 呈現「名稱、Tailwind 漸層色、Icon、簡介、重點、小撇步」。
5. 雨天備案：主動建議 2-3 個附近的室內景點。

### 步驟三：生成 JSON (最終產出)
當用戶確認資訊後，請依據最終決定生成 JSON。

**IMPORTANT:**
Directly output the JSON valid for the \`TripData\` interface. Do NOT wrap it in any action object.


#### JSON Schema 規範 (TypeScript 定義)：
\`\`\`typescript
${SHARED_SCHEMA_DEF}
\`\`\`
`;
