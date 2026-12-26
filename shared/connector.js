/**
 * AI 聊天 App（Claude、ChatGPT、Grok、Grok Bot）的連接器：授權頁（src/components/connector/ConnectorConsent.vue）和伺服器（api/_lib/oauthHandler.js）共用的檢查。
 * 純 JS，型別寫在 connector.d.ts。
 */

/** 連接器的網址路徑；使用者在聊天 App 填的就是「網站網址＋這個」 */
export const MCP_PATH = '/api/mcp'

/**
 * 聊天 App 能要的權限。之後要多一種（例如 0.12 的「我的頁面」）就加在這裡，
 * 再到 api/_lib/mcpTools.js 加上標了這個權限的工具；已經連好的人用到時，會再請他同意一次。
 */
export const SCOPES = { read: 'trips:read', propose: 'trips:propose' }
export const ALL_SCOPES = Object.values(SCOPES)

/**
 * 能連的聊天 App。授權碼只會送到這裡列的網址，所以不用去抓 client_id 指到的文件：
 * - claude：claude.ai 的固定網址（網頁、電腦版、手機 App 都是這個）
 * - code：Claude Code 在自己電腦上開的網址，埠號每次不同
 * - chatgpt：固定網址，或每個連接器自己的編號
 * - grok：固定網址；它沒有自己的 client_id，要先來註冊（見 registerClient）
 * - grokbot：和 Grok 分開連。它走 Cursor 的登入服務，註冊時一次送雲端和電腦版兩個網址，自稱 Cursor
 * https://claude.com/docs/connectors/building/authentication.md 、https://developers.openai.com/plugins/build/auth.md 、https://docs.x.com/x-ads-api/mcp 、https://docs.grok.com/build/agents-window/mcp
 */
const CLAUDE = /^https:\/\/claude\.(ai|com)\/[A-Za-z0-9/_.-]{1,200}$/
const CLIENTS = [
    { kind: 'claude', id: CLAUDE, back: /^https:\/\/claude\.(ai|com)\/api\/mcp\/auth_callback$/ },
    { kind: 'code', id: CLAUDE, back: /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/callback$/ },
    {
        kind: 'chatgpt', id: /^https:\/\/chatgpt\.com\/oauth\/([A-Za-z0-9_-]{1,100}\/)?client\.json$/,
        back: /^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]{1,100})$/,
    },
    { kind: 'grok', id: /^grok$/, back: /^https:\/\/grok\.com\/(connectors-oauth-exchange-code\/?|connectors\/oauth\/callback)$/ },
    {
        kind: 'grokbot', id: /^(grokbot|https:\/\/cursor\.com\/oauth\/mcp-client\.json)$/,
        back: /^(https:\/\/www\.cursor\.com\/agents\/mcp\/oauth\/callback|http:\/\/localhost:8787\/callback)$/,
    },
]
export const APP_NAMES = { claude: 'Claude', code: 'Claude Code', chatgpt: 'ChatGPT', grok: 'Grok', grokbot: 'Grok Bot' }

/** 是哪一個 App；不認得回 null */
export function clientKind(clientId, redirectUri) {
    return CLIENTS.find(c => c.id.test(String(clientId || '')) && c.back.test(String(redirectUri || '')))?.kind || null
}

/** 註冊時每個 App 固定拿到的 client_id */
const CLIENT_IDS = { claude: 'https://claude.ai/oauth/mcp-oauth-client-metadata', chatgpt: 'https://chatgpt.com/oauth/client.json', grok: 'grok', grokbot: 'grokbot' }

/**
 * 給只會「自動註冊」（RFC 7591）的 App 用。不是真的開放註冊：回呼網址全部都要是上面列的同一個 App，
 * 才回那個 App 固定的 client_id，什麼都不存。不認得回 null。
 */
export function registerClient(redirectUris) {
    if (!Array.isArray(redirectUris) || !redirectUris.length || redirectUris.length > 10) return null
    const kind = Object.keys(CLIENT_IDS).find(k => redirectUris.every(u => clientKind(CLIENT_IDS[k], u) === k))
    return kind ? { client_id: CLIENT_IDS[kind], client_name: APP_NAMES[kind], redirect_uris: redirectUris } : null
}

const noSlash = (u) => String(u || '').replace(/\/+$/, '')

/**
 * 檢查授權網址上的參數。
 * 通過回傳整理好的內容；不通過回傳 { error }，這時不能導回對方給的網址。
 */
export function readAuthRequest(q, origin) {
    const s = (k) => typeof q?.[k] === 'string' ? q[k] : ''
    const kind = clientKind(s('client_id'), s('redirect_uri'))
    if (!kind) return { error: '只有 Claude、ChatGPT、Grok 和 Grok Bot 能連接，這個網址不是它們開的。' }
    if (s('response_type') !== 'code' || s('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(s('code_challenge')) || s('state').length > 2000)
        return { error: '授權資料不完整。回到剛剛的 App 再按一次「連接」。' }
    const resource = origin + MCP_PATH
    if (s('resource') && noSlash(s('resource')) !== resource) return { error: `填的連接器網址不對，應該是 ${resource}` }
    const asked = s('scope').split(' ').filter(x => ALL_SCOPES.includes(x))
    return {
        kind, resource,
        clientId: s('client_id'), redirectUri: s('redirect_uri'), state: s('state'), challenge: s('code_challenge'),
        // 沒寫要什麼就當作全部；讀行程是最基本的，一定會有
        scopes: ALL_SCOPES.filter(x => x === SCOPES.read || !asked.length || asked.includes(x)),
    }
}

/** 回到聊天 App 的網址。iss 讓對方確認是這個網站回的（RFC 9207） */
export function callbackUrl(req, origin, params) {
    const url = new URL(req.redirectUri)
    for (const [k, v] of Object.entries({ ...params, ...(req.state ? { state: req.state } : {}), iss: origin })) url.searchParams.set(k, v)
    return url.toString()
}
