import type { MapStyleId } from '../utils/mapTiles'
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
    media_type?: 'instagram' | 'youtube' | 'web'; // 媒體類型
    location: {         // 地理位置
        name: string;
        coordinates?: [number, number];
        google_maps_id?: string;
    };
    user_notes?: string; // 個人化筆記
    status: 'want_to_go' | 'planned' | 'visited'; // 狀態
}

// ============================================
// 交通相關類型 (Transport Types)
// ============================================

export interface TransportPass {
    id: string;
    name: string;
    imageUrl: string;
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
    duration?: number;
}

// ============================================
// 事件與行程類型 (Event & Day Types)
// ============================================

export interface Event {
    id?: string;
    title: string;
    location: string;
    lat?: number;
    lng?: number;
    mapUrl?: string;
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
    discounts?: { name: string; url: string }[];
    ticketLink?: string;
}

export interface Day {
    dateStr: string;
    weatherIcon?: string;
    temp?: number;
    events: Event[];
    backups?: Event[]; // Legacy support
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
}

export interface Currency {
    name: string;
    symbol: string;
    rate: number;
}

// ============================================
// 設定相關類型 (Settings Types)
// ============================================

export interface Settings {
    currency: string;
    timeFormat: '12h' | '24h';
    voiceURI?: string;
    /** 地圖底圖樣式（見 utils/mapTiles.ts），未設定時用預設樣式 */
    mapStyle?: MapStyleId;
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
}

export interface ChecklistCategory {
    id: string;
    name: string;
    items: ChecklistItem[];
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
}

// ============================================
// Vlog Studio 類型 (Vlog Types)
// ============================================

export type VlogStyle = 'cinematic' | 'cozy' | 'reels' | 'food' | 'couple' | 'family';
export type VlogRatio = '9:16' | '16:9';
export type VlogLength = '60s' | '3m' | '8m';
export type VlogGear = 'phone' | 'cam360' | 'action' | 'camera';
export type VlogArc = 'hook' | 'setup' | 'peak' | 'ending';
export type VlogShotType = 'WIDE' | 'MED' | 'CU' | 'BROLL' | 'AROLL' | 'SOUND';
export type VlogShotSize = 'ELS' | 'LS' | 'MS' | 'CU' | 'ECU' | '-';
export type VlogAngle = 'eye' | 'low' | 'high' | 'ground' | '-';
export type VlogMove = 'static' | 'pan' | 'tilt' | 'dolly' | 'orbit' | 'whip' | 'pov';
export type VlogMotive = 'reveal' | 'parallax' | 'follow' | 'calm' | 'detail' | 'transition' | 'sound' | 'moment';
export type VlogShotStatus = 'todo' | 'done' | 'retake' | 'skipped';
/** 整部片的主感覺：決定音樂、色調、節奏與鏡頭比例 */
export type VlogFeel = 'yearn' | 'calm' | 'joy' | 'warm' | 'yum' | 'thrill';
export type VlogWho = 'me' | 'pair' | 'family' | 'friends' | 'scenery';
/** 每一段（場景）的小感覺，組成情緒曲線 */
export type VlogMood = '期待' | '好奇' | '驚嘆' | '開心' | '滿足' | '寧靜' | '感動' | '興奮' | '放鬆' | '不捨';
export type VlogSource = 'itinerary' | 'guides' | 'manual' | 'quick' | 'derive';

export interface VlogShot {
    id: string;
    type: VlogShotType;
    size: VlogShotSize;
    angle: VlogAngle;
    device: VlogGear;
    lens: string;
    move: VlogMove;
    motive: VlogMotive;
    sec: number;
    /** 1 = 可捨棄、3 = 必拍 */
    priority: 1 | 2 | 3;
    desc: string;
    /** 沒有指定器材時的替代拍法 */
    alt?: string;
    layers: { fg: string; mg: string; bg: string };
    geom: string;
    why: string;
    moment?: string;
    status: VlogShotStatus;
    keep: boolean;
    /** 使用者手動改過，AI「換一組」時不會覆蓋 */
    edited?: boolean;
    note?: string;
    thumbId?: string;
    doneAt?: string;
}

export interface VlogScene {
    id: string;
    /** 對應行程事件 id（隨拍或手動輸入時可能沒有） */
    eventId?: string;
    title: string;
    time: string;
    dayIndex: number;
    category: Event['category'];
    lat?: number;
    lng?: number;
    mood: VlogMood;
    /** 情緒高低 1–5 */
    level: number;
    light: string;
    golden?: boolean;
    ask?: { feel: string; tell: string; reveal: string };
    shots: VlogShot[];
    /** AI 生成失敗、改用模板時標記 */
    fallback?: boolean;
}

export interface VlogChapter {
    id: string;
    dayIndex: number;
    title: string;
    arc: VlogArc;
    scenes: VlogScene[];
}

export interface VlogNote {
    id: string;
    tag: string;
    text: string;
    thumbId?: string;
    time: string;
    place?: string;
    lat?: number;
    lng?: number;
    createdAt: string;
}

export interface VlogStory {
    feel: VlogFeel;
    who: VlogWho;
    /** 最期待的那一刻（行程事件 id / 攻略 id / 手動 id），成為高潮 */
    peakId?: string;
    /** 每段的小感覺（key = 來源項目 id） */
    moods: Record<string, VlogMood>;
    /** 使用者手動改過的段落感覺，重新建議時不覆蓋 */
    moodsEdited?: Record<string, VlogMood>;
}

export interface VlogProject {
    id: string;
    name: string;
    style: VlogStyle;
    ratio: VlogRatio;
    length: VlogLength;
    mode: 'plan' | 'quick';
    gen: 'ai' | 'template';
    source: VlogSource;
    parentId?: string;
    story?: VlogStory;
    chapters: VlogChapter[];
    notes: VlogNote[];
    ruleOfSix: Record<number, boolean>;
    createdAt: string;
    updatedAt: string;
}

// ============================================
// Store 狀態類型 (Store State Type)
// ============================================

export interface TripState {
    id: string;
    ownerId: string;
    collaborators: string[];
    title: string;
    startDate: string;
    settings: Settings;
    travelers: string[];
    days: Day[];
    backups: Event[];
    expenses: Expense[];
    passes: TransportPass[];
    currencies: Record<string, Currency>;
    attractionGuides: Record<string, Guide>;
    isOnboardingOpen: boolean;
    categories: Category[];
    headerCollapsed: boolean;
    installPromptEvent: any;
    checklists: ChecklistCategory[];
    isSettingsOpen: boolean;
    isAiAssistantOpen: boolean;
    settingsTab: string;
    transportConflictIds: string[];
    eventConflictIds: string[];
}
