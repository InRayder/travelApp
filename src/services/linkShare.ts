/** 24 小時連結共用的東西：頁面（pageLinks.ts）和行程（tripLinks.ts）都用 */
import { reactive } from 'vue'

export const LINK_HOURS = 24
export const HOUR = 3600000
/** 24 碼亂數，猜不到 */
export const LINK_CODE = /^[a-z0-9]{24}$/
export function newCode() {
    // 256 除以 36 不整除，超過 252 的重抽，每個字的機會才一樣
    let s = ''
    while (s.length < 24) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 252 && s.length < 24) s += (b % 36).toString(36)
    return s
}
/** openExternalBrowser 是 LINE 認得的參數：直接用手機的瀏覽器開，LINE 裡面的瀏覽器不能用 Google 登入 */
export const shareUrl = (param: string, code: string) => `${location.origin}/?${param}=${code}&openExternalBrowser=1`
export const hoursLeft = (l: { expires: number }, now = Date.now()) => Math.max(1, Math.ceil((l.expires - now) / HOUR))
/** Firestore 的 Timestamp 換成毫秒 */
export const millis = (v: unknown) => (v as { toMillis?: () => number } | undefined)?.toMillis?.() || 0
export const isDenied = (e: unknown) => String((e as { code?: string })?.code || '').includes('permission-denied')
export function explain(e: unknown, what: string): Error {
    console.warn('[link]', what, e)
    if (isDenied(e)) return new Error(`${what}，管理者可能還沒更新資料庫規則`)
    return new Error(`${what}，連上網路後再試一次`)
}

/** 打開別人給的連結：登入可能會整頁跳走再回來，所以先記在手機 */
export function pendingLink(param: string, key: string) {
    const state = reactive({ code: '' })
    return {
        state,
        capture() {
            const url = new URL(location.href), code = url.searchParams.get(param)
            if (code != null) {
                // 網址不完整也留著，才能說「連結不能用了」，不會按了卻什麼都沒有
                localStorage.setItem(key, LINK_CODE.test(code) ? code : 'x')
                url.searchParams.delete(param)
                history.replaceState(history.state, '', url.pathname + url.search + url.hash)
            }
            state.code = localStorage.getItem(key) || ''
        },
        clear() {
            localStorage.removeItem(key)
            state.code = ''
        },
    }
}
