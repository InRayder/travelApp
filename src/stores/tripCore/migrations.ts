/**
 * 行程資料的載入、遷移與匯入清理。
 * 全部是純函式（不碰 store、不碰 localStorage），方便單獨測試。
 */
import { DEFAULT_AI_MODEL } from '../../services/aiModels'
import { DEFAULT_GUIDES } from '../../data/defaultGuides'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import type { SettlementLock } from '../types'
import type { ChecklistCategory, Currency, Day, Event, Expense, Guide, Settings, TransportPass } from '../types'
import { createDefaultChecklists } from './defaults'
import { formatDayDateStr, sortEventsByTime } from './dates'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** 從 localStorage 讀回並遷移後，可以直接寫回 store 的欄位 */
export interface LoadedTripData {
    ownerId: string
    collaborators: string[]
    title: string
    startDate: string
    settings: Settings
    travelers: string[]
    travelerNames?: Record<string, string>
    settlement?: SettlementLock | null
    days: Day[]
    backups: Event[]
    expenses: Expense[]
    passes: TransportPass[]
    attractionGuides: Record<string, Guide>
    checklists: ChecklistCategory[]
    /** 存檔沒有幣別資料時為 undefined，代表沿用 store 目前的幣別 */
    currencies?: Record<string, Currency>
}

/** 舊版 flightInfo 欄位轉成 transports 中的一筆 flight 交通（就地修改） */
export function migrateFlightInfo(event: Event): void {
    const legacy = event as any
    if (event.category !== 'flight' || !legacy.flightInfo) return
    const fInfo = legacy.flightInfo
    if (!event.transports) event.transports = []
    event.transports.push({
        type: 'flight',
        flightNo: fInfo.flightNo,
        depAirport: fInfo.dep,
        arrAirport: fInfo.arr,
        dep: fInfo.depTime,
        arr: fInfo.arrTime,
        cost: 0 // 航班費用通常記在行程本身
    })
    delete legacy.flightInfo
}

/** 舊版單一 transport 欄位轉成 transports 陣列（就地修改） */
export function migrateSingleTransport(event: Event): void {
    const legacy = event as any
    if (legacy.transport && !event.transports) {
        event.transports = [legacy.transport]
        delete legacy.transport
    }
}

/** 補上畫面一定會讀的欄位。匯入的檔案少了時間或地點，排序就會出錯，整頁空白（就地修改） */
function fillEvent(event: Event): void {
    if (typeof event.time !== 'string') event.time = ''
    if (typeof event.location !== 'string') event.location = ''
    if (typeof event.title !== 'string') event.title = ''
    if (!event.category) event.category = 'fun'
}

/** 行程事件的完整遷移：補幣別、補 id、交通欄位升級（就地修改） */
export function migrateEvent(event: Event, defaultCurrency: string): void {
    fillEvent(event)
    if (!event.currency) event.currency = defaultCurrency
    if (!event.id) event.id = crypto.randomUUID()
    migrateSingleTransport(event)
    migrateFlightInfo(event)
}

/** 導覽資料欄位改名與補齊預設值（就地修改） */
export function migrateGuide(guide: any): void {
    if (guide.link && !guide.original_url) {
        guide.original_url = guide.link
        delete guide.link
    }
    if (guide.image && !guide.thumbnail_url) {
        guide.thumbnail_url = guide.image
        delete guide.image
    }
    if (!guide.id) guide.id = crypto.randomUUID()
    if (!guide.media_type) guide.media_type = 'web'
    if (!guide.location) guide.location = { name: '' }
    if (!guide.user_notes) guide.user_notes = ''
    if (!guide.status) guide.status = 'want_to_go'
}

function normalizeSettings(saved: Partial<Settings> | undefined): Settings {
    const settings = (saved || { currency: 'JPY', timeFormat: '24h' }) as Settings
    if (!settings.currency) settings.currency = 'JPY'
    if (!settings.timeFormat) settings.timeFormat = '24h'
    if (settings.voiceURI === undefined) settings.voiceURI = ''
    if (!settings.aiSettings) settings.aiSettings = { apiKey: '', model: DEFAULT_AI_MODEL }
    return settings
}

/**
 * 把 localStorage 讀出的原始行程物件遷移成目前的資料結構。
 * 會直接修改並沿用傳入物件內的陣列與物件。
 */
export function normalizeSavedTrip(parsed: any): LoadedTripData {
    const settings = normalizeSettings(parsed.settings)
    const days: Day[] = parsed.days || clone(EXAMPLE_TRIP.days || [])
    const expenses: Expense[] = parsed.expenses || clone(EXAMPLE_TRIP.expenses || [])
    const attractionGuides: Record<string, Guide> = parsed.attractionGuides || clone(DEFAULT_GUIDES)

    days.forEach((day, i) => {
        if (!Array.isArray(day.events)) day.events = []
        if (typeof day.dateStr !== 'string') day.dateStr = parsed.startDate ? formatDayDateStr(parsed.startDate, i) : ''
        day.events.forEach(event => migrateEvent(event, settings.currency))
    })
    expenses.forEach(exp => {
        if (!exp.currency) exp.currency = settings.currency
        if (!exp.id) exp.id = crypto.randomUUID()
    })
    Object.values(attractionGuides).forEach(migrateGuide)

    // 備案：舊版存在每天底下，新版統一放在全域 backups
    let backups: Event[]
    const legacyDays = days as Array<Day & { backups?: Event[] }>
    if (!parsed.backups && legacyDays.some(d => d.backups && d.backups.length > 0)) {
        backups = []
        legacyDays.forEach(day => {
            if (day.backups) {
                backups.push(...day.backups)
                delete day.backups
            }
        })
    } else {
        // 只有很舊、還沒有備案欄位的資料才放範例；空陣列是「沒有備案」，補了別趟會跑出九州的備案
        backups = parsed.backups || clone(EXAMPLE_TRIP.backups || [])
    }
    backups.forEach(backup => {
        fillEvent(backup)
        if (!backup.id) backup.id = crypto.randomUUID()
        migrateFlightInfo(backup)
    })

    days.forEach(day => {
        if (day.events) sortEventsByTime(day.events)
    })

    return {
        ownerId: parsed.ownerId || 'local',
        collaborators: parsed.collaborators || [],
        title: parsed.title || EXAMPLE_TRIP.title || '',
        startDate: parsed.startDate || EXAMPLE_TRIP.startDate || '',
        settings,
        travelers: parsed.travelers || clone(EXAMPLE_TRIP.travelers || []),
        travelerNames: parsed.travelerNames || {},
        settlement: parsed.settlement && Array.isArray(parsed.settlement.transfers) ? parsed.settlement : null,
        days,
        backups,
        expenses,
        passes: parsed.passes || [],
        attractionGuides,
        checklists: parsed.checklists || createDefaultChecklists(),
        // 空的也當成沒有：一種幣別都沒有的話，讀不到匯率會整頁空白
        currencies: parsed.currencies && !Array.isArray(parsed.currencies) && Object.keys(parsed.currencies).length ? parsed.currencies : undefined
    }
}

/** 解析匯入的 JSON；相容舊版被 JSON.stringify 兩次的格式。格式錯誤時丟出例外 */
export function parseImportJson(jsonString: string): any {
    let parsed = JSON.parse(jsonString)
    if (typeof parsed === 'string') parsed = JSON.parse(parsed)
    return parsed
}

/** 匯入資料清理：交通/航班類行程一定要有 transports，所有行程都要有 id（就地修改） */
export function sanitizeImportedTrip(parsed: any): void {
    if (!parsed?.days) return
    parsed.days.forEach((day: any, i: number) => {
        if (!Array.isArray(day.events)) day.events = []
        if (typeof day.dateStr !== 'string') day.dateStr = parsed.startDate ? formatDayDateStr(parsed.startDate, i) : ''
        day.events.forEach((event: any) => {
            fillEvent(event)
            if ((event.category === 'transport' || event.category === 'flight') && !event.transports) {
                event.transports = [{
                    type: event.category === 'flight' ? 'flight' : 'walk',
                    company: '',
                    line: '',
                    direction: '',
                    dep: event.time,
                    arr: event.endTime || event.time,
                    cost: 0,
                    note: ''
                }]
            }
            if (!event.id) event.id = crypto.randomUUID()
        })
    })
}
