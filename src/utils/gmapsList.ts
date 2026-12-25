/**
 * 讀 Google 地圖的清單：從 Google 匯出（takeout.google.com）拿到的 zip、csv、json。
 * 全部在這台裝置上讀，檔案不上傳，也不連 Google。
 *   已儲存/清單名稱.csv：標題、附註、網址（欄名跟著帳號語言，所以看內容不看欄名）
 *   地圖（您的地點）/已儲存的地點.json：加星號的地點，GeoJSON
 */
import { parseLatLngFromMapsUrl } from './eventForm'
import { pointFromFeatureId } from './gmapsPoint'

export interface GmapsPlace { name: string; note?: string; lat?: number; lng?: number; /** 打開 Google 地圖上的那一頁 */ mapUrl?: string }
export interface GmapsList { name: string; places: GmapsPlace[] }

export const MAX_IMPORT = 200
const MAX_ZIP_ENTRY = 20 * 1024 * 1024

function parseCsv(text: string): string[][] {
    const rows: string[][] = []
    let row: string[] = [], cell = '', quoted = false
    for (let i = 0; i < text.length; i++) {
        const c = text[i]
        if (quoted) {
            if (c !== '"') cell += c
            else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false
        } else if (c === '"') quoted = true
        else if (c === ',') { row.push(cell); cell = '' } else if (c === '\n') { rows.push([...row, cell]); row = []; cell = '' } else if (c !== '\r') cell += c
    }
    if (cell || row.length) rows.push([...row, cell])
    return rows
}

const MAPS_URL = /^https?:\/\/(?:(?:www\.|maps\.)?google\.(?:com|[a-z]{2})(?:\.[a-z]{2})?\/(?:maps|\?)|maps\.app\.goo\.gl\/)/i
const nameFromUrl = (url: string) => { try { return decodeURIComponent(/\/place\/([^/@?]+)/.exec(url)?.[1] || '').replace(/\+/g, ' ').trim() } catch { return '' } }
const place = (title: string, note: string, url: string, at?: { lat: number; lng: number } | null): GmapsPlace => {
    const p = at || parseLatLngFromMapsUrl(url) || pointFromFeatureId(url)
    return { name: (title.trim() || nameFromUrl(url) || '地圖上的點').slice(0, 60), ...(note.trim() ? { note: note.trim().slice(0, 200) } : {}), ...(p ? { lat: p.lat, lng: p.lng } : {}), ...(MAPS_URL.test(url) ? { mapUrl: url.replace(/^http:/i, 'https:') } : {}) }
}

/** 一份 csv 是一張清單；裡面也會有存起來的網頁和圖片，只留地圖上的地點 */
export function parseListCsv(text: string): GmapsPlace[] {
    return parseCsv(text.replace(/^\uFEFF/, '')).flatMap(r => {
        const at = r.findIndex(c => MAPS_URL.test(c.trim()))
        return at < 1 ? [] : [place(r[0], at > 1 ? r[1] : '', r[at].trim())]
    })
}

/** 加星號的地點（GeoJSON） */
export function parseStarredJson(text: string): GmapsPlace[] {
    let raw: any
    try { raw = JSON.parse(text) } catch { return [] }
    if (!Array.isArray(raw?.features)) return []
    return raw.features.flatMap((f: any) => {
        const p = f?.properties || {}, url = String(p.google_maps_url || p['Google Maps URL'] || ''), loc = p.location || p.Location || {}
        const [lng, lat] = (f?.geometry?.coordinates || []).map(Number)
        // 同一個資料夾裡還有自己寫的評論、住家和公司的地址，那些不是清單
        if (!url || 'review_text_published' in p || 'five_star_rating_published' in p) return []
        const title = String(loc.name || loc['Business Name'] || p.Title || '')
        // 沒有名字又是 0,0 的是壞掉的紀錄
        const ok = Number.isFinite(lat) && Number.isFinite(lng) && !!(lat || lng)
        return title || ok ? [place(title, '', url, ok ? { lat, lng } : null)] : []
    })
}

/** 只讀需要的檔案：從 zip 最後面的目錄找，不用整包解開 */
async function unzip(file: Blob, wanted: (name: string) => boolean): Promise<{ name: string; text: string }[]> {
    const tailAt = Math.max(0, file.size - 65_557), tail = new DataView(await file.slice(tailAt).arrayBuffer())
    let end = tail.byteLength - 22
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--
    if (end < 0) throw new Error('這個壓縮檔打不開，重新下載一次試試')
    const size = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true)
    const dir = new DataView(await file.slice(start, start + size).arrayBuffer()), out: { name: string; text: string }[] = []
    for (let p = 0; p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50;) {
        const method = dir.getUint16(p + 10, true), packed = dir.getUint32(p + 20, true), full = dir.getUint32(p + 24, true)
        const n = dir.getUint16(p + 28, true), skip = dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true), at = dir.getUint32(p + 42, true)
        const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, n))
        p += 46 + n + skip
        if (!wanted(name) || full > MAX_ZIP_ENTRY || (method !== 0 && method !== 8)) continue
        const head = new DataView(await file.slice(at, at + 30).arrayBuffer())
        const from = at + 30 + head.getUint16(26, true) + head.getUint16(28, true), body = file.slice(from, from + packed)
        const stream = method ? body.stream().pipeThrough(new DecompressionStream('deflate-raw')) : body.stream()
        out.push({ name, text: await new Response(stream).text() })
    }
    return out
}

const baseName = (path: string) => path.split('/').pop()!.replace(/\.(csv|json)$/i, '').normalize('NFC')
/** 選到的檔案（一個 zip，或解開後的幾個 csv、json）→ 有地點的清單 */
export async function readGmapsFiles(files: File[]): Promise<GmapsList[]> {
    const lists: GmapsList[] = []
    for (const file of files) {
        const wanted = (n: string) => /\.(csv|json)$/i.test(n)
        const docs = /\.zip$/i.test(file.name) || /zip/.test(file.type) ? await unzip(file, wanted) : wanted(file.name) || /csv|json|text/.test(file.type) ? [{ name: file.name, text: await file.text() }] : []
        for (const d of docs) {
            const seen = new Set<string>(), json = /\.json$/i.test(d.name)
            const places = (json ? parseStarredJson(d.text) : parseListCsv(d.text)).filter(p => { const k = `${p.name}|${p.lat?.toFixed(3)}`; return !seen.has(k) && !!seen.add(k) })
            if (places.length) lists.push({ name: json ? '已加星號的地點' : baseName(d.name), places })
        }
    }
    return lists.sort((a, b) => b.places.length - a.places.length)
}
