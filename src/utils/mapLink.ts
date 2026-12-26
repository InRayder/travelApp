import { webUrl } from './discounts'

const GOOGLE = /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/

/** Naver、Kakao、Apple 地圖。naver.me、kko.to 是短網址，不一定連到地圖，所以不收 */
const OTHERS = ['map.naver.com', 'm.map.naver.com', 'map.kakao.com', 'm.map.kakao.com', 'place.map.kakao.com', 'maps.apple.com', 'maps.apple']

/** 只收地圖網站的網址，回傳可以點的 https 網址；其他網站（包含 Google 的轉址頁）回傳空字串 */
export function mapSiteUrl(v: unknown): string {
    const safe = webUrl(v)
    if (!safe) return ''
    const u = new URL(safe)
    if (u.username || u.password || u.port) return ''
    u.protocol = 'https:'
    const { hostname: host, pathname: path } = u
    const isMap = OTHERS.includes(host) || (host === 'maps.app.goo.gl' ? path.length > 1
        : host === 'goo.gl' ? path.startsWith('/maps/')
            : GOOGLE.test(host) && (/^\/maps(\/|$)/.test(path) || (path === '/' && (host.startsWith('maps.') || u.searchParams.has('cid')))))
    return isMap ? u.toString() : ''
}

/** 一站的「導航」：有存地圖連結就用，沒有就用地點或站名搜尋 */
export const stopMapUrl = (e: { mapUrl?: string; location?: string; title?: string }): string =>
    mapSiteUrl(e.mapUrl) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location || e.title || '')}`
