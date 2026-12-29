/**
 * 日本氣象廳的警報：座標找市町村、把警報檔整理成看得懂的清單。純函式，App 和之後的推播共用。
 *
 * 這是氣象廳網站自己在用的資料，沒有正式規格，會改版（2026-05-28 就換過一次）。
 * 所以看不懂的代碼要留下來說「有新公告」，對不到地區要當作查不到，都不能當成沒有警報。
 * 河川氾濫（氾濫）用另一個檔、數字和這裡重複，沒有包含在內。
 */

export const JMA = 'https://www.jma.go.jp/bosai'
/** 全國最新一份超過這麼久沒更新，就當作資料停了 */
export const STALE_MS = 24 * 60 * 60_000
/** 海上或海邊的景點：這麼近的市町村都算 */
export const EDGE_KM = 1

/** 代碼 → [種類, 警戒等級]。2 注意報、3 警報、4 危險警報、5 特別警報；對照氣象廳警報頁的程式（2026-12） */
const CODES = {
    '33': ['大雨', 5], '43': ['大雨', 4], '03': ['大雨', 3], '10': ['大雨', 2],
    '39': ['土石災害', 5], '49': ['土石災害', 4], '09': ['土石災害', 3], '29': ['土石災害', 2],
    '38': ['暴潮', 5], '48': ['暴潮', 4], '08': ['暴潮', 3], '19': ['暴潮', 2],
    '35': ['暴風', 5], '05': ['暴風', 3], '15': ['強風', 2],
    '32': ['暴風雪', 5], '02': ['暴風雪', 3], '13': ['風雪', 2],
    '36': ['大雪', 5], '06': ['大雪', 3], '12': ['大雪', 2],
    '37': ['大浪', 5], '07': ['大浪', 3], '16': ['大浪', 2],
    '14': ['打雷', 2], '17': ['融雪', 2], '20': ['濃霧', 2], '21': ['乾燥', 2], '22': ['雪崩', 2],
    '23': ['低溫', 2], '24': ['結霜', 2], '25': ['結冰', 2], '26': ['電線積雪', 2],
}
const LEVELS = { 2: '注意報', 3: '警報', 4: '危險警報', 5: '特別警報' }

const KM_LAT = 111.2
const kmLng = lat => KM_LAT * Math.cos(lat * Math.PI / 180)

/** 用四個角先篩：回傳可能的市町村代碼（含附近 1 公里）。空的就是不在日本 */
export function nearAreas(boxes, lat, lng) {
    const dy = EDGE_KM / KM_LAT, dx = EDGE_KM / kmLng(lat)
    return Object.keys(boxes).filter(k => {
        const { sw, ne } = boxes[k]
        return lat >= sw[0] - dy && lat <= ne[0] + dy && lng >= sw[1] - dx && lng <= ne[1] + dx
    })
}

const ringsOf = shape => (shape?.features || []).flatMap(f => {
    const g = f.geometry
    return g?.type === 'MultiPolygon' ? g.coordinates.flat() : g?.type === 'Polygon' ? g.coordinates : []
})

/** 有洞、分好幾塊的都有，所以全部的邊界一起算奇偶 */
function inside(rings, lat, lng) {
    let odd = false
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[i], [bx, by] = r[j]
        if ((ay > lat) !== (by > lat) && lng < (bx - ax) * (lat - ay) / (by - ay) + ax) odd = !odd
    }
    return odd
}

function edgeKm(rings, lat, lng) {
    const kx = kmLng(lat)
    let best = Infinity
    for (const r of rings) for (let i = 1; i < r.length; i++) {
        const ax = (r[i - 1][0] - lng) * kx, ay = (r[i - 1][1] - lat) * KM_LAT
        const dx = (r[i][0] - lng) * kx - ax, dy = (r[i][1] - lat) * KM_LAT - ay
        const len = dx * dx + dy * dy
        const t = len ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len)) : 0
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
    }
    return best
}

/** shapes：代碼 → 範圍（GeoJSON）。落在哪個市町村；都不在裡面就取 1 公里內的 */
export function areasAt(shapes, lat, lng) {
    const all = Object.entries(shapes).map(([code, s]) => ({ code, rings: ringsOf(s) }))
    const hit = all.filter(a => inside(a.rings, lat, lng))
    return (hit.length ? hit : all.filter(a => edgeKm(a.rings, lat, lng) <= EDGE_KM)).map(a => a.code)
}

/** 市町村 → 發布警報的氣象台（警報檔的檔名），對不到回傳空字串 */
export function officeOf(area, code) {
    const up = area.class15s?.[area.class20s?.[code]?.parent]?.parent
    return area.class10s?.[up]?.parent || ''
}

const landOnlyLower = (kind, level) => (kind.properties || []).some(p => {
    const land = (p.significancyPart?.locals || []).find(l => l.areaName === '陸上')
    return land && Number(land.code) < level * 10
})

/**
 * 一個縣的警報檔裡，某個市町村現在有哪些警報，嚴重的在前面。
 * 檔案分成好幾份（大雨、大雪…各一份），每份都是那一類的最新狀態。
 * 沒有任何一份提到這個市町村時回傳 null：是對不到，不是沒有警報。
 */
export function alertsIn(reports, code) {
    if (!Array.isArray(reports)) return null
    const out = new Map()
    let found = false
    for (const r of reports) {
        const item = r?.warning?.class20Items?.find(i => i.areaCode === code)
        if (!item) continue
        found = true
        for (const k of item.kinds || []) {
            if (!k.code || k.status === '解除') continue
            const known = CODES[k.code]
            const alert = {
                code: k.code,
                level: known ? known[1] : 0,
                name: known ? known[0] + LEVELS[known[1]] : '',
                seaOnly: !!known && landOnlyLower(k, known[1]),
                at: String(r.reportDatetime || ''),
            }
            const old = out.get(k.code)
            if (!old || old.at < alert.at) out.set(k.code, alert)
        }
    }
    return found ? [...out.values()].sort((a, b) => b.level - a.level || a.code.localeCompare(b.code)) : null
}

/** 全國最新一份是什麼時候；超過一天沒更新就不能相信 */
export const isStale = (mapTime, now) => {
    const at = Date.parse(mapTime?.latestControlDatetime || '')
    return !(now - at < STALE_MS)
}

/** 日本大概的範圍；明顯不在的不用下載對照表 */
const maybeJapan = p => p.lat > 20 && p.lat < 46 && p.lng > 122.8 && p.lng < 154.5

/** 一個座標在哪些市町村；空的是不在日本。getOnce(path) 讀不太會變的對照表，查不到要丟錯 */
export async function findAreas(p, getOnce) {
    if (!maybeJapan(p)) return []
    const boxes = await getOnce('common/const/class20relm.json')
    const near = nearAreas(boxes, p.lat, p.lng)
    if (!near.length) return []
    const [table, ...shapes] = await Promise.all([
        getOnce('common/const/area.json'),
        ...near.map(k => getOnce(`common/const/geojson/class20s/${k}.json`)),
    ])
    const codes = areasAt(Object.fromEntries(near.map((k, i) => [k, shapes[i]])), p.lat, p.lng)
    return codes.map(code => {
        const office = officeOf(table, code)
        if (!office) throw new Error('jma area')
        return { code, office, name: table.class20s?.[code]?.name || boxes[code].name }
    })
}

/** 這些市町村現在的警報。failed：有地方沒查到，不能說沒有警報 */
export async function areaAlerts(areas, getJson, now) {
    if (!areas.length) return { areas: [], failed: false }
    const offices = [...new Set(areas.map(a => a.office))]
    const [time, ...files] = await Promise.all([
        getJson('warning/data/r8/map_time.json').catch(() => null),
        ...offices.map(o => getJson(`warning/data/r8/${o}.json`).catch(() => null)),
    ])
    let failed = isStale(time, now)
    const out = areas.flatMap(a => {
        const alerts = alertsIn(files[offices.indexOf(a.office)], a.code)
        if (!alerts) { failed = true; return [] }
        return [{ ...a, alerts }]
    })
    return { areas: out, failed }
}

/** 氣象廳的警報頁，給人看原文 */
export const jmaPage = office => `${JMA}/warning/${office ? `#area_type=offices&area_code=${office}` : ''}`
