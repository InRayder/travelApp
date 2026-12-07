/**
 * 網址上的邀請碼（?invite=xxx）：開啟 App 時先記下來並從網址拿掉，
 * 登入（可能整頁導向到 Google 再回來）之後再顯示加入視窗。
 */
import { reactive } from 'vue'

export const INVITE_PARAM = 'invite'
const PENDING_KEY = 'easy_trip_pending_invite_v1'

export const pendingInvite = reactive({ code: '' })

/** App 啟動時呼叫：從網址或先前記下的資料讀出邀請碼 */
export function captureInviteFromUrl() {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const fromUrl = url.searchParams.get(INVITE_PARAM)
    if (fromUrl && /^[A-Za-z0-9_-]{6,64}$/.test(fromUrl)) {
        localStorage.setItem(PENDING_KEY, fromUrl)
        url.searchParams.delete(INVITE_PARAM)
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    pendingInvite.code = localStorage.getItem(PENDING_KEY) || ''
}

export function clearPendingInvite() {
    localStorage.removeItem(PENDING_KEY)
    pendingInvite.code = ''
}
