/**
 * 旅途提醒（Web Push）前端：訂閱推播、把行程算出的提醒交給 /api/push，伺服器到時間送出。
 * iPhone 要先「加入主畫面」（iOS 16.4 以上）才能收推播。
 */
import { reactive } from 'vue'
import { getFirebase, isCloudConfigured } from './firebase'
import { buildReminders, DEFAULT_PREFS, destinationTimeZone, normalizePrefs, type ReminderPrefs } from '../utils/reminders'
import type { Day } from '../stores/types'

const KEY = 'easy_trip_push_v1'

interface Saved { enabled: boolean; prefs: ReminderPrefs }

function load(): Saved {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || 'null')
        if (v && typeof v.enabled === 'boolean') return { enabled: v.enabled, prefs: normalizePrefs(v.prefs) }
    } catch { /* ignore */ }
    return { enabled: false, prefs: { ...DEFAULT_PREFS } }
}

export const pushState = reactive({ ...load(), busy: false, count: 0, next: null as number | null, error: '' })

function save() {
    localStorage.setItem(KEY, JSON.stringify({ enabled: pushState.enabled, prefs: pushState.prefs }))
}

export function pushSupported(): boolean {
    return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** iPhone／iPad 在 Safari 分頁（還沒加入主畫面）時不能收推播 */
export function needsInstallForPush(): boolean {
    if (typeof navigator === 'undefined') return false
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
    return ios && !standalone
}

/** 裝置目前的時區（自訂目的地、預訂期限、回顧提醒用） */
function deviceZone(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei'
    } catch {
        return 'Asia/Taipei'
    }
}

async function call<T>(action: string, body?: unknown, keepalive = false): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，無法使用旅途提醒')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先在「帳號與同步」登入')
    const res = await fetch(`/api/push?action=${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
        keepalive,
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw Object.assign(new Error(data?.message || `旅途提醒服務錯誤（${res.status}）`), { status: res.status })
    return data as T
}

function b64ToBytes(b64: string): Uint8Array {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4)
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(raw, c => c.charCodeAt(0))
}

async function currentSubscription(create: boolean): Promise<PushSubscription | null> {
    const reg = await navigator.serviceWorker.ready
    const existing = await reg.pushManager.getSubscription()
    if (existing || !create) return existing
    const res = await fetch('/api/push?action=config')
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.publicKey) throw new Error(data?.message || '旅途提醒尚未設定')
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(data.publicKey) as BufferSource })
}

export interface TripForReminders {
    days: Day[]
    startDate: string
    destinationId?: string
    title?: string
    /** 雲端行程的 id；有的話伺服器之後會依雲端行程自己重排（旅伴改行程也會跟著改） */
    cloudId?: string | null
}

/** 這趟行程的提醒（跟伺服器重排用同一套算法） */
export function remindersFor(trip: TripForReminders, prefs: ReminderPrefs = pushState.prefs, now = Date.now()) {
    const home = deviceZone()
    return buildReminders(trip.days, trip.startDate, destinationTimeZone(trip.destinationId, home), prefs, now, { title: trip.title, homeZone: home })
}

/** 把目前行程的提醒送到伺服器（行程有改、打開 App 時呼叫） */
export async function syncReminders(trip: TripForReminders): Promise<void> {
    if (!pushState.enabled || !pushSupported()) return
    const sub = await currentSubscription(false)
    if (!sub) { pushState.enabled = false; save(); return }
    const reminders = remindersFor(trip)
    const r = await call<{ reminders: number; next: number | null }>('subscribe', {
        subscription: sub.toJSON(), reminders, tripId: trip.cloudId || null, prefs: pushState.prefs, homeZone: deviceZone(),
    })
    pushState.count = r.reminders
    pushState.next = r.next
}

export async function enablePush(trip: TripForReminders): Promise<void> {
    pushState.error = ''
    pushState.busy = true
    try {
        if (!pushSupported()) throw new Error('這個瀏覽器不支援推播通知')
        if (needsInstallForPush()) throw new Error('iPhone 要先按分享 →「加入主畫面」，從主畫面打開 App 才能開啟提醒')
        const perm = await Notification.requestPermission()
        if (perm !== 'granted') throw new Error('通知權限被拒絕，請到系統設定允許「阿琵出發」傳送通知')
        await currentSubscription(true)
        pushState.enabled = true
        save()
        await syncReminders(trip)
        await call('test')
    } catch (e) {
        pushState.error = e instanceof Error ? e.message : String(e)
        throw e
    } finally {
        pushState.busy = false
    }
}

export async function disablePush(): Promise<void> {
    pushState.busy = true
    try {
        const sub = pushSupported() ? await currentSubscription(false) : null
        if (sub) {
            await call('unsubscribe', { subscription: sub.toJSON() }).catch(() => {})
            await sub.unsubscribe().catch(() => {})
        }
    } finally {
        pushState.enabled = false
        pushState.count = 0
        pushState.next = null
        save()
        pushState.busy = false
    }
}

/** 刪除帳號前：所有裝置的推播訂閱、排好的提醒和偏好都從伺服器刪掉。沒設定推播的網站本來就沒有，不算失敗 */
export async function forgetMyPush(): Promise<void> {
    await call('forget').catch(e => { if (![404, 503].includes(e?.status)) throw e })
    if (pushState.enabled) await disablePush()
}

export async function setPushPrefs(prefs: Partial<ReminderPrefs>, trip: TripForReminders): Promise<void> {
    pushState.prefs = { ...pushState.prefs, ...prefs }
    save()
    await syncReminders(trip)
}

export async function sendTestPush(): Promise<void> {
    await call('test')
}

export type ActivityKind = 'comment' | 'diary' | 'join' | 'settle' | 'vote'

/**
 * 旅伴動態：寫進雲端之後呼叫，伺服器確認過再通知同行程的旅伴。
 * 自己沒開旅途提醒也會送（看對方有沒有開）；失敗不影響原本的動作，也不用等。
 */
export function notifyCompanions(tripId: string, kind: ActivityKind, id = ''): void {
    call('notify', { tripId, kind, id }, true).catch(e => console.warn('旅伴動態通知失敗', e))
}

/** 集合：約好、改了、取消（meet），或會晚到（meetlate）。回傳誰沒收到（uid），沒送成是 null */
export async function notifyMeet(tripId: string, kind: 'meet' | 'meetlate'): Promise<string[] | null> {
    try {
        return (await call<{ missed?: string[] }>('notify', { tripId, kind }, true)).missed ?? null
    } catch (e) {
        console.warn('集合通知失敗', e)
        return null
    }
}

/**
 * 雲端行程改了：等 2 分鐘把連續的修改合併成一次，再請伺服器替所有開了提醒的旅伴重排。
 * 離開 App（切到背景）時馬上送，避免還沒送就被關掉。
 */
export const TRIP_CHANGED_DELAY_MS = 2 * 60_000
let changedTimer: ReturnType<typeof setTimeout> | undefined
let changedTrip: string | null = null

export function scheduleTripChanged(tripId: string): void {
    if (changedTrip && changedTrip !== tripId) void flushTripChanged()
    changedTrip = tripId
    clearTimeout(changedTimer)
    changedTimer = setTimeout(() => { void flushTripChanged() }, TRIP_CHANGED_DELAY_MS)
}

export async function flushTripChanged(): Promise<void> {
    clearTimeout(changedTimer)
    const tripId = changedTrip
    changedTrip = null
    if (!tripId) return
    await call('tripChanged', { tripId }, true).catch(e => console.warn('旅途提醒重排失敗', e))
}

if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && changedTrip) void flushTripChanged()
    })
}
