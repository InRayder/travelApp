/**
 * AI 聊天 App 連接器的登入授權：/api/oauth?action=…（實作在 _lib/oauthHandler.js）。
 * vercel.json 把 /.well-known/oauth-* 和 /api/oauth/… 也導到這裡。動態載入的理由跟 api/ai.js 一樣。
 */
async function handler(request) {
    let impl
    try {
        impl = (await import('./_lib/oauthHandler.js')).default
    } catch (e) {
        const message = String(e?.message || e).slice(0, 200)
        console.error('oauth handler failed to load:', message)
        return Response.json({ error: 'server_error', message: `伺服器程式載入失敗：${message}` }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
    }
    return impl(request)
}
export { handler as GET, handler as POST }
