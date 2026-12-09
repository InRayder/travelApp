/**
 * 旅途提醒（Web Push）前端：訂閱推播、把行程算出的提醒交給 /api/push，伺服器到時間送出。
 * iPhone 要先「加入主畫面」（iOS 16.4 以上）才能收推播。
 */
import { reactive } from 'vue'
import { getFirebase, isCloudConfigured } from './firebase'
import { buildReminders, DEFAULT_PREFS, destinationTimeZone, type ReminderPrefs } from '../utils/reminders'
import type { Day } from '../stores/types'

const KEY = 'easy_trip_push_v1'

interface Saved { enabled: boolean; prefs: ReminderPrefs }

function load(): Saved {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || 'null')
        if (v && typeof v.enabled === 'boolean') return { enabled: v.enabled, prefs: { ...DEFAULT_PREFS, ...v.prefs } }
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

async function call<T>(action: string, body?: unknown): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，無法使用旅途提醒')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先在「帳號與同步」登入')
    const res = await fetch(`/api/push?action=${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `旅途提醒服務錯誤（${res.status}）`)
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

export interface TripForReminders { days: Day[]; startDate: string; destinationId?: string }

/** 把目前行程的提醒送到伺服器（行程有改、打開 App 時呼叫） */
export async function syncReminders(trip: TripForReminders): Promise<void> {
    if (!pushState.enabled || !pushSupported()) return
    const sub = await currentSubscription(false)
    if (!sub) { pushState.enabled = false; save(); return }
    const reminders = buildReminders(trip.days, trip.startDate, destinationTimeZone(trip.destinationId), pushState.prefs)
    const r = await call<{ reminders: number; next: number | null }>('subscribe', { subscription: sub.toJSON(), reminders })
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
        if (perm !== 'granted') throw new Error('通知權限被拒絕，請到系統設定允許 Easy Trip 傳送通知')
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

export async function setPushPrefs(prefs: Partial<ReminderPrefs>, trip: TripForReminders): Promise<void> {
    pushState.prefs = { ...pushState.prefs, ...prefs }
    save()
    await syncReminders(trip)
}

export async function sendTestPush(): Promise<void> {
    await call('test')
}
