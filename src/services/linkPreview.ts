/**
 * 分享進 App 的連結預覽（/api/link-preview）：讀網頁標題與說明給 AI 參考。
 * 要登入才能用；沒登入、讀不到或本機開發沒有 /api 時回傳 null，不影響分享流程。
 */
import { getFirebase, isCloudConfigured } from './firebase'

export interface LinkPreview {
    title: string
    description: string
    siteName: string
    image: string
    /** IG 這類要登入才看得到貼文的網站，沒拿到內容 */
    loginWall: boolean
}

export async function fetchLinkPreview(url: string, signal?: AbortSignal): Promise<LinkPreview | null> {
    if (!url || !isCloudConfigured) return null
    try {
        const { auth } = await getFirebase()
        const user = auth.currentUser
        if (!user) return null
        const token = await user.getIdToken()
        const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, { headers: { Authorization: `Bearer ${token}` }, signal })
        if (!res.ok) return null
        const j = await res.json()
        return {
            title: String(j.title || ''),
            description: String(j.description || ''),
            siteName: String(j.siteName || ''),
            image: String(j.image || ''),
            loginWall: !!j.loginWall
        }
    } catch {
        return null
    }
}
