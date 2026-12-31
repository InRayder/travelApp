/**
 * App 提供的 AI（邀請碼制）前端：呼叫 /api/ai，帶 Firebase 登入憑證。
 * 金鑰在伺服器上，前端永遠拿不到；這裡只處理登入憑證、狀態與錯誤訊息。
 *
 * 狀態（有沒有開通、今天用了幾次）放在 {@link aiAccess}，設定頁與各個 AI 按鈕共用。
 */
import { reactive } from 'vue'
import type { Grounding } from '../../shared/grounding'
import { getFirebase, isCloudConfigured } from './firebase'

export interface AiAccessState {
    /** 已向伺服器查過（登入後才會查） */
    checked: boolean
    /** 伺服器有設定、沒有暫停 */
    available: boolean
    /** 這個帳號兌換過邀請碼（管理者一律有） */
    hasAccess: boolean
    isAdmin: boolean
    used: number
    limit: number
    models: string[]
    defaultModel: string
    error: string
}

const initial = (): AiAccessState => ({
    checked: false, available: false, hasAccess: false, isAdmin: false,
    used: 0, limit: 0, models: [], defaultModel: '', error: ''
})

export const aiAccess = reactive<AiAccessState>(initial())

/** 伺服器回傳的錯誤：status 是 HTTP 狀態碼，code 是伺服器的錯誤代號 */
export class AiProxyError extends Error {
    readonly status: number
    readonly code: string
    constructor(status: number, code: string, message: string) {
        super(message)
        this.name = 'AiProxyError'
        this.status = status
        this.code = code
    }
}

async function idToken(): Promise<string> {
    if (!isCloudConfigured) throw new AiProxyError(401, 'unauthenticated', '請在「設定 → AI 設定」輸入自己的 Gemini API Key')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new AiProxyError(401, 'unauthenticated', '請先登入並輸入邀請碼，或在「設定 → AI 設定」輸入自己的 Gemini API Key')
    return user.getIdToken()
}

async function request<T>(action: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
    const token = await idToken()
    let res: Response
    try {
        res = await fetch(`/api/ai?action=${action}`, {
            method: init.method || 'POST',
            headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
            body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
            signal: init.signal,
        })
    } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') throw e
        throw new AiProxyError(0, 'network', '網路連線失敗，請稍後再試')
    }
    let data: any = null
    try {
        data = await res.json()
    } catch {
        // 非 JSON（例如本機開發沒有 /api）
    }
    if (!res.ok) {
        const message = data?.message || (res.status === 404 ? '這個網址沒有提供 App 的 AI 服務' : `AI 服務錯誤（${res.status}）`)
        throw new AiProxyError(res.status, data?.error || 'http', message)
    }
    return data as T
}

/** 登入後（或兌換邀請碼後）更新狀態；沒登入就清空 */
export async function refreshAiAccess(signedIn: boolean): Promise<void> {
    if (!signedIn || !isCloudConfigured) {
        Object.assign(aiAccess, initial())
        return
    }
    try {
        const s = await request<Omit<AiAccessState, 'checked' | 'error'>>('status', { method: 'GET' })
        Object.assign(aiAccess, s, { checked: true, error: '' })
    } catch (e) {
        Object.assign(aiAccess, initial(), { checked: true, error: e instanceof Error ? e.message : String(e) })
    }
}

export async function redeemAiInvite(code: string): Promise<void> {
    await request('redeem', { body: { code } })
    await refreshAiAccess(true)
}

/** 刪除帳號前：請伺服器刪掉 AI 開通紀錄（email、名字、邀請碼）。沒設定 AI 的網站本來就沒有，不算失敗 */
export async function forgetMyAi(): Promise<void> {
    await request('forget', { body: {} }).catch(e => { if (!(e instanceof AiProxyError && [404, 503].includes(e.status))) throw e })
}

/** 刪除帳號前：別人放在回收桶裡的行程，自己讀不到，請伺服器幫忙。先拿照片清單，刪掉照片再離開（api/_lib/leaveTrash.js） */
export async function trashedPhotos(): Promise<string[]> {
    const got = await request<{ photos: string[] }>('leaveTrash', { body: { step: 'photos' } }).catch(e => { if (e instanceof AiProxyError && [404, 503].includes(e.status)) return { photos: [] }; throw e })
    return got.photos
}
export async function leaveTrashed(erase: boolean): Promise<void> {
    await request('leaveTrash', { body: { erase } }).catch(e => { if (!(e instanceof AiProxyError && [404, 503].includes(e.status))) throw e })
}

export interface ProxyGenerateResult {
    text: string
    blockReason?: string
    /** Gemini 的 finishReason，MAX_TOKENS 代表輸出被截斷 */
    finishReason?: string
    model: string
    used: number
    limit: number
    /** 搭配 Google 搜尋時的來源與搜尋建議 */
    grounding?: Grounding | null
}

/** 代為呼叫 Gemini generateContent；成功後順便更新今天的用量 */
export async function proxyGenerate(payload: { model: string; contents: unknown; config: Record<string, unknown> }, signal?: AbortSignal): Promise<ProxyGenerateResult> {
    const result = await request<ProxyGenerateResult>('generate', { body: payload, signal })
    aiAccess.used = result.used
    aiAccess.limit = result.limit
    return result
}

// ===== 管理者 =====

export interface AiInvite {
    code: string
    label: string
    uses: number
    maxUses: number
    dailyLimit: number | null
    revoked: boolean
    expiresAt: string | null
    createdAt: string | null
}

export interface AiUser {
    uid: string
    email: string
    name: string
    code: string
    dailyLimit: number | null
    revoked: boolean
    usedToday: number
    grantedAt: string | null
}

export const aiAdmin = {
    listInvites: () => request<{ invites: AiInvite[] }>('admin', { body: { op: 'listInvites' } }),
    createInvite: (opts: { label: string; maxUses: number; expiresInDays: number; dailyLimit: number | null }) =>
        request<{ code: string }>('admin', { body: { op: 'createInvite', ...opts } }),
    revokeInvite: (code: string) => request('admin', { body: { op: 'revokeInvite', code } }),
    listUsers: () => request<{ users: AiUser[]; total: number; totalLimit: number; perUserLimit: number }>('admin', { body: { op: 'listUsers' } }),
    updateUser: (uid: string, patch: { revoked?: boolean; dailyLimit?: number | null }) =>
        request('admin', { body: { op: 'updateUser', uid, ...patch } }),
    /** 刪除開通紀錄（預設連同他用的邀請碼一起刪除） */
    deleteUser: (uid: string, deleteInvite = true) =>
        request<{ ok: true; deletedInvite: string | null }>('admin', { body: { op: 'deleteUser', uid, deleteInvite } }),
}
