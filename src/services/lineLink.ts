/** LINE 阿琵（/api/line）：用一次性代碼把 LINE 連到這個帳號，以及在 LINE 傳來、還沒處理的檔案和連結 */
import { computed, reactive } from 'vue'
import { getFirebase, isCloudConfigured } from './firebase'

/** 這個帳號連過 LINE：打開 App 時才去問有沒有新東西，沒連過的不用多打一次 */
const KEY = 'easy_trip_line_linked_v1'

export interface LineItem {
    id: string
    kind: 'pdf' | 'ics' | 'image' | 'link'
    name: string
    url: string
    text: string
    at: number
    seen: boolean
}

/** 能問行程的 LINE 群組：我指定的，和旅伴把我的行程開給它看的（by 是誰開的，我自己開的是空的） */
export interface LineGroup { id: string; name: string; trip: string; by: string; createdAt: number; /** 每天早上主動傳早報 */ morning?: boolean }

interface LineStatus {
    /** 管理者有沒有設定好 LINE 官方帳號；沒有就不顯示入口 */
    ready: boolean
    link: { name: string; createdAt: number; usedAt: number } | null
    groups: LineGroup[]
    items: LineItem[]
}

export interface LineCode { code: string; expiresAt: number; botId: string }

const empty = (): LineStatus & { loaded: boolean } => ({ loaded: false, ready: false, link: null, groups: [], items: [] })
export const lineState = reactive(empty())
export const unseenItems = computed(() => lineState.items.filter(i => !i.seen).length)
export const wasLinked = () => localStorage.getItem(KEY) === '1'

export function forgetLine() {
    Object.assign(lineState, empty())
    localStorage.removeItem(KEY)
}

async function post(action: string, body: unknown = {}): Promise<Response> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，不能連接 LINE')
    const { auth } = await getFirebase()
    const user = auth.currentUser
    if (!user) throw new Error('請先在「帳號與同步」登入')
    const res = await fetch(`/api/line?action=${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || `LINE 服務錯誤（${res.status}）`)
    return res
}

export async function loadLine(): Promise<void> {
    if (!isCloudConfigured) return
    const { ready, link, groups = [], items } = await (await post('status')).json() as LineStatus
    Object.assign(lineState, { ready, link, groups, items, loaded: true })
    if (link) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
}

export async function createCode(): Promise<LineCode> {
    return (await post('code', { homeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })).json()
}

/** 中斷；伺服器上還沒處理的東西、自己指定過的群組也一起清掉 */
export async function unlinkLine(): Promise<void> {
    await post('unlink')
    lineState.link = null
    lineState.groups = lineState.groups.filter(g => g.by)
    lineState.items = []
    localStorage.removeItem(KEY)
}

/** 不再給這個群組看行程 */
export async function removeLineGroup(id: string): Promise<void> {
    await post('ungroup', { id })
    lineState.groups = lineState.groups.filter(g => g.id !== id)
}

export const addFriendUrl = (botId: string) => `https://line.me/R/ti/p/${encodeURIComponent(botId)}`
/** 打開和阿琵的聊天室，代碼已經打好，按傳送就好 */
export const sendCodeUrl = (botId: string, code: string) => `https://line.me/R/oaMessage/${encodeURIComponent(botId)}/?${encodeURIComponent(`連接 ${code}`)}`

const TYPES = { pdf: ['application/pdf', '訂單.pdf'], ics: ['text/calendar', '行程.ics'], image: ['image/jpeg', '截圖.jpg'] }

/** 從 LINE 取回檔案 */
export async function fetchLineFile(item: LineItem): Promise<File> {
    const [type, name] = TYPES[item.kind as keyof typeof TYPES]
    return new File([await (await post('file', { id: item.id })).blob()], item.name || name, { type })
}

export async function markSeen(item: LineItem): Promise<void> {
    if (item.seen) return
    item.seen = true
    await post('seen', { id: item.id })
}

export async function removeLineItem(id: string): Promise<void> {
    await post('remove', { id })
    lineState.items = lineState.items.filter(i => i.id !== id)
}
