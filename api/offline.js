/**
 * 邀請連結的離線版：/api/offline?code=…（實作在 _lib/offlineHandler.js）。
 * 跟 api/calendar.js 一樣用動態載入，載入失敗時仍回傳 JSON 說明原因。
 */
export default async function handler(req, res) {
    let impl
    try {
        impl = (await import('./_lib/offlineHandler.js')).default
    } catch (e) {
        const message = String(e?.message || e).slice(0, 200)
        console.error('offline handler failed to load:', message)
        res.setHeader('Cache-Control', 'no-store')
        return res.status(500).json({ error: 'load_failed', message: `伺服器程式載入失敗：${message}` })
    }
    return impl(req, res)
}
