/**
 * Gemini 搭配 Google 搜尋時的來源（伺服器 /api/ai 與前端直接呼叫共用）。
 * Google 的條款要求：顯示搜尋得到的結果時，要一起顯示 Google 的搜尋建議；
 * 結果只給提問的本人看，不能快取或用程式去打開來源連結。所以這裡只整理，不存檔也不連線。
 */
const MAX_SOURCES = 12
const MAX_HTML = 60_000

/** 從 generateContent 的回應取出來源與搜尋建議；沒用到搜尋回傳 null */
export function groundingOf(result) {
    const meta = result?.candidates?.[0]?.groundingMetadata
    if (!meta) return null
    const sources = []
    const seen = new Set()
    for (const c of meta.groundingChunks || []) {
        const url = String(c?.web?.uri || '')
        if (!url.startsWith('https://') || seen.has(url)) continue
        seen.add(url)
        sources.push({ url, title: String(c.web.title || '').slice(0, 120) })
        if (sources.length >= MAX_SOURCES) break
    }
    const html = String(meta.searchEntryPoint?.renderedContent || '')
    // 不能改寫 Google 給的內容，太長就整段不要
    const suggestions = html.length <= MAX_HTML ? html : ''
    if (!sources.length && !suggestions) return null
    return { sources, suggestions }
}
