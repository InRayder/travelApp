import type { CloudDoc } from '../stores/tripCore/cloudDocs'
import { useNotificationStore } from '../stores/notification'
import type { TripClash } from '../utils/tripMerge'

/** 行程、清單、攻略兩個人都改過：合好之後跟使用者說一聲 */
const LABELS: Record<string, string> = {
    title: '名稱', name: '名稱', text: '文字', time: '時間', location: '地點', cost: '費用', transports: '交通', category: '類別', booking: '預訂', status: '狀態',
    link: '連結', startDate: '出發日', total: '總預算', currency: '幣別', rate: '匯率', price: '票價', lastTrain: '末班車', highlight: '亮點', owner: '誰帶', today: '今天頁標籤', destination: '目的地', days: '可用天數'
}
const short = (v: unknown) => (typeof v === 'string' && v.trim() && v.length <= 24 && !v.startsWith('http')) || typeof v === 'number' ? String(v) : ''

/** 文件路徑 → 使用者看得懂的地方 */
export function whereOf(rel: string, doc?: CloudDoc): string {
    if (rel === 'trip') return '行程資訊或備案'
    if (rel.startsWith('days/')) return `Day ${parseInt(rel.slice(6), 10) + 1}`
    const name = String(doc?.name || doc?.title || doc?._key || '')
    return (rel.startsWith('checklists/') ? '清單' : rel.startsWith('guides/') ? '攻略' : '票券') + (name ? `「${name}」` : '')
}

export function clashText(c: TripClash, who: string, doc?: CloudDoc): string {
    const label = LABELS[c.key] || '內容', mine = short(c.mine), theirs = short(c.theirs)
    const what = c.name ? `「${c.name}」的${label}` : `${whereOf(c.rel, doc)}的${label}`
    return `你和${who}都改了${what}，先留後送出的${mine ? ` ${mine}` : ''}（你改的）。${theirs ? `${who}填的是 ${theirs}。` : `要用${who}的，跟對方確認後再改一次。`}`
}

export function tellMerged(who: string, places: string[], clashes: TripClash[], docs: Record<string, CloudDoc>) {
    const add = useNotificationStore().add
    if (!clashes.length) {
        if (places.length) add(`${who}剛剛也改了${places.length > 2 ? `${places.slice(0, 2).join('、')}等 ${places.length} 個地方` : places.join('、')}，兩邊的修改都留下了`, 'success', 6000)
        return
    }
    for (const c of clashes.slice(0, 3)) add(clashText(c, who, docs[c.rel]), 'warning', 12000)
    if (clashes.length > 3) add(`還有 ${clashes.length - 3} 個地方你和${who}都改過，先留你改的`, 'warning', 12000)
}
