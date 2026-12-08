/**
 * App 提供的 AI 的邀請連結（?ai=ABCD-2345）。
 * 打開連結時先把邀請碼記下來並從網址拿掉；登入後由 App.vue 自動兌換，對方不用手動輸入、也不用自己的金鑰。
 */
import { reactive } from 'vue'

export const AI_INVITE_PARAM = 'ai'
const PENDING_KEY = 'easy_trip_pending_ai_invite_v1'
const CODE_RE = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/

export const pendingAiInvite = reactive({ code: '' })

/** 回傳這次是不是從網址帶進來的（重新整理時不會再是 true） */
export function captureAiInviteFromUrl(): boolean {
    if (typeof window === 'undefined') return false
    const url = new URL(window.location.href)
    const fromUrl = (url.searchParams.get(AI_INVITE_PARAM) || '').trim()
    if (fromUrl) {
        if (CODE_RE.test(fromUrl)) localStorage.setItem(PENDING_KEY, fromUrl.toUpperCase())
        url.searchParams.delete(AI_INVITE_PARAM)
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    pendingAiInvite.code = localStorage.getItem(PENDING_KEY) || ''
    return Boolean(fromUrl)
}

export function clearPendingAiInvite() {
    localStorage.removeItem(PENDING_KEY)
    pendingAiInvite.code = ''
}

export function buildAiInviteLink(code: string, origin = window.location.origin): string {
    return `${origin}/?${AI_INVITE_PARAM}=${encodeURIComponent(code)}`
}

/** 分享用的說明文字（含連結） */
export function buildAiInviteMessage(code: string, opts: { link: string; dailyLimit?: number | null; expiresAt?: string | null; label?: string }): string {
    const limit = opts.dailyLimit ? `每天可以用 ${opts.dailyLimit} 次` : ''
    const until = opts.expiresAt ? `邀請在 ${opts.expiresAt.slice(0, 10).replace(/-/g, '/')} 前有效` : ''
    const extra = [limit, until].filter(Boolean).join('，')
    return [
        `${opts.label ? `${opts.label}，` : ''}邀請你一起用 Easy Trip 的 AI 旅遊助理 ✈️`,
        'AI 可以幫你排行程、翻譯菜單、拍收據記帳，不用自己申請金鑰。',
        '',
        '① 點這個連結打開 Easy Trip',
        '② 用 Google 帳號登入，就會自動開通',
        opts.link,
        '',
        `（沒有自動開通的話，到「設定 → AI 助手」輸入邀請碼 ${code}${extra ? `；${extra}` : ''}）`,
    ].join('\n')
}

/** 用系統分享（LINE、訊息、AirDrop…），不支援時複製到剪貼簿 */
export async function shareText(title: string, text: string, url?: string): Promise<'shared' | 'copied' | 'cancelled'> {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
            // 連結另外放在 url：AirDrop 會直接傳連結（對方點了就打開），LINE 等 App 會把文字和連結一起帶過去
            const body = url ? text.split('\n').filter(line => line.trim() !== url).join('\n') : text
            await navigator.share(url ? { title, text: body, url } : { title, text })
            return 'shared'
        } catch (e) {
            if (e instanceof Error && e.name === 'AbortError') return 'cancelled'
            // 其他錯誤（例如桌面瀏覽器不允許）改用複製
        }
    }
    await navigator.clipboard.writeText(text)
    return 'copied'
}
