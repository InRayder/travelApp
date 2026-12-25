/**
 * 行事曆訂閱網址（/api/calendar）：建立、列出、中斷。
 * 伺服器只存雜湊，完整網址只有建立當下拿得到，所以記在這台裝置，之後還能再按一次「加到行事曆」。
 */
import { reactive } from 'vue'
import { getFirebase, isCloudConfigured } from './firebase'

const KEY = 'easy_trip_calendar_links_v1'

export type DeviceKind = 'iphone' | 'android' | 'computer'

export interface CalendarFeed {
    id: string
    tripId: string
    title: string
    notes: boolean
    device: DeviceKind
    createdAt: number
    /** 行事曆軟體上次來抓的時間（約每小時記一次）；0 是還沒抓過 */
    usedAt: number
}

interface Link { id: string; key: string }

function loadLinks(): Record<string, Link> {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || '{}')
        return v && typeof v === 'object' ? v : {}
    } catch {
        return {}
    }
}

export const calendarState = reactive({ links: loadLinks(), feeds: [] as CalendarFeed[], loaded: false })

function saveLinks() {
    localStorage.setItem(KEY, JSON.stringify(calendarState.links))
}

/** 登出時清掉，下一個人不會看到上一個人的網址（已經加到行事曆的不受影響） */
export function forgetCalendarLinks() {
    calendarState.links = {}
    calendarState.feeds = []
    calendarState.loaded = false
    localStorage.removeItem(KEY)
}

export function deviceKind(): DeviceKind {
    const ua = navigator.userAgent
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iphone'
    return /Android/.test(ua) ? 'android' : 'computer'
}

async function call<T>(action: string, body: unknown = {}): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，不能訂閱行事曆')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先在「帳號與同步」登入')
    const res = await fetch(`/api/calendar?action=${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `行事曆服務錯誤（${res.status}）`)
    return data as T
}

/** 這台裝置記得的網址；沒建過或在別台建的回傳空字串 */
export function feedUrl(tripId: string, origin = window.location.origin): string {
    const link = calendarState.links[tripId]
    return link ? `${origin}/api/calendar?key=${link.key}` : ''
}

/** iPhone、Mac 點了會直接問要不要訂閱 */
export const webcalUrl = (url: string) => url.replace(/^https?:/, 'webcal:')
/** 電腦版 Google 行事曆的「新增日曆」；手機 App 不支援 */
export const googleAddUrl = (url: string) => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl(url))}`

export async function loadFeeds(): Promise<void> {
    const { feeds } = await call<{ feeds: CalendarFeed[] }>('list')
    calendarState.feeds = feeds
    calendarState.loaded = true
    // 在別台裝置中斷的，這台記的網址也拿掉
    const alive = new Set(feeds.map(f => f.id))
    for (const [trip, link] of Object.entries(calendarState.links)) if (!alive.has(link.id)) delete calendarState.links[trip]
    saveLinks()
}

/** 建一條新網址；renew 會先讓這趟原本的全部失效 */
export async function createFeed(tripId: string, opts: { notes: boolean; renew?: boolean }): Promise<void> {
    const homeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const link = await call<Link>('create', { tripId, notes: opts.notes, renew: opts.renew === true, device: deviceKind(), homeZone })
    calendarState.links[tripId] = { id: link.id, key: link.key }
    saveLinks()
    await loadFeeds().catch(() => {})
}

export async function setFeedNotes(id: string, notes: boolean): Promise<void> {
    await call('update', { id, notes })
    const feed = calendarState.feeds.find(f => f.id === id)
    if (feed) feed.notes = notes
}

export async function revokeFeed(id: string): Promise<void> {
    await call('revoke', { id })
    calendarState.feeds = calendarState.feeds.filter(f => f.id !== id)
    for (const [trip, link] of Object.entries(calendarState.links)) if (link.id === id) delete calendarState.links[trip]
    saveLinks()
}

/** 退出行程時：這趟的網址全部作廢 */
export async function revokeTripFeeds(tripId: string): Promise<void> {
    delete calendarState.links[tripId]
    saveLinks()
    await call('revoke', { tripId })
}

/** 刪除帳號時：全部作廢 */
export async function revokeAllFeeds(): Promise<void> {
    await call('revoke', { all: true })
    forgetCalendarLinks()
}
