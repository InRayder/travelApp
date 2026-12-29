/**
 * 一站在外面的地圖怎麼開。App（src/utils/mapLink.ts）和 LINE 阿琵（api/_lib/lineCore.js）共用。
 * 純 JS、不依賴其他檔案，型別寫在 mapLink.d.ts。
 *
 * 順序：存好的地圖連結 → 自己填的「地圖上的名稱」→ 地點 → 站名。
 * 經緯度只用來放圖釘：用它開 Google 地圖只看得到數字，不知道是哪裡。什麼名稱都沒有才用。
 */
const GOOGLE = /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/

/** Naver、Kakao、Apple 地圖。naver.me、kko.to 是短網址，不一定連到地圖，所以不收 */
const OTHERS = ['map.naver.com', 'm.map.naver.com', 'map.kakao.com', 'm.map.kakao.com', 'place.map.kakao.com', 'maps.apple.com', 'maps.apple']

/** 只收地圖網站的網址，回傳可以點的 https 網址；其他網站（包含 Google 的轉址頁）回傳空字串 */
export function mapSiteUrl(v) {
    const raw = String(v ?? '').trim()
    let u
    try { u = new URL(/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(raw) ? `https://${raw}` : raw) } catch { return '' }
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || u.port) return ''
    u.protocol = 'https:'
    const { hostname: host, pathname: path } = u
    const isMap = OTHERS.includes(host) || (host === 'maps.app.goo.gl' ? path.length > 1
        : host === 'goo.gl' ? path.startsWith('/maps/')
            : GOOGLE.test(host) && (/^\/maps(\/|$)/.test(path) || (path === '/' && (host.startsWith('maps.') || u.searchParams.has('cid')))))
    return isMap ? u.toString() : ''
}

/** 站名、地點裡順手寫的事，不是地名的一部分 */
const CHORE = '(?:寄放|寄|放|領|取|拿)行李|(?:辦理)?(?:入住|退房)|(?:領|取|還)車|check[ -]?(?:in|out)'
const CHORE_NOTE = new RegExp(`[（(][^）)]*(?:${CHORE})[^）)]*[）)]`, 'gi')
const CHORE_END = new RegExp(`[\\s、，,・:：-]*(?:${CHORE})$`, 'i')
const tidy = (s) => String(s || '').trim().replace(CHORE_NOTE, '').trim().replace(CHORE_END, '').trim()
const tidyTitle = (s) => tidy(String(s || '').replace(/[（(][^）)]*[）)]/g, '').trim().replace(/^(早餐|午餐|晚餐|取車|還車)[：:]/, ''))

/** 完整的 Google 地圖網址裡有店名；放大頭針的點只有座標，不算 */
function nameInLink(url) {
    try {
        const name = decodeURIComponent(/\/maps\/place\/([^/@?]+)/.exec(mapSiteUrl(url))?.[1] || '').replace(/\+/g, ' ').trim()
        return /^[-+\d.,\s°'"′″NSEW]*$/.test(name) ? '' : name
    } catch { return '' }
}

/** 地點只寫到縣市、區（例如「北九州市」）：單獨找會開到整個區，把站名加在前面 */
const AREA = /^[^\d\s]*[市縣県區区郡]$/
const byPlace = (e) => {
    const place = tidy(e.location), title = tidyTitle(e.title)
    return place && AREA.test(place) && title && !place.includes(title) ? `${title} ${place}` : place || title
}

/** 用文字找這一站時要打什麼；路線的起點、終點只能給文字，不能給連結 */
export function placeQuery(e) {
    const name = String(e.mapName || '').trim() || nameInLink(e.mapUrl) || byPlace(e) || String(e.location || e.title || '').trim()
    return name.slice(0, 200) || (Number.isFinite(e.lat) && Number.isFinite(e.lng) ? `${e.lat},${e.lng}` : '')
}

/** 看這一站在哪：有存地圖連結就用，沒有就用名稱搜尋 */
export const stopMapUrl = (e) =>
    mapSiteUrl(e.mapUrl) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery(e))}`
