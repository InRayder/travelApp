/**
 * 台灣共用 QR Code（TWQR）轉帳碼：台灣的行動銀行 App 掃了會自動帶入收款銀行、帳號（多數銀行也會帶入金額）。
 * 格式：TWQRP://{服務名稱}/158/02/V1?D1=金額×100&D5=銀行代碼&D6=16 位帳號&D10=901
 * 158 是台灣、02 是轉帳、901 是新台幣。財金公司沒有公開規格，這是各家 App 都讀得懂的通用寫法。
 */

/** 從「822 中國信託」「(822)」「822」取出 3 位數銀行代碼 */
export function bankCodeOf(bank?: string): string {
    const m = (bank || '').match(/(?:^|\D)(\d{3})(?:\D|$)/)
    return m ? m[1] : ''
}

/** 帳號只留數字，最多 16 位 */
export function accountDigits(account?: string): string {
    const d = (account || '').replace(/\D/g, '')
    return d.length >= 6 && d.length <= 16 ? d : ''
}

export function canBuildTwqr(bank?: string, account?: string): boolean {
    return Boolean(bankCodeOf(bank) && accountDigits(account))
}

/** amountTwd 是新台幣整數；0 或沒有就不帶金額（讓付款人自己填） */
export function buildTwqrTransfer(bank: string | undefined, account: string | undefined, amountTwd?: number): string {
    const code = bankCodeOf(bank)
    const acct = accountDigits(account)
    if (!code || !acct) return ''
    const params: string[] = []
    const amt = Math.round(amountTwd || 0)
    if (amt > 0) params.push(`D1=${amt * 100}`)
    params.push(`D5=${code}`, `D6=${acct.padStart(16, '0')}`, 'D10=901')
    return `TWQRP://${code}NTTransfer/158/02/V1?${params.join('&')}`
}
