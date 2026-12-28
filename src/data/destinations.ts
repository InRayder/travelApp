/**
 * 旅遊目的地：決定 AI 的提示、會話的語言與發音、預設幣別。
 * 存在行程設定 `settings.destination`（跟著雲端同步與備份）；沒設定的舊行程視為日本。
 *
 * 幣別匯率以日圓為基準（1 JPY = rate），跟 stores/tripCore/defaults.ts 一致；
 * 這裡的匯率只是新增幣別時的約略值，使用者可在「設定 → 行程資訊」調整。
 */
import type { Currency, Destination } from '../stores/types'

export interface DestinationPreset {
    id: string
    country: string
    /** 會話與語音的語言（BCP 47） */
    language: string
    languageName: string
    /** 給 AI 的英文國名 */
    countryEn: string
    currency: string
    currencyInfo: Currency
    /** 打招呼的試聽句 */
    sample: string
}

export const DESTINATION_PRESETS: DestinationPreset[] = [
    { id: 'jp', country: '日本', countryEn: 'Japan', language: 'ja-JP', languageName: '日語', currency: 'JPY', currencyInfo: { symbol: '¥', rate: 1, name: '日圓 (日本)' }, sample: 'こんにちは、よろしくお願いします。' },
    { id: 'kr', country: '韓國', countryEn: 'South Korea', language: 'ko-KR', languageName: '韓語', currency: 'KRW', currencyInfo: { symbol: '₩', rate: 9.3, name: '韓元 (韓國)' }, sample: '안녕하세요, 잘 부탁드립니다.' },
    { id: 'th', country: '泰國', countryEn: 'Thailand', language: 'th-TH', languageName: '泰語', currency: 'THB', currencyInfo: { symbol: '฿', rate: 0.23, name: '泰銖 (泰國)' }, sample: 'สวัสดีครับ ยินดีที่ได้รู้จัก' },
    { id: 'vn', country: '越南', countryEn: 'Vietnam', language: 'vi-VN', languageName: '越南語', currency: 'VND', currencyInfo: { symbol: '₫', rate: 170, name: '越南盾 (越南)' }, sample: 'Xin chào, rất vui được gặp bạn.' },
    { id: 'hk', country: '香港', countryEn: 'Hong Kong', language: 'zh-HK', languageName: '粵語', currency: 'HKD', currencyInfo: { symbol: 'HK$', rate: 0.052, name: '港幣 (香港)' }, sample: '你好，唔該晒。' },
    { id: 'sg', country: '新加坡', countryEn: 'Singapore', language: 'en-SG', languageName: '英語', currency: 'SGD', currencyInfo: { symbol: 'S$', rate: 0.0087, name: '新加坡幣 (新加坡)' }, sample: 'Hello, nice to meet you.' },
    { id: 'my', country: '馬來西亞', countryEn: 'Malaysia', language: 'ms-MY', languageName: '馬來語', currency: 'MYR', currencyInfo: { symbol: 'RM', rate: 0.03, name: '令吉 (馬來西亞)' }, sample: 'Selamat pagi, terima kasih.' },
    { id: 'us', country: '美國', countryEn: 'the United States', language: 'en-US', languageName: '英語', currency: 'USD', currencyInfo: { symbol: 'US$', rate: 0.0067, name: '美元 (美國)' }, sample: 'Hello, nice to meet you.' },
    { id: 'gb', country: '英國', countryEn: 'the United Kingdom', language: 'en-GB', languageName: '英語', currency: 'GBP', currencyInfo: { symbol: '£', rate: 0.0051, name: '英鎊 (英國)' }, sample: 'Hello, lovely to meet you.' },
    { id: 'fr', country: '法國', countryEn: 'France', language: 'fr-FR', languageName: '法語', currency: 'EUR', currencyInfo: { symbol: '€', rate: 0.0058, name: '歐元 (歐元區)' }, sample: 'Bonjour, enchanté.' },
    { id: 'de', country: '德國', countryEn: 'Germany', language: 'de-DE', languageName: '德語', currency: 'EUR', currencyInfo: { symbol: '€', rate: 0.0058, name: '歐元 (歐元區)' }, sample: 'Hallo, freut mich.' },
    { id: 'it', country: '義大利', countryEn: 'Italy', language: 'it-IT', languageName: '義大利語', currency: 'EUR', currencyInfo: { symbol: '€', rate: 0.0058, name: '歐元 (歐元區)' }, sample: 'Ciao, piacere di conoscerti.' },
    { id: 'es', country: '西班牙', countryEn: 'Spain', language: 'es-ES', languageName: '西班牙語', currency: 'EUR', currencyInfo: { symbol: '€', rate: 0.0058, name: '歐元 (歐元區)' }, sample: 'Hola, encantado.' },
    { id: 'au', country: '澳洲', countryEn: 'Australia', language: 'en-AU', languageName: '英語', currency: 'AUD', currencyInfo: { symbol: 'A$', rate: 0.0102, name: '澳幣 (澳洲)' }, sample: 'Hello, nice to meet you.' },
    { id: 'tw', country: '台灣', countryEn: 'Taiwan', language: 'zh-TW', languageName: '中文', currency: 'TWD', currencyInfo: { symbol: 'NT$', rate: 0.22, name: '新台幣 (台灣)' }, sample: '你好，很高興認識你。' },
]

export const DEFAULT_DESTINATION_ID = 'jp'

export function findPreset(id?: string): DestinationPreset | undefined {
    return DESTINATION_PRESETS.find(p => p.id === id)
}

/** 目前行程的目的地資訊；沒設定（舊行程）視為日本 */
export interface ResolvedDestination {
    id: string
    country: string
    countryEn: string
    city: string
    language: string
    languageName: string
    /** 語言代碼的主要部分（ja、ko…），用來篩選語音與會話 */
    lang: string
    sample: string
    /** 給 AI 的地點描述，例如 "Fukuoka, Japan" */
    placeEn: string
    /** 給畫面的地點描述，例如「福岡・日本」 */
    placeZh: string
}

export function resolveDestination(dest?: Destination | null): ResolvedDestination {
    const preset = findPreset(dest?.id) || (dest?.id ? undefined : findPreset(DEFAULT_DESTINATION_ID))
    const country = dest?.country || preset?.country || '日本'
    const countryEn = preset?.countryEn || dest?.country || 'Japan'
    const language = dest?.language || preset?.language || 'ja-JP'
    const languageName = dest?.languageName || preset?.languageName || '日語'
    const city = (dest?.city || '').trim()
    return {
        id: preset?.id || dest?.id || 'custom',
        country,
        countryEn,
        city,
        language,
        languageName,
        lang: language.split('-')[0].toLowerCase(),
        sample: preset?.sample || 'Hello',
        placeEn: city ? `${city}, ${countryEn}` : countryEn,
        placeZh: city ? `${city}・${country}` : country,
    }
}

/** 國家的中文名稱 → 目的地；不在清單上的當自訂 */
export function destinationOf(country: string, city = ''): Destination {
    const name = country.trim().replace('臺', '台').replace(/^南韓$/, '韓國'), p = DESTINATION_PRESETS.find(x => x.country === name)
    return p ? { id: p.id, country: p.country, city, language: p.language, languageName: p.languageName }
        : { id: 'custom', country: country.trim(), city, language: 'en-US', languageName: '英語' }
}

/** 會話句子沒標語言的（舊資料）都是日語 */
export const LEGACY_PHRASE_LANG = 'ja'
