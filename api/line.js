/**
 * LINE 阿琵：/api/line（實作在 _lib/lineHandler.js）。
 * 用 Web 標準的 Request，才拿得到驗簽章要用的原始內容；動態載入的理由跟 api/ai.js 一樣。
 */
export async function POST(request) {
    let impl
    try {
        impl = (await import('./_lib/lineHandler.js')).default
    } catch (e) {
        const message = String(e?.message || e).slice(0, 200)
        console.error('line handler failed to load:', message)
        return Response.json({ error: 'load_failed', message: `伺服器程式載入失敗：${message}` }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
    }
    return impl(request)
}
