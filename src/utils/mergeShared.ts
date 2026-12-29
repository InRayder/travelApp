/**
 * 「一起記」的合併：大家同時改同一份 JSON 時，各自改的都留下。
 * base 是分開前的樣子，mine 是我改的，theirs 是別人改的。
 * - 物件一欄一欄合；清單裡每一筆有 id 就一筆一筆合；純文字、數字的清單當成一組勾選（各自加的、拿掉的都算）
 * - 同一格兩邊都改，留 mine（呼叫時 mine 是比較晚送到的）
 * - 一邊刪掉、一邊改過，留改過的，不讓別人剛記的東西不見
 */
type Json = unknown
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const isObj = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v)

/** 不管欄位順序，內容一樣就算一樣 */
export function same(a: Json, b: Json): boolean {
    if (a === b) return true
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
    if (!isObj(a) || !isObj(b)) return false
    const k = Object.keys(a)
    return k.length === Object.keys(b).length && k.every(x => has(b, x) && same(a[x], b[x]))
}

const idOf = (v: Json) => isObj(v) && (typeof v.id === 'string' || typeof v.id === 'number') ? `${typeof v.id}:${v.id}` : ''
/** 每一筆都有 id、而且不重複 */
const keyed = (l: Json[]) => l.every(idOf) && new Set(l.map(idOf)).size === l.length
const plain = (l: Json[]) => l.every(v => v === null || typeof v !== 'object') && new Set(l).size === l.length

/** 順序照 theirs，我新加的放在我這邊的前一筆後面 */
export function place<T>(theirs: T[], mine: T[], wanted: Set<T>): T[] {
    const out = theirs.filter(k => wanted.has(k)), placed = new Set(out)
    mine.forEach((k, i) => {
        if (!wanted.has(k) || placed.has(k)) return
        let at = 0
        for (let j = i - 1; j >= 0; j--) if (placed.has(mine[j])) { at = out.indexOf(mine[j]) + 1; break }
        out.splice(at, 0, k)
        placed.add(k)
    })
    return out
}

export function merge3(base: Json, mine: Json, theirs: Json): Json {
    if (same(mine, theirs) || same(base, theirs)) return mine
    if (same(base, mine)) return theirs
    // null 是頁面還沒存過東西
    if (mine === undefined || mine === null) return theirs
    if (theirs === undefined || theirs === null) return mine
    if (isObj(mine) && isObj(theirs)) {
        const b = isObj(base) ? base : {}, get = (o: Record<string, Json>, k: string) => has(o, k) ? o[k] : undefined
        return Object.fromEntries([...new Set([...Object.keys(theirs), ...Object.keys(mine)])].flatMap(k => {
            const v = merge3(get(b, k), get(mine, k), get(theirs, k))
            return v === undefined ? [] : [[k, v]]
        }))
    }
    if (Array.isArray(mine) && Array.isArray(theirs)) {
        const b = Array.isArray(base) ? base : []
        if (plain(mine) && plain(theirs)) {
            const was = new Set(b), m = new Set(mine), t = new Set(theirs)
            return place(theirs, mine, new Set([...theirs, ...mine].filter(v => was.has(v) ? m.has(v) && t.has(v) : true)))
        }
        if (keyed(mine) && keyed(theirs)) {
            const map = (l: Json[]) => new Map(l.map(v => [idOf(v), v]))
            const bm = map(keyed(b) ? b : []), mm = map(mine), tm = map(theirs), out = new Map<string, Json>()
            for (const k of new Set([...tm.keys(), ...mm.keys()])) {
                const v = merge3(bm.get(k), mm.get(k), tm.get(k))
                if (v !== undefined) out.set(k, v)
            }
            return place([...tm.keys()], [...mm.keys()], new Set(out.keys())).map(k => out.get(k))
        }
    }
    return mine
}
