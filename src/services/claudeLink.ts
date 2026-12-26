/** Claude 連接器：讓 Claude 連到這個帳號（/api/oauth），以及它提出、還沒處理的行程修改（/api/mcp） */
import { reactive } from 'vue'
import { MCP_PATH } from '../../shared/claude'
import type { ProposalChange } from '../utils/claudeProposal'
import { getFirebase, isCloudConfigured } from './firebase'

/** 這台裝置看過有連 Claude：打開 App 時才去問有沒有新修改，沒連過的不用多打一次 */
const KEY = 'easy_trip_claude_linked_v1'

export interface ClaudeGrant {
    id: string
    kind: 'web' | 'code'
    scopes: string[]
    notes: boolean
    createdAt: number
    usedAt: number
}

export interface ClaudeProposal {
    id: string
    tripId: string
    title: string
    reason: string
    changes: ProposalChange[]
    at: number
}

const empty = () => ({
    loaded: false,
    grants: [] as ClaudeGrant[],
    /** 還沒處理的修改有幾份；設定頁只需要數字 */
    waiting: 0,
    proposals: [] as ClaudeProposal[],
})
export const claudeState = reactive(empty())
export const connectorUrl = () => location.origin + MCP_PATH
export const wasLinked = () => localStorage.getItem(KEY) === '1'

export function forgetClaude() {
    Object.assign(claudeState, empty())
    localStorage.removeItem(KEY)
}

async function post<T>(url: string, body: unknown = {}): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，不能連接 Claude')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先登入')
    const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `連接 Claude 的服務錯誤（${res.status}）`)
    return data
}

export async function loadClaude(): Promise<void> {
    if (!isCloudConfigured) return
    const { grants, proposals } = await post<{ grants: ClaudeGrant[]; proposals: number }>('/api/oauth?action=status')
    Object.assign(claudeState, { grants, waiting: proposals, loaded: true })
    if (grants.length || proposals) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
}

/** 按了「允許」。request 是授權頁網址上的參數；回傳要帶使用者回去的 Claude 網址 */
export async function authorizeClaude(request: Record<string, unknown>, opts: { without: string[]; notes: boolean }): Promise<string> {
    const { redirect } = await post<{ redirect: string }>('/api/oauth?action=authorize', { request, ...opts, homeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    localStorage.setItem(KEY, '1')
    return redirect
}

/** 中斷一個連接；它提的、還沒處理的修改也一起清掉 */
export async function revokeClaude(id: string): Promise<void> {
    await post('/api/oauth?action=revoke', { id })
    await loadClaude()
}
export async function revokeAllClaude(): Promise<void> {
    await post('/api/oauth?action=revoke', { all: true })
    forgetClaude()
}

export async function loadProposals(): Promise<void> {
    const { proposals } = await post<{ proposals: ClaudeProposal[] }>('/api/mcp?action=proposals')
    Object.assign(claudeState, { proposals, waiting: proposals.length })
}

/** 從待確認清單拿掉。套用前先拿掉：兩台裝置同時按，只有一台會成功，不會套用兩次 */
export async function takeProposal(id: string): Promise<void> {
    await post('/api/mcp?action=take', { id })
    claudeState.proposals = claudeState.proposals.filter(p => p.id !== id)
    claudeState.waiting = claudeState.proposals.length
}
