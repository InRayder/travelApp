/** AI 聊天 App（Claude）的連接器：讓它們連到這個帳號（/api/oauth），以及它提出、還沒處理的行程修改（/api/mcp） */
import { reactive } from 'vue'
import { MCP_PATH, type ClientKind } from '../../shared/connector'
import type { NewTrip, ProposalChange } from '../utils/tripProposal'
import { getFirebase, isCloudConfigured } from './firebase'

/** 這台裝置知道有連：打開 App 時就去問有沒有新修改 */
const KEY = 'easy_trip_connector_linked_v1'

export interface Connection {
    id: string
    kind: ClientKind
    scopes: string[]
    notes: boolean
    createdAt: number
    usedAt: number
}

export interface TripProposal {
    id: string
    /** 哪個 App 提的 */
    app: ClientKind
    tripId: string
    title: string
    reason: string
    changes: ProposalChange[]
    /** 有的話是開新行程，tripId 是空的 */
    newTrip?: NewTrip
    at: number
}

const empty = () => ({
    loaded: false,
    grants: [] as Connection[],
    /** 還沒處理的修改有幾份；設定頁只需要數字 */
    waiting: 0,
    proposals: [] as TripProposal[],
})
export const connectorState = reactive(empty())
export const connectorUrl = () => location.origin + MCP_PATH
/** 打開 Claude 的「新增連接器」，名稱和網址都填好。https://claude.com/docs/connectors/building/directory-vs-custom */
export const claudeInstallUrl = () => `https://claude.ai/customize/connectors?${new URLSearchParams({ modal: 'add-custom-connector', connectorName: '阿琵出發 Apipi Trip', connectorUrl: connectorUrl() })}`
export const wasLinked = () => localStorage.getItem(KEY) === '1'

/** 在別台裝置連的，這台不會知道：一天問一次，之後這台也會提醒 */
const ASKED_KEY = 'easy_trip_connector_asked_v1'
export async function checkLinked(): Promise<boolean> {
    if (wasLinked()) return true
    if (Date.now() - Number(localStorage.getItem(ASKED_KEY) || 0) < 86400_000) return false
    localStorage.setItem(ASKED_KEY, String(Date.now()))
    await loadConnector()
    return wasLinked()
}

export function forgetConnector() {
    Object.assign(connectorState, empty())
    localStorage.removeItem(KEY)
    localStorage.removeItem(ASKED_KEY)
}

async function post<T>(url: string, body: unknown = {}): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，不能連接')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先登入')
    const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `連接服務錯誤（${res.status}）`)
    return data
}

export async function loadConnector(): Promise<void> {
    if (!isCloudConfigured) return
    const { grants, proposals } = await post<{ grants: Connection[]; proposals: number }>('/api/oauth?action=status')
    Object.assign(connectorState, { grants, waiting: proposals, loaded: true })
    if (grants.length || proposals) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
}

/** 按了「允許」。also 是要明白同意才給的（ASK_SCOPES）。request 是授權頁網址上的參數；回傳要帶使用者回去的網址 */
export async function authorizeApp(request: Record<string, unknown>, opts: { without: string[]; also: string[]; notes: boolean }): Promise<string> {
    const { redirect } = await post<{ redirect: string }>('/api/oauth?action=authorize', { request, ...opts, homeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    localStorage.setItem(KEY, '1')
    return redirect
}

/** 中斷一個連接；它提的、還沒處理的修改也一起清掉 */
export async function revokeConnection(id: string): Promise<void> {
    await post('/api/oauth?action=revoke', { id })
    await loadConnector()
}
export async function revokeAllConnections(): Promise<void> {
    await post('/api/oauth?action=revoke', { all: true })
    forgetConnector()
}

export async function loadProposals(): Promise<void> {
    const { proposals } = await post<{ proposals: TripProposal[] }>('/api/mcp?action=proposals')
    Object.assign(connectorState, { proposals, waiting: proposals.length })
}

/** 從待確認清單拿掉。套用前先拿掉：兩台裝置同時按，只有一台會成功，不會套用兩次 */
export async function takeProposal(id: string): Promise<void> {
    await post('/api/mcp?action=take', { id })
    connectorState.proposals = connectorState.proposals.filter(p => p.id !== id)
    connectorState.waiting = connectorState.proposals.length
}
