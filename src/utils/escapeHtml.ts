const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** 要放進 HTML 字串的文字（例如 Leaflet 的小視窗、圖釘）一律先經過這裡，當成純文字顯示 */
export function escapeHtml(value: unknown): string {
    return String(value ?? '').replace(/[&<>"']/g, c => ENTITIES[c]!)
}
