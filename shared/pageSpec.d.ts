export type PageDataId = 'trip' | 'info' | 'people' | 'cost' | 'list' | 'collect' | 'been'
export const PAGE_FORMAT: number
export const PAGE_LIMITS: { bytes: number; data: number; pages: number; old: number; name: number; desc: number }
export const PAGE_DATA: { id: PageDataId; name: string; desc: string; /** 一般資料，啟用時先勾好 */ common?: boolean }[]
export const PAGE_ICONS: string[]
export const PAGE_COLORS: string[]

export interface PageManifest { name: string; desc: string; icon: string; color: string; needs: PageDataId[]; /** 做得到和旅伴一起記 */ together?: boolean }
export interface PageStop { id: string; name: string; time: string; endTime?: string; place?: string; type: string; kind?: string; lat?: number; lng?: number }
/** 頁面用 ET.get() 拿得到的東西；加欄位前先想過能不能給陌生人看 */
export interface PageData {
    trip: { title: string; country: string; city: string; start: string; end: string; people: number; days: { date: string; stops: PageStop[] }[] }
    info: { weather: { date: string; label: string; min: number; max: number; rain: number | null }[]; rates: { date: string; base: 'JPY'; values: Record<string, number> } | null }
    people: { id: string; name: string }[]
    cost: { currency: string; budget?: number; items: { title: string; amount: number; currency: string; category: string; date: string; payer?: string; split?: string[] }[] }
    list: { name: string; items: { text: string; done: boolean }[] }[]
    collect: { cities: { name: string; country: string; first: string }[]; kinds: { name: string; count: number; places: string[] }[]; foods: { name: string; count: number; places: string[] }[]; achievements: { name: string; first: string }[] }
    been: { id: string; name: string; date: string; arrived?: string; left?: string }[]
}

export function byteLength(s: string): number
export function unwrapPage(raw: string): string
export function readManifest(html: string): PageManifest
/** 一起記時不給的：只有本人看得到的資料 */
export const TOGETHER_HIDDEN: PageDataId[]
/** 請 Claude 讓舊頁面能一起記 */
export const TOGETHER_FIX: string
export function pageProblem(html: string): string
export function pageWarnings(html: string): string[]
export function pageSample(): PageData
export const PAGE_SPEC: string
export const PAGE_KIT_ICONS: string[]
export function newPagePrompt(wish: string, free?: boolean): string
export function editPagePrompt(wish: string, html: string): string
