import { stopMapUrl } from '../../shared/mapLink'
export { mapSiteUrl, placeQuery, stopMapUrl } from '../../shared/mapLink'

/** 同一個地點，請 Google 地圖網頁用英文顯示。短網址加不了；手機裝了 Google 地圖的話，照 App 自己的語言 */
export function englishMapUrl(e: Parameters<typeof stopMapUrl>[0]): string {
    const u = new URL(stopMapUrl(e))
    if (/(^|\.)google\./.test(u.hostname)) u.searchParams.set('hl', 'en')
    return u.toString()
}
