/**
 * 阿琵抽籤：籤筒裡有哪些地方。App（src/components/lot）和 LINE 阿琵（api/_lib/lineHandler.js）共用。
 * 純 JS、不依賴其他檔案，型別寫在 lots.d.ts。只給名稱、地點和位置，花費、備註這些不會拿出來。
 */
export const LOT_KINDS = ['meal', 'cafe', 'spot']

const CAFE = /咖啡|珈琲|喫茶|caf[eé]|coffee|甜[點品]|蛋糕|鬆餅|泡芙|可麗[露餅]|冰淇淋|刨冰|剉冰|豆花|下午茶|布丁|大福|麵包|パン屋|パフェ|patisserie|bakery|dessert|카페|커피/i
const MOVING = ['flight', 'transport']

/** 攻略沒有存分類，看圖示：吃的、買的、住的，其他當景點 */
export function iconCategory(icon) {
    const i = String(icon || '')
    if (/utensils|bowl|mug|beer|burger|pizza|fish|ice-cream|wine/.test(i)) return 'food'
    if (/bag|cart|store|shop/.test(i)) return 'shop'
    return /hotel|bed/.test(i) ? 'stay' : 'fun'
}

function kindOf(title, category, icon, dish) {
    if (category === 'stay' || MOVING.includes(category)) return ''
    if (category !== 'food') return 'spot'
    return dish === 'cafe' || dish === 'sweet' || /mug|ice-cream/.test(icon || '') || CAFE.test(title) ? 'cafe' : 'meal'
}

const point = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}
const clip = (v) => String(v || '').trim().slice(0, 80)

/** 還沒去、也還沒排進行程的攻略，加上備案。同名的只放一支 */
export function lotPool({ guides, backups, days }) {
    const events = (days || []).flatMap(d => d?.events || []).filter(e => e && !MOVING.includes(e.category))
    const placed = (name) => events.some(e => e.linkedGuide === name || (name.length > 1 && String(e.title || '').includes(name)))
    const out = [], seen = new Set()
    const add = (lot) => {
        if (!lot.title || !lot.kind || seen.has(lot.title) || placed(lot.title)) return
        seen.add(lot.title)
        out.push(lot)
    }
    for (const { key, guide } of guides || []) {
        if (!guide || guide.status === 'visited') continue
        const c = guide.location?.coordinates || [], title = clip(key)
        add({ from: 'guide', id: String(guide.id || key), key, title, place: clip(guide.location?.name), kind: kindOf(title, iconCategory(guide.icon), guide.icon), ...point(c[0], c[1]) })
    }
    for (const e of backups || []) {
        if (!e) continue
        const title = clip(e.title)
        add({ from: 'backup', id: String(e.id || title), key: '', title, place: clip(e.location), kind: kindOf(title, e.category, '', e.dish), ...point(e.lat, e.lng) })
    }
    return out
}

/** 抽一支；avoid 是剛抽過的，還有別支就不重複 */
export function drawLot(lots, avoid = [], random = Math.random) {
    const fresh = lots.filter(l => !avoid.includes(l.id)), from = fresh.length ? fresh : lots
    return from[Math.min(from.length - 1, Math.floor(random() * from.length))] || null
}
