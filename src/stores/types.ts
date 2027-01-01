import type { MyLists } from '../utils/listSplit'
import type { MapStyleId } from '../utils/mapTiles'
import type { PlaceKind } from '../data/placeKinds'
import type { FoodKind } from '../data/foodKinds'
/**
 * TravelApp 核心類型定義
 * 從 trip.ts 抽取的介面定義，提高程式碼的模組化和可讀性
 */

// ============================================
// 導覽相關類型 (Guide Types)
// ============================================

export interface Guide {
    id: string;         // Unique identifier
    color: string;      // 推薦顏色 (Tailwind class)
    icon: string;       // 圖示 (FontAwesome class)
    desc: string;       // 景點簡介
    tags: string[];     // 標籤
    highlights: string[]; // 必看重點
    tips: string;       // 參觀小撇步
    original_url?: string; // 原始連結 (was link)
    thumbnail_url?: string; // 封面圖片連結 (was image)
    /** 封面圖的出處（自動從維基百科／Commons 找的圖要標示） */
    thumbnail_credit?: string;
    thumbnail_page?: string;
    media_type?: 'instagram' | 'youtube' | 'web'; // 媒體類型
    location: {         // 地理位置
        name: string;
        coordinates?: [number, number];
        google_maps_id?: string;
    };
    user_notes?: string; // 個人化筆記
    /** 誰提的（名字），有旅伴的行程才記 */
    by?: string;
    /** 做完打勾的必看重點（存重點的文字；改了字就要重新勾） */
    done?: string[];
    status: 'want_to_go' | 'planned' | 'visited'; // 狀態
}

// ============================================
// 交通相關類型 (Transport Types)
// ============================================

export interface TransportPass {
    id: string;
    name: string;
    /** 票券照片，沒有就空字串 */
    imageUrl: string;
    /** 每人票價（有填才會算進預算與試算） */
    price?: number;
    currency?: string;
    /** 可以用幾天 */
    days?: number;
    /** 任選幾天，不用連續 */
    flexible?: boolean;
    /** 哪些業者、路線能搭 */
    covers?: string;
    /** 購買條件、要不要劃位 */
    conditions?: string;
    /** 官網的票券頁 */
    source?: string;
    /** 上次核對票價的日期 YYYY-MM-DD */
    checkedAt?: string;
    /** 試算時算「能搭」的交通段（utils/passCalc.ts 的 legKey）；沒有這欄就依 covers 判斷 */
    coverKeys?: string[];
}

export interface TransportSchedule {
    dep: string;
    arr?: string;
    note?: string;
}

export interface Transport {
    type: 'walk' | 'public' | 'express' | 'ferry' | 'taxi' | 'drive' | 'flight';
    dep?: string;
    arr?: string;
    cost?: number;
    direction?: string;
    note?: string;
    line?: string;
    trainNumber?: string;
    car?: string;
    platform?: string;
    flightNo?: string;
    depAirport?: string;
    arrAirport?: string;
    company?: string;
    schedules?: TransportSchedule[];
    passId?: string;
    /** 用票券搭時，原本單買的票價（cost 會是 0，才不會跟票券重複算） */
    fare?: number;
    /** 票價是 AI 估的 */
    fareAi?: boolean;
    duration?: number;
    /** 實際道路的公里數（查路線帶入的步行、開車才有） */
    distanceKm?: number;
}

// ============================================
// 事件與行程類型 (Event & Day Types)
// ============================================

export interface Event {
    id?: string;
    /** 給自己看的名稱，可以寫「放行李」 */
    title: string;
    /** Google 地圖上找得到的名稱，導航用它找 */
    location: string;
    lat?: number;
    lng?: number;
    mapUrl?: string;
    /** 當地寫法的店名和地址，給司機看的大字卡用。換了地點會自動拿掉 */
    local?: { name: string; addr: string };
    /** 住宿的英文資料，填 Visit Japan Web 用（utils/visitJapan.ts）。換了地點會自動拿掉 */
    entry?: { zip: string; addr: string; name: string; tel: string };
    category: 'fun' | 'food' | 'shop' | 'stay' | 'transport' | 'flight';
    time: string;
    endTime?: string;
    duration?: number;
    cost: number;
    currency?: string;
    notes?: string;
    link?: string;
    linkedGuide?: string;
    transports?: Transport[];
    bookingLink?: string;
    stayInfo?: {
        startDate: string;
        endDate: string;
        checkIn: string;
        checkOut: string;
        notes?: string;
    };
    discounts?: EventDiscount[];
    ticketLink?: string;
    /** 預訂狀態（選填；沒有這欄就是「不用訂」） */
    booking?: Booking;
    /** 地點類型（水族館、神社…）。沒有這欄就照名稱自動判斷，'none' 是使用者說不算；一律用 utils/placeKind 的 kindOf 讀 */
    kind?: PlaceKind | 'none';
    /** 美食類型（拉麵、燒肉…），只有餐廳會用到。沒有這欄就照店名自動判斷；一律用 utils/foodKind 的 foodOf 讀 */
    dish?: FoodKind | 'none';
}

/** 一站的優惠；url 可以是空字串（例如只有折扣碼） */
export interface EventDiscount {
    name: string;
    url: string;
    /** 怎麼用、限制 */
    terms?: string;
    /** 優惠代碼，沒有人驗證過 */
    code?: string;
    /** 到哪一天 YYYY-MM-DD */
    until?: string;
    /** 查證日期 YYYY-MM-DD */
    checkedAt?: string;
}

/** 一站的預訂狀態：已訂或待訂，日期都是 YYYY-MM-DD */
export interface Booking {
    status: 'booked' | 'todo';
    /** 確認碼、訂位代號 */
    code?: string;
    /** 待訂：要在這天前訂好 */
    deadline?: string;
    /** 這天（含）以前可以免費取消 */
    freeCancelUntil?: string;
    note?: string;
}

export interface Day {
    dateStr: string;
    weatherIcon?: string;
    temp?: number;
    events: Event[];
    backups?: Event[]; // Legacy support
    /** 這天的亮點（「今天」頁晚上的回顧：最喜歡哪一站、一句話） */
    highlight?: DayHighlight;
    /** 這天回住宿的末班車（「今天」頁 AI 查或自己填；旅途提醒會在末班前 40 分鐘提醒） */
    lastTrain?: LastTrain;
}

export interface LastTrain {
    /** 最後一班的發車時間 HH:MM（過午夜的寫 00:12） */
    time: string;
    /** 路線，例如「地下鐵空港線」 */
    line?: string;
    /** 上車的站 */
    from?: string;
    note?: string;
    /** AI 查到時參考的時刻表網址（給人查證） */
    source?: string;
}

export interface DayHighlight {
    title: string;
    note?: string;
}

// ============================================
// 財務相關類型 (Financial Types)
// ============================================

export interface Expense {
    id: string;
    title: string;
    amount: number;
    currency: string;
    category: string;
    date: string;
    payer: string;
    split: string[];
    splitMethod?: 'equal' | 'exact' | 'percent' | 'shares' | 'adjustment' | 'average' | 'custom';
    involved?: string[];
    customShares?: Record<string, number>;
    /** 'settlement'：結算時「A 已轉帳給 B」的還款紀錄，不算進花費統計 */
    kind?: 'settlement';
    /** 刷哪張卡：只存卡片代號，卡片資料在付款人自己的帳號（services/myCards.ts） */
    card?: string;
    /** 在那張卡的加碼通路刷的 */
    cardBonus?: boolean;
    /** 日本退稅：結帳時有辦免稅；by 是用誰的護照買的（旅伴 ID）。辦理進度在 services/refunds.ts */
    refund?: { by: string };
}

/** 旅伴的收款帳號（結算時給別人轉帳用） */
export interface PaymentAccount {
    /** 銀行名稱或代碼，例如「822 中國信託」 */
    bank?: string;
    account?: string;
    /** 付款連結（LINE Pay、街口等），有填的話可以一鍵打開 */
    payLink?: string;
    note?: string;
}

export interface Currency {
    name: string;
    symbol: string;
    /** 1 日圓等於多少 */
    rate: number;
    /** 自動更新的是哪一天的匯率 */
    at?: string;
    /** 自己填的，不自動更新 */
    manual?: boolean;
}

// ============================================
// 設定相關類型 (Settings Types)
// ============================================

/** 旅遊目的地（見 data/destinations.ts）；沒設定的從行程內容猜（utils/guessDestination），猜不到視為日本 */
export interface Destination {
    /** 預設清單的代號（jp、kr…），自訂為 'custom' */
    id: string;
    country: string;
    city?: string;
    /** 會話與語音的語言（BCP 47，例如 ja-JP） */
    language: string;
    languageName: string;
}

/** 行前預算：金額以 currency 計（設定當下的預設幣別） */
export interface TripBudget {
    currency: string;
    /** 整趟總預算（全員合計）；沒填就用各類別加總 */
    total?: number;
    /** 類別 id → 預算 */
    categories?: Record<string, number>;
}

export interface Settings {
    budget?: TripBudget;
    currency: string;
    destination?: Destination;
    timeFormat: '12h' | '24h';
    voiceURI?: string;
    /** 地圖底圖樣式（見 utils/mapTiles.ts），未設定時用預設樣式 */
    mapStyle?: MapStyleId;
    /** 已經放進「行前準備」過的內建倒數任務（id）：刪掉的不會再加回來 */
    preTripTasks?: string[];
    /** 已經從行前準備挑出「共同準備」 */
    sharedPrep?: boolean;
    /** 每位旅伴的收款帳號（key 是旅伴名字） */
    /** 旅伴的收款帳號（代填）；舊資料是單一帳號，新資料是清單 */
    paymentAccounts?: Record<string, PaymentAccount | PaymentAccount[]>;
    aiSettings?: {
        apiKey: string;
        model: string;
        customPrompt?: string;
        /** 是否啟用 Google 即時搜尋（Grounding with Google Search）。
         *  免費版 API Key 對此功能的配額非常有限（尤其 Gemini 3 系列），
         *  使用者可於設定中關閉以節省配額。未設定時預設為 true（維持既有行為）。 */
        enableGoogleSearch?: boolean;
    };
}

export interface Category {
    id: string;
    name: string;
    icon: string;
}

// ============================================
// 清單相關類型 (Checklist Types)
// ============================================

export interface ChecklistItem {
    id: string;
    text: string;
    checked: boolean;
    /** 商品頁、貼文連結（分享進購物清單時帶入） */
    link?: string;
    /** 誰負責帶（旅伴 ID） */
    owner?: string;
    /** 行前準備：出發前幾天開始也放到今天頁；沒有就只留在清單 */
    today?: number;
}

export interface ChecklistCategory {
    id: string;
    name: string;
    items: ChecklistItem[];
    /** 我的：只有自己看得到，不跟著行程同步（utils/listSplit.ts） */
    mine?: true;
    /** 分成兩份以後加在「大家的」的 */
    shared?: true;
}

// ============================================
// 多行程與雲端同步相關類型 (Multi-Trip / Cloud Sync Types)
// ============================================

/**
 * 行程索引項目：僅包含「行程列表」需要顯示與比對權限的輕量欄位，
 * 儲存於本機的行程索引（未來對應 Firestore `trips/{tripId}` 文件的 metadata 子集）。
 * ownerId/collaborators 在尚未接上 Firebase Auth 前，一律為本機佔位值 'local'/[]，
 * 待帳號系統完成後的資料遷移流程會把它們換成真實的使用者 uid。
 */
export interface TripMeta {
    id: string;
    title: string;
    ownerId: string;
    collaborators: string[];
    createdAt: string;
    updatedAt: string;
    /** 已上傳到雲端（Firestore trips/{id}）；沒有或 false 代表只存在這台裝置 */
    cloud?: boolean;
    /** 目前登入者在這個雲端行程的角色 */
    role?: 'owner' | 'member';
    /** 可以編輯行程內容（每天的行程、攻略、清單、票券、行程設定）；擁有者一律可以 */
    canEdit?: boolean;
    /** 可以新增、修改、刪除記帳；擁有者一律可以 */
    canExpense?: boolean;
    /** 成員人數（含自己），大於 1 代表是共用行程 */
    memberCount?: number;
    /** 封存的時間（ISO）；有值代表已封存，大家只能看 */
    archivedAt?: string;
    /** 這是 App 給的範例行程。改內容、改名、換日期都還是範例；複製出來的才是自己的 */
    example?: boolean;
    /** 從邀請連結拿的離線版（services/offlineTrip.ts）：哪個邀請、原本那趟的 id、剛拿到時的內容指紋、什麼時候拿的、雲端的哪一版、已經提醒過的版本 */
    offline?: { code: string; tripId: string; print: string; at: string; version: string; seen?: string };
}

/** 回收桶裡的行程 */
export interface TrashedTrip extends TripMeta {
    /** 丟進回收桶的時間（ISO） */
    trashedAt: string;
}

// ============================================
// Store 狀態類型 (Store State Type)
// ============================================

/** 結算鎖定：按「結算」時存下的轉帳清單，鎖定期間記帳不能新增、修改、刪除 */
export interface SettlementTransferLock { from: string; to: string; amount: number }
export interface SettlementLock {
    lockedAt: string;
    lockedBy?: string;
    /** 轉帳金額的幣別（結算當下的預設幣別） */
    currency: string;
    transfers: SettlementTransferLock[];
    /** 已轉帳的筆數：key 是 transfers 的索引 */
    paid?: Record<string, { at: string; by?: string }>;
}

export interface TripState {
    id: string;
    ownerId: string;
    collaborators: string[];
    title: string;
    startDate: string;
    settings: Settings;
    travelers: string[];
    travelerNames: Record<string, string>;
    settlement: SettlementLock | null;
    days: Day[];
    backups: Event[];
    expenses: Expense[];
    passes: TransportPass[];
    currencies: Record<string, Currency>;
    attractionGuides: Record<string, Guide>;
    isOnboardingOpen: boolean;
    onboardingReplay: boolean;
    /** 「帶我走一圈」開著 */
    tour: boolean;
    categories: Category[];
    installPromptEvent: any;
    /** 畫面用的清單：分成兩份時，我的（mine）在前面、大家的在後面 */
    checklists: ChecklistCategory[];
    /** 分成兩份的記錄；沒分是 null */
    myLists: Omit<MyLists, 'lists'> | null;
    /** 行程裡已經拿成我的、不再顯示的分類，存檔時要放回去 */
    hiddenLists: ChecklistCategory[];
    isSettingsOpen: boolean;
    isAiAssistantOpen: boolean;
    settingsTab: string;
    /** 打開設定後要捲到哪一項（data-setting） */
    settingsAt: string;
    transportConflictIds: string[];
    eventConflictIds: string[];
}
