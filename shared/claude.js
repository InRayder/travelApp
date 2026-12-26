/**
 * Claude 連接器：授權頁（src/components/claude/ClaudeConsent.vue）和伺服器（api/_lib/oauthHandler.js）共用的檢查。
 * 純 JS，型別寫在 claude.d.ts。
 */

/** 連接器的網址路徑；使用者在 Claude 填的就是「網站網址＋這個」 */
export const MCP_PATH = '/api/mcp'

/**
 * Claude 能要的權限。之後要多一種（例如 0.12 的「我的頁面」）就加在這裡，
 * 再到 api/_lib/mcpTools.js 加上標了這個權限的工具；已經連好的人用到時，Claude 會再請他同意一次。
 */
export const SCOPES = { read: 'trips:read', propose: 'trips:propose' }
export const ALL_SCOPES = Object.values(SCOPES)

/**
 * 只讓 Claude 連。授權碼只會送到這兩種地方，所以不用去抓 client_id 指到的文件：
 * - web：claude.ai 的固定網址（網頁、電腦版、手機 App 都是這個）
 * - code：Claude Code 在自己電腦上開的網址，埠號每次不同
 * https://claude.com/docs/connectors/building/authentication.md
 */
const CLIENT_ID = /^https:\/\/claude\.(ai|com)\/[A-Za-z0-9/_.-]{1,200}$/
const WEB_CALLBACKS = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback']
const LOCAL_CALLBACK = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/callback$/

/** 是哪一種 Claude；不認得回 null */
export function clientKind(clientId, redirectUri) {
    if (!CLIENT_ID.test(String(clientId || ''))) return null
    if (WEB_CALLBACKS.includes(redirectUri)) return 'web'
    return LOCAL_CALLBACK.test(String(redirectUri || '')) ? 'code' : null
}

const noSlash = (u) => String(u || '').replace(/\/+$/, '')

/**
 * 檢查授權網址上的參數。
 * 通過回傳整理好的內容；不通過回傳 { error }，這時不能導回對方給的網址。
 */
export function readAuthRequest(q, origin) {
    const s = (k) => typeof q?.[k] === 'string' ? q[k] : ''
    const kind = clientKind(s('client_id'), s('redirect_uri'))
    if (!kind) return { error: '這不是 Claude 開的授權頁，所以不能連接。' }
    if (s('response_type') !== 'code' || s('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(s('code_challenge')) || s('state').length > 2000)
        return { error: '授權資料不完整。回到 Claude 再按一次「連接」。' }
    const resource = origin + MCP_PATH
    if (s('resource') && noSlash(s('resource')) !== resource) return { error: `Claude 裡填的網址不對，應該是 ${resource}` }
    const asked = s('scope').split(' ').filter(x => ALL_SCOPES.includes(x))
    return {
        kind, resource,
        clientId: s('client_id'), redirectUri: s('redirect_uri'), state: s('state'), challenge: s('code_challenge'),
        // 沒寫要什麼就當作全部；讀行程是最基本的，一定會有
        scopes: ALL_SCOPES.filter(x => x === SCOPES.read || !asked.length || asked.includes(x)),
    }
}

/** 回到 Claude 的網址。iss 讓 Claude 確認是這個網站回的（RFC 9207） */
export function callbackUrl(req, origin, params) {
    const url = new URL(req.redirectUri)
    for (const [k, v] of Object.entries({ ...params, ...(req.state ? { state: req.state } : {}), iss: origin })) url.searchParams.set(k, v)
    return url.toString()
}
