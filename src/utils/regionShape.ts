import type { Region } from './collection'

const SIZE = 48, PAD = 2.5
type Box = [number, number, number, number]
const boxOf = (ring: number[]): Box => {
    const xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2)
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
const join = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
const span = (b: Box) => Math.max(b[2] - b[0], b[3] - b[1])
const area = (b: Box) => (b[2] - b[0]) * (b[3] - b[1])

/** 一個縣市的外形，縮放置中到 48×48。離本島太遠的小島不畫，不然本島會變得很小 */
export function regionPath(r: Region): string {
    const k = Math.cos(r.p[0][1] * Math.PI / 180)
    const rings = r.p.map(p => p.map((v, i) => (i % 2 ? -v : v * k))).map(p => ({ p, box: boxOf(p) })).sort((a, b) => area(b.box) - area(a.box))
    const main = rings[0], keep = [main]
    let box = main.box
    for (const s of rings.slice(1)) {
        const next = join(box, s.box)
        // 大小差不多的島（澎湖、馬祖）都要畫，除非非常遠（東引）；小的只留靠近的
        if (span(next) <= span(main.box) * (area(s.box) > area(main.box) * .3 ? 6 : 1.3)) { keep.push(s); box = next }
    }
    const scale = (SIZE - PAD * 2) / span(box), dx = (SIZE - (box[2] - box[0]) * scale) / 2, dy = (SIZE - (box[3] - box[1]) * scale) / 2
    return keep.map(({ p }) => {
        let d = ''
        for (let i = 0; i < p.length; i += 2) d += `${i ? 'L' : 'M'}${((p[i] - box[0]) * scale + dx).toFixed(1)} ${((p[i + 1] - box[1]) * scale + dy).toFixed(1)}`
        return `${d}Z`
    }).join('')
}
