/** 這台手機用哪個錢包放登機證；平板和電腦沒有，回傳空字串 */
export type Wallet = '' | 'Apple' | 'Google'
export function walletOf(ua: string): Wallet {
    if (/iPhone|iPod/.test(ua)) return 'Apple'
    // Android 平板的瀏覽器不會寫「Mobile」
    return /Android/.test(ua) && /Mobile/.test(ua) ? 'Google' : ''
}
