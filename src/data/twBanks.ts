/** 台灣常用銀行代碼（轉帳用的 3 位數金融機構代碼） */
export interface TwBank { code: string; name: string; alias?: string }

export const TW_BANKS: TwBank[] = [
    { code: '004', name: '臺灣銀行', alias: '台灣銀行 台銀' },
    { code: '005', name: '臺灣土地銀行', alias: '土地銀行 土銀' },
    { code: '006', name: '合作金庫', alias: '合庫' },
    { code: '007', name: '第一銀行', alias: '一銀' },
    { code: '008', name: '華南銀行', alias: '華銀' },
    { code: '009', name: '彰化銀行', alias: '彰銀' },
    { code: '011', name: '上海商業儲蓄銀行', alias: '上海銀行' },
    { code: '012', name: '台北富邦銀行', alias: '富邦' },
    { code: '013', name: '國泰世華銀行', alias: '國泰' },
    { code: '016', name: '高雄銀行' },
    { code: '017', name: '兆豐銀行', alias: '兆豐國際' },
    { code: '021', name: '花旗銀行', alias: 'Citi' },
    { code: '048', name: '王道銀行', alias: 'O-Bank' },
    { code: '050', name: '臺灣企銀', alias: '台灣企銀 台企' },
    { code: '052', name: '渣打銀行' },
    { code: '053', name: '台中銀行' },
    { code: '054', name: '京城銀行' },
    { code: '081', name: '滙豐銀行', alias: '匯豐 HSBC' },
    { code: '101', name: '瑞興銀行' },
    { code: '102', name: '華泰銀行' },
    { code: '103', name: '臺灣新光銀行', alias: '新光' },
    { code: '108', name: '陽信銀行' },
    { code: '118', name: '板信銀行' },
    { code: '147', name: '三信銀行' },
    { code: '700', name: '中華郵政', alias: '郵局' },
    { code: '803', name: '聯邦銀行' },
    { code: '805', name: '遠東銀行', alias: '遠銀' },
    { code: '806', name: '元大銀行' },
    { code: '807', name: '永豐銀行' },
    { code: '808', name: '玉山銀行' },
    { code: '809', name: '凱基銀行' },
    { code: '810', name: '星展銀行', alias: 'DBS' },
    { code: '812', name: '台新銀行', alias: 'Richart' },
    { code: '816', name: '安泰銀行' },
    { code: '822', name: '中國信託', alias: '中信' },
    { code: '823', name: '將來銀行', alias: 'NEXT BANK' },
    { code: '824', name: '連線銀行', alias: 'LINE Bank' },
    { code: '826', name: '樂天銀行', alias: 'Rakuten' }
]

export const bankText = (b: TwBank) => `${b.code} ${b.name}`

/** 用代碼、名稱或別名篩選 */
export function searchBanks(q: string): TwBank[] {
    const s = q.trim().toLowerCase().replace(/臺/g, '台')
    if (!s) return TW_BANKS
    return TW_BANKS.filter(b => `${b.code} ${b.name} ${b.alias || ''}`.toLowerCase().replace(/臺/g, '台').includes(s))
}
