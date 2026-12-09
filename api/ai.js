/**
 * App 提供的 AI：/api/ai?action=status|redeem|generate|admin（實作在 _lib/aiHandler.js）。
 *
 * 這層只做一件事：真正的程式用動態載入，載入失敗（例如 Node 版本太舊、套件沒裝到）時
 * 仍回傳 JSON 說明原因，前端才看得到，不會只顯示「AI 服務錯誤（500）」。
 */
export default async function handler(req, res) {
    let impl
    try {
        impl = (await import('./_lib/aiHandler.js')).default
    } catch (e) {
        const message = String(e?.message || e).replace(/AIza[0-9A-Za-z_-]{20,}/g, '***').slice(0, 200)
        console.error('AI handler failed to load:', message)
        const node = process.versions?.node || '?'
        const hint = Number(node.split('.')[0]) < 22
            ? `Vercel 的 Node.js 版本是 ${node}，需要 22 以上，建議 24.x（package.json 的 engines 已指定 24.x；若被 Project Settings 覆寫，到 Build and Deployment → Node.js Version 改成 24.x 後重新部署）`
            : `伺服器程式載入失敗：${message}`
        res.setHeader('Cache-Control', 'no-store')
        return res.status(500).json({ error: 'load_failed', message: hint })
    }
    return impl(req, res)
}
