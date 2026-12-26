/**
 * AI 聊天 App 的連接器：/api/mcp（實作在 _lib/mcpHandler.js）。動態載入的理由跟 api/ai.js 一樣。
 */
async function handler(request) {
    let impl
    try {
        impl = (await import('./_lib/mcpHandler.js')).default
    } catch (e) {
        const message = String(e?.message || e).slice(0, 200)
        console.error('mcp handler failed to load:', message)
        return Response.json({ error: 'server_error', message: `伺服器程式載入失敗：${message}` }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
    }
    return impl(request)
}
export { handler as GET, handler as POST, handler as DELETE }
