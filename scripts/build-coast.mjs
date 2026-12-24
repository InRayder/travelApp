/**
 * 產生手札地圖用的海岸線：public/journal/coast/{經度}_{緯度}.json（每 10 度一塊，只下載用得到的），
 * 還有跨洲時用的 world.json（整個世界，比較粗）。
 * 資料：Natural Earth 1:10m、1:110m 陸地（公有領域），取自 npm 的 world-atlas。平常不用跑，換資料時才要：
 *   npm i --no-save world-atlas@2 topojson-client@3 && node scripts/build-coast.mjs
 *
 * 每塊：{ f: 陸地色塊[], l: 海岸線[] }。座標是 0.001 度的整數，第一點是絕對值，後面是和前一點的差。
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(resolve('package.json'))
const { feature } = require('topojson-client')
const out = resolve('public/journal/coast')
const STEP = 10

function land(file) {
    const topo = JSON.parse(readFileSync(require.resolve(`world-atlas/${file}`), 'utf8'))
    return feature(topo, topo.objects.land).features.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).flat()
}
/** 跨過換日線的陸地（斐濟、俄羅斯東端）經度會從 180 跳到 -180，先接起來，兩邊各放一份再裁 */
function unwrap(ring) {
    let add = 0
    const r = ring.map((p, i) => {
        if (i) { const d = p[0] - ring[i - 1][0]; if (d > 180) add -= 360; else if (d < -180) add += 360 }
        return [p[0] + add, p[1]]
    })
    const xs = r.map(p => p[0]), out = [r]
    if (Math.max(...xs) > 180) out.push(r.map(p => [p[0] - 360, p[1]]))
    if (Math.min(...xs) < -180) out.push(r.map(p => [p[0] + 360, p[1]]))
    return out
}
// 南極洲用不到，而且繞地球一圈接不起來
const rings = land('land-10m.json').filter(r => r.some(p => p[1] > -60)).flatMap(unwrap)

/** 用一條邊界裁切多邊形（Sutherland–Hodgman） */
function clip(ring, axis, at, keepAbove) {
    const inside = p => (keepAbove ? p[axis] >= at : p[axis] <= at), res = []
    for (let i = 0; i < ring.length; i++) {
        const a = ring[(i + ring.length - 1) % ring.length], b = ring[i]
        if (inside(a) !== inside(b)) {
            const t = (at - a[axis]) / (b[axis] - a[axis]), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
            p[axis] = at
            res.push(p)
        }
        if (inside(b)) res.push(b)
    }
    return res
}
const encode = pts => {
    const o = []
    let px = 0, py = 0
    for (const [x, y] of pts) {
        const X = Math.round(x * 1000), Y = Math.round(y * 1000)
        if (o.length && X === px && Y === py) continue
        o.push(X - px, Y - py)
        px = X; py = Y
    }
    return o
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
let files = 0, bytes = 0
for (let lng = -180; lng < 180; lng += STEP) for (let lat = -60; lat < 90; lat += STEP) {
    const box = [lng, lat, lng + STEP, lat + STEP], f = [], l = []
    for (const ring of rings) {
        // 沒有任何點落在這塊、又不是大陸的，一定碰不到這塊（大陸可能整塊包住它）
        if (ring.length <= 2000 && !ring.some(p => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3])) continue
        const pts = ring.slice(0, -1)
        const c = clip(clip(clip(clip(pts, 0, box[0], true), 0, box[2], false), 1, box[1], true), 1, box[3], false)
        if (c.length < 3) continue
        f.push(encode(c))
        // 海岸線：落在塊的邊界上的線段是裁切出來的，不畫
        const edge = (a, b) => (a[0] === b[0] && (a[0] === box[0] || a[0] === box[2])) || (a[1] === b[1] && (a[1] === box[1] || a[1] === box[3]))
        let run = [c[0]]
        for (let i = 1; i <= c.length; i++) {
            const a = c[i - 1], b = c[i % c.length]
            if (edge(a, b)) { if (run.length > 1) l.push(encode(run)); run = [b] } else run.push(b)
        }
        if (run.length > 1) l.push(encode(run))
    }
    if (!f.length) continue
    const json = JSON.stringify({ f, l })
    writeFileSync(`${out}/${lng}_${lat}.json`, json)
    files++; bytes += json.length
}
{
    const f = [], l = []
    for (const ring of land('land-110m.json').filter(r => r.some(p => p[1] > -60))) {
        const box = clip(clip(ring.slice(0, -1), 0, -180, true), 0, 180, false)
        f.push(encode(box))
        let run = [box[0]]
        for (let i = 1; i <= box.length; i++) {
            const a = box[i - 1], b = box[i % box.length]
            if (Math.abs(a[0]) === 180 && a[0] === b[0]) { if (run.length > 1) l.push(encode(run)); run = [b] } else run.push(b)
        }
        if (run.length > 1) l.push(encode(run))
    }
    const json = JSON.stringify({ f, l })
    writeFileSync(`${out}/world.json`, json)
    console.log(`world.json ${(json.length / 1e3).toFixed(0)} KB`)
}
console.log(`${files} 塊，共 ${(bytes / 1e6).toFixed(1)} MB`)
