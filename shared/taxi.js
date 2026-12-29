/** 給司機看的一句話。App 的計程車卡、口袋書和 LINE 阿琵共用，型別寫在 taxi.d.ts */

/** 照語言代碼主要部分 */
export const TAXI_LINE = {
    ja: 'すみません、ここまでお願いします。',
    ko: '여기로 가 주세요.',
    en: 'Please take me to this address.',
    zh: '請載我到這裡。',
    th: 'กรุณาไปส่งที่นี่',
    vi: 'Làm ơn cho tôi đến địa chỉ này.',
    ms: 'Tolong hantar saya ke alamat ini.',
    fr: 'Conduisez-moi à cette adresse, s’il vous plaît.',
    de: 'Bitte bringen Sie mich zu dieser Adresse.',
    it: 'Mi porti a questo indirizzo, per favore.',
    es: 'Lléveme a esta dirección, por favor.',
}
export const taxiLine = (lang) => TAXI_LINE[lang] || TAXI_LINE.en

/** 目的地代號 → 語言，跟 src/data/destinations.ts 一樣（有測試對照）；沒列的用英文 */
const LANGS = { jp: 'ja', tw: 'zh', kr: 'ko', th: 'th', vn: 'vi', hk: 'zh', my: 'ms', fr: 'fr', de: 'de', it: 'it', es: 'es' }
export const taxiLang = (destinationId) => LANGS[destinationId] || 'en'
